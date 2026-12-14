import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const useMocks = process.env.ONBOARDING_SMOKE_MOCK === "1";
const viewports = [
  { name: "mobile", width: 390, height: 844, modalWidth: 374, columns: 1, sidebar: false },
  { name: "small breakpoint", width: 640, height: 720, modalWidth: 624, columns: 1, sidebar: false },
  { name: "tablet", width: 768, height: 1024, modalWidth: 720, columns: 1, sidebar: false },
  { name: "desktop breakpoint", width: 1024, height: 768, modalWidth: 976, columns: 2, sidebar: true },
  { name: "desktop", width: 1440, height: 900, modalWidth: 1120, columns: 2, sidebar: true },
  { name: "short desktop", width: 1024, height: 600, modalWidth: 976, columns: 2, sidebar: true },
];

const browser = await chromium.launch({ headless: true });
let failures = 0;

function check(condition, message) {
  if (!condition) {
    failures += 1;
    console.error(`FAIL ${message}`);
  } else {
    console.log(`PASS ${message}`);
  }
}

function dashboardStats() {
  return {
    range: "30d",
    period: { start: new Date().toISOString(), end: new Date().toISOString() },
    monthlyPayments: [],
    overview: { clients: 0, newClients: 0, activeClients: 0, projects: 0, newProjects: 0, activeProjects: 0, completedProjects: 0, quotes: 0, newQuotes: 0, invoices: 0, newInvoices: 0, galleries: 0, newGalleries: 0 },
    finance: { periodQuotedValues: [], acceptedQuoteValues: [], periodInvoicedValues: [], periodPaidValues: [], overdueInvoices: 0 },
    quotes: { statuses: {}, periodStatuses: {}, conversionRate: 0 },
    invoices: { statuses: {} },
    galleries: { statuses: {} },
    attention: { overdueInvoices: 0, pendingQuotes: 0, activeProjects: 0, activeGalleries: 0 },
    activity: [],
  };
}

async function installOnboardingMocks(context, state) {
  const user = { id: "onboarding-smoke-user", name: "Responsive Test Creator", email: "onboarding-smoke@example.test", emailVerified: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const session = { id: "onboarding-smoke-session", userId: user.id, expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), token: "mock-session" };

  await context.route("**/api/auth/get-session", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session, user }) }));
  await context.route("**/api/onboarding**", async (route) => {
    if (route.request().method() === "GET") {
      const url = new URL(route.request().url());
      const requestedHandle = url.searchParams.get("handle");
      if (requestedHandle !== null) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, handle: requestedHandle }) });
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
        eligible: !state.completed,
        user: { id: user.id, name: user.name, handle: state.profile.handle || null, onboardingStatus: state.completed ? "complete" : "incomplete", onboardingStep: state.step },
        profile: state.profile,
        services: state.services,
        business: state.business,
      }) });
    }

    const payload = route.request().postDataJSON();
    state.sections.push(payload.section);
    if (payload.section === "profile") {
      state.step = 2;
      state.profile = { bio: payload.bio ?? "", website: payload.website ?? "", location: payload.location ?? "", handle: payload.handle };
    } else if (payload.section === "services") {
      state.step = 3;
      state.services = payload.services ?? [];
    } else if (payload.section === "business") {
      state.step = 4;
      state.business = payload.business ?? null;
    } else if (payload.section === "finish") {
      state.step = 4;
      state.completed = true;
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, section: payload.section, user: { ...user, onboardingStatus: state.completed ? "complete" : "incomplete", onboardingStep: state.step } }) });
  });
  await context.route("**/api/profile", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user, profile: state.profile, businessProfile: state.business }) }));
  await context.route("**/api/users/sync", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, user }) }));
  await context.route("**/api/users/check-handle**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true }) }));
  await context.route("**/api/dashboard/stats**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(dashboardStats()) }));
  await context.route("**/api/dashboard/attention", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ overdueInvoices: [], followUpQuotes: [], upcomingDeadlines: [] }) }));
  await context.route("**/api/calendar?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await context.route("**/api/badge-counts", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({}) }));
}

