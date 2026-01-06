import jwt from "jsonwebtoken";

export function signAccessToken(payload, options = undefined) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }
  const expiresIn = options?.expiresIn || process.env.JWT_EXPIRES_IN || "8h";
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifyAccessToken(token) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }
  return jwt.verify(token, secret);
}
