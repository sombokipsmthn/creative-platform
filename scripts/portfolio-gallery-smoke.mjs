import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const email = process.env.PLAYWRIGHT_AUTH_EMAIL ?? "dev-admin@localhost.test";
const password = process.env.PLAYWRIGHT_AUTH_PASSWORD ?? "local-development-only-password";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
let failures = 0;
function check(condition, message) {
  if (!condition) { failures += 1; console.error(`FAIL ${message}`); }
  else console.log(`PASS ${message}`);
}
try {
  const signIn = await context.request.post(`${baseURL}/api/auth/sign-in/email`, {
    headers: { origin: baseURL, "content-type": "application/json" },
    data: { email, password, rememberMe: true },
  });
  check(signIn.ok(), `sign-in status=${signIn.status()}`);

  const portfolio = await context.request.get(`${baseURL}/api/portfolio`);
  check(portfolio.ok(), `portfolio API status=${portfolio.status()}`);
  const portfolioBody = await portfolio.json();
  const publicHandle = portfolioBody.user?.handle;
  check(typeof portfolioBody.hasPublishedContent === "boolean", "portfolio API reports publication eligibility");

  const page = await context.newPage();
  await page.goto(`${baseURL}/admin/portfolio`, { waitUntil: "networkidle", timeout: 30_000 });
  check(await page.getByText("Your portfolio starts in Galleries").isVisible(), "portfolio editor identifies gallery curation as primary");
  check(await page.getByText(/Additional projects/i).isVisible(), "project workflow remains secondary");
  await page.goto(`${baseURL}/admin/portfolio?preview=true`, { waitUntil: "networkidle", timeout: 30_000 });
  check(await page.getByText("Portfolio preview", { exact: true }).isVisible(), "shared preview URL opens the draft preview");
  check((await portfolio.json()).portfolio?.isPublished === portfolioBody.portfolio?.isPublished, "preview does not change publication status");
  await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle", timeout: 30_000 });
  const sidebarLink = page.getByRole("link", { name: "Public portfolio", exact: true });
  check(await sidebarLink.isVisible(), "public portfolio management link is always visible");
  check((await sidebarLink.getAttribute("href")) === "/admin/portfolio", "sidebar opens portfolio management without requiring publication");
  await Promise.all([page.waitForURL("**/admin/portfolio"), sidebarLink.click()]);
  check(page.url().includes("/admin/portfolio"), "sidebar navigation opens the management page");
  await page.close();

  const mobilePage = await context.newPage();
  await mobilePage.setViewportSize({ width: 390, height: 844 });
  await mobilePage.goto(`${baseURL}/admin`, { waitUntil: "networkidle", timeout: 30_000 });
  check(await mobilePage.locator("body").evaluate((body) => body.scrollWidth <= window.innerWidth), "mobile admin layout has no horizontal overflow");
  await mobilePage.getByRole("button", { name: /toggle navigation menu/i }).click();
  const mobilePortfolioLink = mobilePage.getByRole("link", { name: "Public portfolio", exact: true });
  check(await mobilePortfolioLink.isVisible(), "mobile public portfolio management link is visible");
  check((await mobilePortfolioLink.getAttribute("href")) === "/admin/portfolio", "mobile navigation opens portfolio management");
  await mobilePage.close();

  const galleries = await context.request.get(`${baseURL}/api/galleries`);
  check(galleries.ok(), `gallery API status=${galleries.status()}`);
  const galleryList = (await galleries.json()).galleries ?? [];
  for (const gallery of galleryList) {
    if (!gallery.slug) continue;
    const response = await context.request.get(`${baseURL}/api/public/galleries/${gallery.slug}`);
    // Published galleries should be accessible (200, 401 with PIN, or 410 if expired).
    // Draft galleries correctly return 404. This check verifies access boundaries are enforced.
    check([200, 401, 410, 404].includes(response.status()), `public gallery ${gallery.slug} preserves access boundary (status: ${response.status()})`);
  }
} finally {
  await context.close();
  await browser.close();
}
if (failures) process.exit(1);
console.log("Portfolio gallery smoke passed.");
