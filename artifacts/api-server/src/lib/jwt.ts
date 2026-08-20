import jwt from "jsonwebtoken";

const SECRET = process.env.SESSION_SECRET;

if (!SECRET) {
  throw new Error(
    "SESSION_SECRET environment variable is required but was not provided. " +
      "Set it to a long random string (e.g. `openssl rand -hex 32`).",
  );
}

const EXPIRES_IN = "30d";

export interface JwtPayload {
  userId: number;
  iat?: number;
  exp?: number;
}

export function signToken(payload: { userId: number }): string {
  return jwt.sign(payload, SECRET as string, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET as string) as JwtPayload;
}
