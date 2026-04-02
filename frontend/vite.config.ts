import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Backend for API proxy (avoids browser CORS when UI is opened on LAN IP or non-3000 ports). */
const API_TARGET = process.env.VITE_PROXY_API ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    proxy: {
      "/api": {
        target: API_TARGET,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      "/api": {
        target: API_TARGET,
        changeOrigin: true,
      },
    },
  },
});