async function runMockFlow(viewport) {
  const state = { step: 1, completed: false, profile: {}, services: [], business: null, sections: [] };
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.width < 600,
    hasTouch: viewport.width < 600,
  });
  await context.addCookies([{ name: "local-auth-bypass", value: "1", url: baseURL, httpOnly: true, sameSite: "Lax" }]);
  await installOnboardingMocks(context, state);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => { if (message.type() === "error" && !message.text().includes("favicon")) errors.push(`console: ${message.text()}`); });

  await page.goto(`${baseURL}/admin`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  const modal = page.getByRole("dialog");
  await modal.waitFor({ state: "visible", timeout: 30_000 });
  await page.getByRole("heading", { name: "Profile", exact: true }).waitFor({ state: "visible" });
  await page.waitForTimeout(150);

  const metrics = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth }));
  const layout = await modal.evaluate((element) => {
    const header = element.querySelector("header");
    const scroller = element.querySelector(".overflow-y-auto");
    const aside = element.querySelector("aside");
    const grid = aside?.parentElement;
    const rect = element.getBoundingClientRect();
    return {
      bounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      headerPosition: header ? getComputedStyle(header).position : null,
      headerHeight: header?.getBoundingClientRect().height ?? 0,
      scrollClientHeight: scroller?.clientHeight ?? 0,
      scrollHeight: scroller?.scrollHeight ?? 0,
      columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1,
      sidebarVisible: Boolean(aside && getComputedStyle(aside).display !== "none"),
      closeButtonVisible: Boolean(element.querySelector('[aria-label="Close onboarding"]')),
    };
  });
  check(layout.bounds.x >= 0 && layout.bounds.y >= 0 && layout.bounds.x + layout.bounds.width <= metrics.width + 1 && layout.bounds.y + layout.bounds.height <= metrics.height + 1, `${viewport.name} modal fits viewport`);
  check(Math.abs(layout.bounds.width - viewport.modalWidth) <= 2, `${viewport.name} modal width ${layout.bounds.width}px expected ${viewport.modalWidth}px`);
  check(layout.columns === viewport.columns, `${viewport.name} content columns ${layout.columns} expected ${viewport.columns}`);
  check(layout.sidebarVisible === viewport.sidebar, `${viewport.name} sidebar visibility ${layout.sidebarVisible}`);
  check(metrics.documentWidth <= metrics.width && metrics.bodyWidth <= metrics.width, `${viewport.name} no document horizontal overflow`);
  check(layout.headerHeight >= 56, `${viewport.name} modal header retains its touch/navigation region`);

  await page.getByLabel("Bio").fill("Responsive test bio");
  await page.getByLabel("Bio").scrollIntoViewIfNeeded();
  const continueButton = page.getByRole("button", { name: /continue/i });
  await continueButton.scrollIntoViewIfNeeded();
  await continueButton.focus();
  check(await continueButton.evaluate((element) => document.activeElement === element), `${viewport.name} Continue can receive keyboard focus`);
  await continueButton.click();
  await page.getByRole("heading", { name: "Services", exact: true }).waitFor({ state: "visible" });
  check(await page.evaluate(() => document.activeElement?.textContent?.trim() === "Services"), `${viewport.name} focus moves to the next step heading`);

  await page.getByRole("button", { name: "Photography", exact: true }).click();
  for (let index = 0; index < 6; index += 1) await page.getByRole("button", { name: /add another service/i }).click();
  const longContentContinue = page.getByRole("button", { name: /continue/i });
  await longContentContinue.scrollIntoViewIfNeeded();
  check(await longContentContinue.isVisible(), `${viewport.name} Continue remains visible with long step content`);
  await longContentContinue.click();
  await page.getByRole("heading", { name: "Business", exact: true }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: /back/i }).click();
  await page.getByRole("heading", { name: "Services", exact: true }).waitFor({ state: "visible" });
  check(await page.getByText("Photography", { exact: true }).count() > 0, `${viewport.name} Back preserves service state`);
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("heading", { name: "Business", exact: true }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: /skip business details for now/i }).click();
  await page.getByRole("heading", { name: "Finish", exact: true }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: /enter dashboard/i }).click();
  await modal.waitFor({ state: "hidden", timeout: 15_000 });
  check(state.sections.includes("finish") && state.completed, `${viewport.name} completion persisted through finish API`);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(300);
  check(await page.getByRole("dialog").count() === 0, `${viewport.name} completed onboarding stays dismissed after reload`);
  for (const error of errors) console.error(`  ${viewport.name} ${error}`);
  check(errors.length === 0, `${viewport.name} browser errors ${errors.length}`);

  if (viewport.width === 390 || viewport.width === 1440) {
    await page.goto(`${baseURL}/admin`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
    if (await modal.isVisible().catch(() => false)) await modal.screenshot({ path: `artifacts/r03-onboarding/onboarding-${viewport.name}.png` });
  }
  await context.close();
}

async function runLiveFlow(viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  const page = await context.newPage();
  const bootstrap = await context.request.post(`${baseURL}/api/dev-auth/bootstrap`);
  check(bootstrap.ok(), `${viewport.name} auth bootstrap status=${bootstrap.status()}`);
  if (!bootstrap.ok()) {
    await context.close();
    return;
  }
  await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.waitForTimeout(500);
  const onboarding = await page.evaluate(async () => { const response = await fetch("/api/onboarding"); return { ok: response.ok, body: await response.json() }; });
  check(onboarding.ok, `${viewport.name} onboarding API available`);
  if (!onboarding.body?.eligible) {
    console.log(`SKIP ${viewport.name} modal: authenticated account is not eligible`);
    await context.close();
    return;
  }
  check(false, `${viewport.name} live eligible flow requires stateful fixture; run with ONBOARDING_SMOKE_MOCK=1 for isolated UI verification`);
  await context.close();
}

try {
  for (const viewport of viewports) {
    if (useMocks) await runMockFlow(viewport);
    else await runLiveFlow(viewport);
  }
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`Onboarding responsive smoke failed with ${failures} failure(s).`);
  process.exit(1);
}

console.log(`Onboarding responsive smoke passed${useMocks ? " (mocked API; no database writes)" : ""}.`);
