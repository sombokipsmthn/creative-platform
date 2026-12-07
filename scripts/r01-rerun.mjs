import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { chromium, request } from "playwright";
import pg from "pg";

dotenv.config({ path: ".env.local" });
const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const email = "audit.onboarding.1796632865489@kipsmthn.test";
const password = process.env.DEMO_CREATOR_PASSWORD;
const inventory = JSON.parse(fs.readFileSync("artifacts/r01-baseline/audit-inventory.json", "utf8"));
const outputDir = "artifacts/r01-baseline/rerun-2026-12-07";
fs.mkdirSync(outputDir, { recursive: true });
const results = [];
const pageErrors = [];
const records = {};
const dynamicPatterns = new Set([
  "/admin/contracts/[id]", "/admin/galleries/[id]", "/admin/invoices/[id]",
  "/admin/projects/[id]", "/admin/quotes/[id]", "/work/[slug]",
  "/p/[handle]", "/portfolio/[handle]", "/Portal/g/[secretToken]",
  "/Portal/g/[secretToken]/[slug]", "/contract/[token]",
]);
function record(result) {
  results.push(result);
  fs.writeFileSync(path.join(outputDir, "results.partial.json"), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
  console.log(`${result.pass === null ? "SKIP" : result.pass ? "PASS" : "FAIL"} ${result.context} ${result.route} ${result.status ?? "n/a"} ${result.note ?? ""}`);
}
function dynamicResolved(route, ids, contractToken) {
  if (route === "/contract/[token]") return contractToken ? `/contract/${contractToken}` : null;
  const key = route.match(/\[([^\]]+)\]/)?.[1];
  if (key === "id") return ids[route.split("/")[2]] ? route.replace("[id]", ids[route.split("/")[2]]) : null;
  if (route === "/work/[slug]") return null;
  if (route === "/p/[handle]" || route === "/portfolio/[handle]") return null;
  return null;
}

