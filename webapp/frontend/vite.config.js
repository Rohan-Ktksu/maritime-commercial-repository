import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: ["index.html", "technical.html", "survivor.html"] } },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/designs": "http://127.0.0.1:8000",
      "/docs-files": "http://127.0.0.1:8000"
    }
  }
});
