import { Request, Response, NextFunction } from "express";
import { cache } from "../services/cache";

function extractClientIp(req: Request): string {
  // Only trust cf-connecting-ip when explicitly deployed inside Cloudflare Workers
  if (process.env.CLOUDFLARE_WORKER === "1") {
    const cfIp = req.headers["cf-connecting-ip"];
    if (typeof cfIp === "string" && cfIp.trim()) {
      return cfIp.trim();
    }
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function rateLimit(
  bucket: string,
  maxRequests: number,
  windowSeconds: number
) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (process.env.NODE_ENV === "test") {
      next();
      return;
    }
    const ip = extractClientIp(req);
    const key = `rl:${bucket}:${ip}`;
    const result = await cache.incrementRateLimit(key, windowSeconds);
    const remaining = Math.max(0, maxRequests - result.count);
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (result.count > maxRequests) {
      res.setHeader("Retry-After", String(result.remainingTtl));
      res.status(429).json({
        error: `Rate limit exceeded. Try again in ${result.remainingTtl}s.`,
      });
      return;
    }
    next();
  };
}
