import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const samples = Math.min(30, Math.max(3, Number(process.env.PERF_SAMPLES ?? 9)));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const email = process.env.PLAYWRIGHT_AUTH_EMAIL;
const password = process.env.PLAYWRIGHT_AUTH_PASSWORD;
const localBypass = process.env.PLAYWRIGHT_LOCAL_BYPASS === "1";

try {
  if (email && password) {
    const response = await context.request.post(`${baseURL}/api/auth/sign-in/email`, {
      headers: { origin: baseURL, "content-type": "application/json" },
      data: { email, password, rememberMe: true },
    });
    if (!response.ok()) throw new Error(`Authentication failed with HTTP ${response.status()}`);
  } else if (localBypass) {
    await context.addCookies([{ name: "local-auth-bypass", value: "1", url: baseURL, httpOnly: true, sameSite: "Lax" }]);
  } else {
    throw new Error("Set PLAYWRIGHT_AUTH_EMAIL/PLAYWRIGHT_AUTH_PASSWORD or PLAYWRIGHT_LOCAL_BYPASS=1.");
  }
  const requestTimings = [];
  const serverTimings = [];
  for (let index = 0; index < samples; index += 1) {
    const started = performance.now();
    const response = await context.request.get(`${baseURL}/api/dashboard/stats?range=30d`, { timeout: 60_000 });
    if (!response.ok()) throw new Error(`Dashboard API returned HTTP ${response.status()}`);
    await response.body();
    requestTimings.push(performance.now() - started);
    const serverTiming = response.headers()["server-timing"]?.match(/dashboard;dur=([\d.]+)/)?.[1];
    if (serverTiming) serverTimings.push(Number(serverTiming));
  }
  requestTimings.sort((a, b) => a - b);
  const percentile = (value) => requestTimings[Math.min(requestTimings.length - 1, Math.ceil(requestTimings.length * value) - 1)];
  console.log(JSON.stringify({ endpoint: "/api/dashboard/stats?range=30d", samples, medianMs: Math.round(percentile(0.5)), p95Ms: Math.round(percentile(0.95)), minMs: Math.round(requestTimings[0]), maxMs: Math.round(requestTimings.at(-1)), serverMedianMs: serverTimings.length ? Math.round([...serverTimings].sort((a,b)=>a-b)[Math.floor(serverTimings.length/2)]) : null }, null, 2));
} finally {
  await browser.close();
}
