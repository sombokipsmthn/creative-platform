import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const routes = [
  { path: "/admin" },
  { path: "/admin/calendar", action: /new studio event/i },
  { path: "/admin/clients", action: /register new client/i },
  { path: "/admin/contracts", action: /new contract/i },
  { path: "/admin/expenses" },
  { path: "/admin/galleries", action: /new gallery/i },
  { path: "/admin/invoices", action: /new invoice|create invoice/i },
  { path: "/admin/payments", action: /record payment/i },
  { path: "/admin/projects", action: /new project/i },
  { path: "/admin/quotes", action: /new quote|create quote/i },
  { path: "/admin/profile" },
  { path: "/admin/settings" },
  { path: "/admin/portfolio" },
];
const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "small phone", width: 320, height: 740 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "compact desktop", width: 1024, height: 768 },
  { name: "desktop", width: 1440, height: 900 },
];
const themes = ["light", "dark"];
const browser = await chromium.launch({ headless: true });
let failures = 0;

function record(condition, message) {
  if (!condition) {
    failures += 1;
    console.error(`FAIL ${message}`);
  } else console.log(`PASS ${message}`);
}

async function verifyMobileNavigation(viewport, theme) {
  if (viewport.width >= 1024) return;
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, colorScheme: theme, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  await context.addCookies([{ name: "local-auth-bypass", value: "1", url: baseURL, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  await page.goto(`${baseURL}/admin`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.evaluate(() => document.querySelector("nextjs-portal")?.remove());
  const nav = page.getByRole("navigation", { name: "Primary workspace navigation" });
  await nav.waitFor({ state: "visible", timeout: 20_000 });
  record(await page.getByRole("link", { name: "Dashboard" }).isVisible(), `${viewport.name} ${theme} bottom navigation includes Dashboard`);
  record(await page.getByRole("link", { name: "Projects" }).isVisible(), `${viewport.name} ${theme} bottom navigation includes Projects`);
  record(await page.getByRole("button", { name: "More workspace navigation" }).isVisible(), `${viewport.name} ${theme} exposes More navigation`);
  const overlayDialog = page.getByRole("dialog").filter({ hasText: /Upgrade Next\.js/ });
  if (await overlayDialog.isVisible().catch(() => false)) await overlayDialog.getByRole("button", { name: /close/i }).click().catch(() => {});
  await page.getByRole("button", { name: "More workspace navigation" }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await sheet.waitFor({ state: "visible", timeout: 10_000 });
  const paymentLink = sheet.getByRole("link", { name: "Payments", exact: true });
  record(await paymentLink.isVisible(), `${viewport.name} ${theme} More menu contains Payments deep link`);
  await paymentLink.click();
  await page.waitForURL("**/admin/payments", { timeout: 10_000 });
  await sheet.waitFor({ state: "hidden", timeout: 10_000 });
  record(new URL(page.url()).pathname === "/admin/payments", `${viewport.name} ${theme} deep link closes navigation sheet`);
  await page.goBack({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => location.pathname === "/admin", null, { timeout: 10_000 });
  record(new URL(page.url()).pathname === "/admin", `${viewport.name} ${theme} browser Back restores prior route`);
  await context.close();
}

try {
  for (const theme of themes) {
    for (const viewport of viewports) {
      for (const route of routes) {
        const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, colorScheme: theme, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
        await context.addCookies([{ name: "local-auth-bypass", value: "1", url: baseURL, httpOnly: true, sameSite: "Lax" }]);
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        try {
          const response = await page.goto(`${baseURL}${route.path}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
          await page.evaluate(() => document.querySelector("nextjs-portal")?.remove());
          const shell = page.locator("[data-admin-content]");
          await shell.waitFor({ state: "visible", timeout: 20_000 });
          if (viewport.width < 1024) await page.getByRole("navigation", { name: "Primary workspace navigation" }).waitFor({ state: "visible", timeout: 20_000 });
          await page.evaluate((selectedTheme) => {
            document.documentElement.classList.remove("light", "dark");
            document.documentElement.classList.add(selectedTheme);
          }, theme);
          await page.waitForTimeout(100);
          const metrics = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }));
          const overflow = metrics.documentWidth > metrics.width || metrics.bodyWidth > metrics.width;
          const isLoaded = response?.status() === 200 && !page.url().includes("/sign-in") && !page.url().includes("/login");
          let actionVisible = true;
          if (route.action) actionVisible = await shell.getByText(route.action).first().isVisible().catch(() => false);
          const noPageErrors = pageErrors.length === 0;
          record(isLoaded, `${theme} ${viewport.name} ${route.path} route responds successfully`);
          record(!overflow, `${theme} ${viewport.name} ${route.path} has no document horizontal overflow`);
          record(actionVisible, `${theme} ${viewport.name} ${route.path} primary task action visible`);
          record(noPageErrors, `${theme} ${viewport.name} ${route.path} no uncaught page errors`);
        } catch (error) {
          record(false, `${theme} ${viewport.name} ${route.path} route smoke: ${error}`);
        } finally {
          await context.close();
        }
      }
      await verifyMobileNavigation(viewport, theme);
    }
  }
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`Responsive admin smoke failed with ${failures} failing assertions.`);
  process.exit(1);
}
console.log(`Responsive admin smoke passed for ${routes.length} routes, ${viewports.length} viewports, and ${themes.length} themes.`);
