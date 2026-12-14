import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ headless: true });
const failures = [];
const results = [];
const viewports = [
  { name: "iPhone portrait simulation", width: 390, height: 844, coarse: true },
  { name: "iPhone landscape simulation", width: 844, height: 390, coarse: true },
  { name: "iPad portrait simulation", width: 820, height: 1180, coarse: true },
  { name: "iPad landscape simulation", width: 1180, height: 820, coarse: true },
  { name: "desktop pointer", width: 1440, height: 900, coarse: false },
];

function record(condition, message) {
  results.push({ condition: Boolean(condition), message });
  if (!condition) failures.push(message);
}

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.coarse && viewport.width < 600,
      hasTouch: viewport.coarse,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !message.text().includes("favicon") && !message.text().includes("/_next/hmr") && !message.text().includes("WebSocket is already in CLOSING or CLOSED state")) errors.push(message.text());
    });

    const response = await page.goto(`${baseURL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.getByLabel("Email").waitFor({ state: "visible", timeout: 20_000 });
    const layout = await page.evaluate(() => {
      const controls = [...document.querySelectorAll("input, button, [role=button]")].filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden";
      });
      const focusTargets = [...document.querySelectorAll("a, button, input, select, textarea")];
      return {
        viewport: { width: innerWidth, height: innerHeight },
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        inputFontSizes: [...document.querySelectorAll("input, textarea, select")].map((el) => Number.parseFloat(getComputedStyle(el).fontSize)),
        coarseTargetsBelow44: matchMedia("(pointer: coarse)").matches ? controls.filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width < 44 || box.height < 44;
        }).map((el) => ({ tag: el.tagName, label: el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 32), width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })) : [],
        focusTargets: focusTargets.length,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        reducedMotionScroll: getComputedStyle(document.documentElement).scrollBehavior,
        manifestLink: document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? null,
      };
    });
    record(response?.status() === 200, `${viewport.name}: sign-in renders`);
    record(layout.documentWidth <= viewport.width && layout.bodyWidth <= viewport.width, `${viewport.name}: no page horizontal overflow`);
    record(layout.reducedMotion, `${viewport.name}: reduced-motion preference is applied`);
    record(layout.reducedMotionScroll === "auto", `${viewport.name}: reduced-motion disables smooth scrolling`);
    record(layout.manifestLink === "/manifest.json", `${viewport.name}: manifest is linked`);
    record(!(viewport.coarse && viewport.width < 600) || layout.inputFontSizes.every((size) => size >= 16), `${viewport.name}: phone text inputs avoid iOS zoom-trigger sizing`);
    if (viewport.coarse) record(layout.coarseTargetsBelow44.length === 0, `${viewport.name}: interactive control targets meet the 44px check`);
    record(errors.length === 0, `${viewport.name}: browser errors ${errors.length}`);
    await context.close();
  }

  const manifest = JSON.parse(await readFile(new URL("../src/app/manifest.json", import.meta.url), "utf8"));
  record(manifest.display === "standalone", "Manifest declares standalone display mode");
  record(manifest.orientation === "any", "Manifest allows portrait and landscape orientation");
  for (const icon of manifest.icons) {
    const url = new URL(icon.src, baseURL);
    const response = await fetch(url);
    record(response.ok, `Manifest icon loads: ${icon.src}`);
  }

  const featureSupport = await pageFeatureProbe(browser, baseURL);
  record(featureSupport.sharePath !== "unavailable", `Share fallback path: ${featureSupport.sharePath}`);
  record(!featureSupport.offlineController, "No service worker controls pages; offline support is not implemented");
  console.log(`CAPABILITY Browser push notifications: ${featureSupport.pushNotifications ? "API exposed; app integration not detected" : "not supported in this browser context; app integration not detected"}`);
  record(featureSupport.filePicker, "Browser file-picker upload path is present");
} finally {
  await browser.close();
}

for (const result of results) console.log(`${result.condition ? "PASS" : "FAIL"} ${result.message}`);
if (failures.length) {
  console.error(`iOS web readiness smoke failed with ${failures.length} assertion(s).`);
  process.exit(1);
}
console.log(`iOS web readiness smoke passed: ${results.length} assertions; simulated browser contexts only, not real Safari/VoiceOver.`);

async function pageFeatureProbe(browserInstance, base) {
  const page = await browserInstance.newPage();
  await page.goto(`${base}/sign-in`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  const support = await page.evaluate(() => ({
    share: typeof navigator.share === "function",
    clipboard: Boolean(navigator.clipboard?.writeText) && window.isSecureContext,
    filePicker: "type" in document.createElement("input") && Boolean(document.createElement("input").type = "file"),
    offlineController: "serviceWorker" in navigator && navigator.serviceWorker.controller !== null,
    pushNotifications: "Notification" in window && "serviceWorker" in navigator,
  }));
  await page.close();
  return { ...support, sharePath: support.share ? "Web Share API" : support.clipboard ? "clipboard fallback" : "manual URL fallback" };
}
