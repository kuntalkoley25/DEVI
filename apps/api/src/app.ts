import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "path";
import { config } from "./config";
import { prisma } from "./db";
import { rateLimit } from "./middleware/rateLimit";
import { authRouter } from "./routes/auth";
import { catalogRouter } from "./routes/catalog";
import { cartRouter } from "./routes/cart";
import { checkoutRouter } from "./routes/checkout";
import { ordersRouter } from "./routes/orders";
import { adminRouter } from "./routes/admin";
import { shippingRouter } from "./routes/shipping";
import { complianceRouter } from "./routes/compliance";

function parseAllowedOrigins(): Set<string> {
  const configured = config.webOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  if (config.apiPublicUrl) {
    try {
      configured.push(new URL(config.apiPublicUrl).origin);
    } catch {
      // ignore invalid URL
    }
  }

  if (!config.isProduction) {
    configured.push("http://localhost:3000", "http://127.0.0.1:3000");
  }

  return new Set(configured);
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
        },
      },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        const allowed = parseAllowedOrigins();
        if (!origin || allowed.has(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  // Larger body parser only for admin image upload endpoint; strict 256kb limit everywhere else.
  // Capture raw UTF-8 payload bytes so webhook HMAC-SHA256 verification checks exact wire bytes.
  const captureRawBody = (
    req: express.Request,
    _res: express.Response,
    buf: Buffer
  ) => {
    (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
  };

  app.use(["/api/v1/admin/upload-image", "/api/admin/upload-image"], express.json({ limit: "8mb", verify: captureRawBody }));
  app.use(express.json({ limit: "256kb", verify: captureRawBody }));
  app.use(cookieParser());

  // Serve luxury jewelry assets for both Web & Android clients
  app.use(
    "/images",
    express.static(path.resolve(__dirname, "../public/images"), {
      dotfiles: "deny",
      index: false,
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    })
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
        error: config.isProduction
          ? "Database connectivity check failed"
          : err instanceof Error
            ? err.message
            : "Database check failed",
        timestamp: new Date().toISOString(),
      });
    }
  };

  app.get("/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  for (const prefix of ["/api/v1", "/api"]) {
    app.use(prefix, rateLimit("api-global", 240, 60));
    app.use(prefix, authRouter);
    app.use(prefix, catalogRouter);
    app.use(prefix, cartRouter);
    app.use(prefix, checkoutRouter);
    app.use(prefix, shippingRouter);
    app.use(prefix, complianceRouter);
    app.use(prefix, ordersRouter);
    app.use(prefix, adminRouter);
  }

  app.use((_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Global error handler — prevents stack traces or raw internals from leaking in production
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (
        typeof err === "object" &&
        err !== null &&
        "type" in err &&
        (err as { type?: string }).type === "entity.too.large"
      ) {
        res.status(413).json({ error: "Request payload too large" });
        return;
      }
      if (
        typeof err === "object" &&
        err !== null &&
        "type" in err &&
        (err as { type?: string }).type === "entity.parse.failed"
      ) {
        res.status(400).json({ error: "Malformed JSON payload" });
        return;
      }

      const message =
        !config.isProduction && err instanceof Error
          ? err.message
          : "Internal server error";
      if (!config.isProduction) {
        console.error("Unhandled API error:", err);
      }
      res.status(500).json({ error: message });
    }
  );

  return app;
}
