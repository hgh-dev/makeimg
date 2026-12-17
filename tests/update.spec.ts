import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { AddressInfo } from "node:net";

test("activate a new precache without discarding an edit or reloading twice", async ({
  page,
}) => {
  test.setTimeout(60000);
  let version = 1;
  const types: Record<string, string> = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    const file = path === "/" ? "/index.html" : path;
    try {
      let content = readFileSync("dist" + file);
      if (file === "/sw.js")
        content = Buffer.from(
          content
            .toString()
            .replace(
              /(url:"index.html",revision:")[^"]+/,
              (_, prefix) => prefix + "version-" + version,
            ),
        );
      if (file === "/index.html")
        content = Buffer.from(
          content
            .toString()
            .replace("<html ", '<html data-version="' + version + '" '),
        );
      res.writeHead(200, {
        "Content-Type": types[extname(file)],
        "Cache-Control": "no-store",
      });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const url =
      "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/";
    let loads = 0;
    page.on("load", () => loads++);
    await page.goto(url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const topic = page.getByLabel("한국어 주제");
    await topic.fill("작성 중");
    version = 2;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.getByText(/새 버전이 준비되었습니다/)).toBeVisible({
      timeout: 15000,
    });
    await topic.fill("보존할 작업");
    expect(loads).toBe(1);
    await topic.blur();
    await expect(page.locator("html")).toHaveAttribute("data-version", "2", {
      timeout: 10000,
    });
    await expect(topic).toHaveValue("보존할 작업");
    expect(loads).toBe(2);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
