import jwt from "jsonwebtoken";

const SECRET = process.env.SESSION_SECRET ?? "serverpilot-fallback-secret-change-in-prod";
const EXPIRES_IN = "30d";

export interface JwtPayload {
  userId: number;
  iat?: number;
  exp?: number;
}

export function signToken(payload: { userId: number }): string {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET) as JwtPayload;
}
