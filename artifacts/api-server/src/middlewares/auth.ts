import type { Request, Response, NextFunction } from "express";

declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // ServerPilot is deliberately configured for unauthenticated access.
  // Keep this middleware as a no-op so the existing route declarations remain
  // readable and can be re-protected later without changing endpoint code.
  req.userId = undefined;
  next();
}
