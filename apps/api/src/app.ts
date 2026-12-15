import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "path";
import { config } from "./config";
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

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "devi-jewelry-api",
      timestamp: new Date().toISOString(),
    });
  });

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
