import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
const url = process.env.APP_URL || "http://localhost:4173/";
const browser = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROMIUM,
});
try {
  const p = browser.pages()[0];
  await p.goto(url);
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const dev = await browser.newCDPSession(p);
  assert.deepEqual(
    (await dev.send("Page.getInstallabilityErrors")).installabilityErrors,
    [],
  );
  await dev.send("PWA.install", {
    manifestId: url,
    installUrlOrBundleUrl: url,
  });
  await dev.send("PWA.changeAppUserSettings", {
    manifestId: url,
    displayMode: "standalone",
  });
  const launched = browser.waitForEvent("page");
  await dev.send("PWA.launch", { manifestId: url });
  const app = await launched;
  await app.waitForSelector(".topic");
  assert(
    await app.evaluate(() => matchMedia("(display-mode: standalone)").matches),
  );
  console.log("Chromium standalone launch passed");
} finally {
  await browser.close();
}
