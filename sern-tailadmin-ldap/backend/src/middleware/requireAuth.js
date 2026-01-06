import { httpError } from "../lib/httpError.js";
import { verifyAccessToken } from "../lib/jwt.js";

export function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.toLowerCase().startsWith("bearer ")) {
      return next(httpError(401, "Missing Authorization header"));
    }

    const token = header.slice("bearer ".length).trim();
    const payload = verifyAccessToken(token);

    req.user = payload;
    return next();
  } catch {
    return next(httpError(401, "Invalid or expired token"));
  }
}
