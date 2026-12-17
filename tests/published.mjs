import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const url = process.env.SITE_URL;
assert(url?.startsWith("https://"));
const browser = await chromium.launch();
try {
  const entry = readFileSync("published-index.html", "utf8").match(
    /assets\/index-[\w-]+\.js/,
  )[0];
  const page = await browser.newPage();
  for (let i = 0; i < 24; i++) {
    const response = await page.goto(url + "?build=" + Date.now());
    if (response.ok() && (await response.text()).includes(entry)) break;
    if (i === 23) throw Error("Published asset does not match build: " + entry);
    await page.waitForTimeout(5000);
  }
  await page.locator(".topic textarea").first().fill("바다");
  await page.locator(".tile").first().click();
  await page.locator(".card").nth(1).click();
  assert.equal(
    await page.locator(".paper textarea").inputValue(),
    "바다, 수채화",
  );
  await page
    .locator(".card img")
    .nth(1)
    .evaluate((img) => img.decode());
  console.log("Published Prompt Studio verified", url, entry);
} finally {
  await browser.close();
}
