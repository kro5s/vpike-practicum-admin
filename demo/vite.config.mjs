import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createDemo } from "./api.mjs";

export default defineConfig({
  server: { host: "127.0.0.1", port: 5174, strictPort: true, cors: false },
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api/v1") },
  plugins: [
    react(),
    {
      name: "vpike-local-demo",
      apply: "serve",
      transformIndexHtml() {
        return [
          {
            tag: "script",
            injectTo: "head-prepend",
            children: 'localStorage.setItem("vpike.demo.token","demo")',
          },
        ];
      },
      configureServer(server) {
        const request = createDemo();
        server.middlewares.use("/api/v1", async (req, res) => {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          try {
            let raw = "";
            req.setEncoding("utf8");
            for await (const chunk of req) raw += chunk;
            const result = request(
              req.method,
              req.url,
              raw ? JSON.parse(raw) : {},
            );
            if (result === undefined) res.statusCode = 404;
            res.end(JSON.stringify(result ?? { detail: "Нет записи в демо" }));
          } catch (error) {
            res.statusCode = error.status || 400;
            res.end(JSON.stringify({ detail: error.message }));
          }
        });
      },
    },
  ],
});
