// server.ts
import "dotenv/config";
import http from "http";
import path from "path";
import express from "express";
import { adminRouter } from "./src/server/routes-admin.ts";
import { contentRouter } from "./src/server/routes-content.ts";
import { cbtRouter } from "./src/server/routes-cbt.ts";
import { setupRealtimeServer } from "./src/server/realtime.ts";

const PORT = 3000;

async function startServer() {
  const app = express();
  app.set("trust proxy", true);

  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ extended: true, limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", app: "SMART CBT PRO", timestamp: new Date().toISOString() });
  });

  app.use("/api", adminRouter);
  app.use("/api", contentRouter);
  app.use("/api", cbtRouter);

  const httpServer = http.createServer(app);
  setupRealtimeServer(httpServer);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`SMART CBT PRO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
