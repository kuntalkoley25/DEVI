import { Request, Response, NextFunction } from "express";
import { cache } from "../services/cache";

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
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `rl:${bucket}:${ip}`;
    const result = await cache.incrementRateLimit(key, windowSeconds);
    if (result.count > maxRequests) {
      res.status(429).json({
        error: `Rate limit exceeded. Try again in ${result.remainingTtl}s.`,
      });
      return;
    }
    next();
  };
}
