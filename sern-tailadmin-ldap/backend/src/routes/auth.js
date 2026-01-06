import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth.js";
import * as loginController from "../controllers/LoginController.js";

export const authRouter = Router();

// Input validation schema
const loginSchema = z.object({
  user: z.string().min(1, "Username is required").trim(),
  pass: z.string().min(1, "Password is required"),
  system_id: z.coerce.string().min(1, "system_id is required"),
  remember_me: z.coerce.boolean().optional().default(false),
});

/**
 * POST /api/auth/login
 * Authenticate user and get JWT token
 */
authRouter.post("/login", (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const errorMessage = parsed.error.issues[0]?.message || "Invalid request";
      return res.status(400).json({ error: errorMessage });
    }
    // Replace req.body with validated and formatted data
    req.body = {
      user: parsed.data.user,
      pass: parsed.data.pass,
      system_id: parsed.data.system_id,
      remember_me: parsed.data.remember_me
    };
    next();
  } catch (error) {
    next(error);
  }
}, loginController.login);

/**
 * GET /api/auth/me
 * Get current authenticated user's information
 */
authRouter.get("/me", requireAuth, loginController.getCurrentUser);

// Error handling middleware for auth routes
authRouter.use((err, req, res, next) => {
  console.error('Auth route error:', err);
  if (res.headersSent) {
    return next(err);
  }
  
  const statusCode = err.status || err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? 'An authentication error occurred'
    : err.message;

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

export default authRouter;