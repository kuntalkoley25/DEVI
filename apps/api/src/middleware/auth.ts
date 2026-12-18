import { Request, Response, NextFunction } from "express";
import { prisma } from "../db";
import { verifyAccessToken, AccessTokenPayload } from "../utils/crypto";

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : undefined;
  const token = bearerToken || (req.cookies?.devi_access as string | undefined);

  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true },
    });
    if (!dbUser) {
      res.status(401).json({ error: "Account not found. Please sign in again." });
      return;
    }
    if (dbUser.role === "suspended") {
      res.status(403).json({
        error: "Your account has been suspended by an administrator.",
      });
      return;
    }
    req.user = { ...payload, role: dbUser.role as AccessTokenPayload["role"] };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired access token" });
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : undefined;
  const token = bearerToken || (req.cookies?.devi_access as string | undefined);
  if (token) {
    try {
      req.user = verifyAccessToken(token);
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Administrator privileges required" });
    return;
  }
  next();
}
