import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [
    vue(),
    VitePWA({
      injectRegister: false,
      manifest: {
        name: "Prompt Studio",
        short_name: "Prompt Studio",
        lang: "ko",
        theme_color: "#ff6038",
        background_color: "#faf9f6",
        start_url: "./",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: "icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ["**/*.{html,js,css,webp,svg,png,woff2}"],
      },
    }),
  ],
});
