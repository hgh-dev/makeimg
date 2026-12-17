import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    baseURL: "http://127.0.0.1:4180/makeimg/",
    launchOptions: process.env.CHROMIUM
      ? { executablePath: process.env.CHROMIUM }
      : {},
  },
  webServer: {
    command: "vite preview --base=/makeimg/ --host 127.0.0.1 --port 4180",
    url: "http://127.0.0.1:4180/makeimg/",
  },
  expect: { timeout: 3500 },
});
