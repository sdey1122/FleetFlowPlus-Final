import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import { ServerResponse } from "node:http";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const targetUrl = new URL(
    env.BACKEND_PROXY_URL || "https://fleetflowplus-final.onrender.com",
  );
  // Backend listens on IPv4. Avoid Node's localhost IPv6/IPv4 fallback delays in dev.
  if (targetUrl.hostname === "localhost") targetUrl.hostname = "127.0.0.1";
  const target = targetUrl.toString().replace(/\/$/, "");
  const backendProxy: ProxyOptions = {
    target,
    changeOrigin: true,
    proxyTimeout: 70000,
    timeout: 75000,
    configure(proxy) {
      proxy.on("error", (_error, _req, res) => {
        if (
          !(res instanceof ServerResponse) ||
          res.headersSent ||
          res.writableEnded ||
          res.destroyed
        )
          return;
        res.writeHead(503, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        res.end(
          JSON.stringify({
            success: false,
            code: "BACKEND_UNAVAILABLE",
            message: `Backend unavailable at ${targetUrl.host}. Start the backend and check /health.`,
          }),
        );
      });
    },
  };
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: Object.fromEntries(
        [
          "/auth",
          "/notifications",
          "/contact",
          "/shipments",
          "/fleet",
          "/admin-api",
          "/health",
        ].map((path) => [path, backendProxy]),
      ),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              if (/node_modules\/(react|react-dom|scheduler)\//.test(id))
                return "react-core";
              if (id.includes("/leaflet/") || id.includes("/react-leaflet/"))
                return "maps";
            }
          },
        },
      },
    },
  };
});