const anon = await request.newContext({ baseURL: base, timeout: 45000 });
const creator = await request.newContext({ baseURL: base, timeout: 90000 });
let db;
try {
  const login = await creator.post("/api/auth/sign-in/email", { headers: { origin: base }, data: { email, password, rememberMe: true } });
  const sessionResponse = await creator.get("/api/auth/get-session");
  const session = await sessionResponse.json().catch(() => null);
  record({ context: "auth-fixture", route: "/api/auth/get-session", status: sessionResponse.status(), pass: login.ok() && sessionResponse.ok() && Boolean(session?.session && session?.user), note: "Better Auth creator session; local bypass disabled" });

  const clientData = await creator.get("/api/clients").then((r) => r.json()).catch(() => []);
  const clients = Array.isArray(clientData) ? clientData : clientData?.clients ?? [];
  const galleryData = await creator.get("/api/galleries").then((r) => r.json()).catch(() => ({}));
  const galleries = galleryData?.galleries ?? [];
  const invoiceData = await creator.get("/api/invoices").then((r) => r.json()).catch(() => ({}));
  const invoices = invoiceData?.invoices ?? [];
  const projectData = await creator.get("/api/projects").then((r) => r.json()).catch(() => ({}));
  const projects = projectData?.projects ?? [];
  const quoteData = await creator.get("/api/quotes").then((r) => r.json()).catch(() => ({}));
  const quotes = quoteData?.quotes ?? [];
  const contractData = await creator.get("/api/contracts").then((r) => r.json()).catch(() => ({}));
  const contracts = contractData?.contracts ?? [];
  for (const [name, values] of Object.entries({ clients, galleries, invoices, projects, quotes, contracts })) records[name] = values[0]?.id ?? null;

  db = new pg.Client({ connectionString: process.env.DEMO_DATABASE_URL, connectionTimeoutMillis: 10000 });
  await db.connect();
  const [tokenRow] = (await db.query("SELECT token FROM contracts WHERE contract_number=$1 LIMIT 1", ["DEMO-CON-001"])).rows;
  const contractToken = tokenRow?.token ?? null;
  await db.end(); db = null;

  for (const item of inventory.route_inventory) {
    const original = item.route || item.path;
    let route = original;
    if (dynamicPatterns.has(original)) {
      route = dynamicResolved(original, records, contractToken);
      if (!route) {
        record({ context: item.area, route: original, status: null, pass: null, note: "dynamic id/handle/token fixture not available; intentionally not exercised" });
        continue;
      }
    } else if (original === "/sign-up/[...rest]") route = "/sign-up";
    const isCreator = item.area === "creator workspace";
    const ctx = isCreator ? creator : anon;
    try {
      const response = await ctx.get(route);
      const status = response.status();
      const body = await response.text().catch(() => "");
      const allowed = status === 200 && body.length > 0;
      record({ context: isCreator ? "creator" : item.area, route, sourceRoute: original, status, pass: allowed, note: allowed ? "GET route response received; data state not exhaustively exercised" : `unexpected status/body length=${body.length}` });
    } catch (error) {
      record({ context: isCreator ? "creator" : item.area, route, sourceRoute: original, status: null, pass: false, note: String(error) });
    }
  }

  for (const route of ["/admin", "/admin/profile", "/admin/settings", "/admin/clients", "/admin/projects", "/admin/payments", "/admin/portfolio"]) {
    try {
      const response = await anon.get(route, { maxRedirects: 0 });
      record({ context: "unauthenticated-protection", route, status: response.status(), pass: [302, 307, 401, 403].includes(response.status()), note: "protected page rejects or redirects anonymous request" });
    } catch (error) { record({ context: "unauthenticated-protection", route, status: null, pass: false, note: String(error) }); }
  }
  for (const route of ["/api/clients", "/api/projects", "/api/portfolio", "/api/onboarding"]) {
    try {
      const response = await anon.get(route);
      record({ context: "unauthenticated-api-protection", route, status: response.status(), pass: [401, 403].includes(response.status()), note: "creator API rejects anonymous request" });
    } catch (error) { record({ context: "unauthenticated-api-protection", route, status: null, pass: false, note: String(error) }); }
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies(await creator.storageState().then((s) => s.cookies));
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded", timeout: 60000 });
    const navVisible = await page.getByRole("navigation", { name: "Primary workspace navigation" }).isVisible().catch(() => false);
    record({ context: "creator-interaction", route: "/admin", status: 200, pass: navVisible, note: "phone simulated viewport; primary workspace navigation visible" });
    const more = page.getByRole("button", { name: "More workspace navigation" });
    await more.click();
    const sheet = page.locator('[data-slot="sheet-content"]');
    const opens = await sheet.isVisible().catch(() => false);
    record({ context: "creator-interaction", route: "/admin", status: 200, pass: opens, note: "More navigation sheet opens" });
    await page.keyboard.press("Escape");
    const closes = await sheet.waitFor({ state: "hidden", timeout: 5000 }).then(() => true).catch(() => false);
    record({ context: "creator-interaction", route: "/admin", status: 200, pass: closes, note: "Escape closes navigation sheet" });
    await context.close();
  } finally { await browser.close(); }
} finally {
  if (db) await db.end().catch(() => {});
  await creator.dispose();
  await anon.dispose();
}

const summary = {
  generatedAt: new Date().toISOString(),
  baselineInventory: { pages: inventory.coverage.page_routes, apiHandlers: inventory.coverage.api_handlers, components: inventory.coverage.component_source_files, testFiles: inventory.coverage.test_files },
  totals: { executed: results.filter((r) => r.pass !== null).length, passed: results.filter((r) => r.pass === true).length, failed: results.filter((r) => r.pass === false).length, skipped: results.filter((r) => r.pass === null).length, browserPageErrors: pageErrors.length },
  caveats: ["Viewport checks are browser simulations, not real-device checks.", "Current routes were requested one time each; only primary nav interactions were exercised.", "No client gallery bearer-token fixture or exhaustive component state matrix was available."],
  resourceFixtures: records,
  results,
  browserPageErrors: pageErrors,
};
fs.writeFileSync(path.join(outputDir, "results.json"), JSON.stringify(summary, null, 2));
fs.rmSync(path.join(outputDir, "results.partial.json"), { force: true });
console.log(JSON.stringify(summary.totals, null, 2));
if (summary.totals.failed) process.exitCode = 1;
