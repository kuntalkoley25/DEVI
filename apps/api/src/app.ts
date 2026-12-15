import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "path";
import { config } from "./config";
import { prisma } from "./db";
import { authRouter } from "./routes/auth";
import { catalogRouter } from "./routes/catalog";
import { cartRouter } from "./routes/cart";
import { checkoutRouter } from "./routes/checkout";
import { ordersRouter } from "./routes/orders";
import { adminRouter } from "./routes/admin";

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  const allowedOrigins = config.webOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          origin === "http://localhost:3000" ||
          origin === "http://127.0.0.1:3000" ||
          origin.endsWith(".vercel.app") ||
          origin.endsWith(".workers.dev")
        ) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "10mb" }));
  app.use(cookieParser());

  // Serve luxury jewelry assets for both Web & Android clients
  app.use(
    "/images",
    express.static(path.resolve(__dirname, "../public/images"))
  );

  const healthHandler = async (_req: express.Request, res: express.Response) => {
    try {
      const categoriesCount = await prisma.category.count();
      res.json({
        status: "ok",
        service: "devi-jewelry-api",
        database: "connected",
        runtime: process.env.CLOUDFLARE_WORKER ? "cloudflare-workers-d1" : "node",
        categoriesCount,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        status: "error",
        service: "devi-jewelry-api",
        database: "disconnected",
        error: err instanceof Error ? err.message : "Database check failed",
        timestamp: new Date().toISOString(),
      });
    }
  };

  app.get("/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  app.use("/api/v1", authRouter);
  app.use("/api/v1", catalogRouter);
  app.use("/api/v1", cartRouter);
  app.use("/api/v1", checkoutRouter);
  app.use("/api/v1", ordersRouter);
  app.use("/api/v1", adminRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  return app;
}
