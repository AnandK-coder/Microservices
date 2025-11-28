import { Router } from "express";

import { passport } from "../config/passport";
import { authController } from "../controllers/auth.controller";
import { authenticate } from "../middleware/authenticate";
import { rateLimit } from "../middleware/rate-limit";
import type { LoginSuccessResponse } from "../services/auth.service";

export const authRouter = Router();

authRouter.post("/register", rateLimit("register"), authController.register);
authRouter.post("/login", rateLimit("login"), authController.login);
authRouter.post("/mfa/verify", rateLimit("mfa"), authController.verifyMfa);
authRouter.post("/token/refresh", authController.refresh);

authRouter.get("/me", authenticate, authController.me);
authRouter.get("/sessions", authenticate, authController.sessions);
authRouter.post("/logout", authenticate, authController.logout);
authRouter.post("/logout-all", authenticate, authController.logoutAll);

authRouter.get(
  "/oauth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
    prompt: "select_account",
  }),
);

authRouter.get(
  "/oauth/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: "/auth/oauth/google/failure",
  }),
  (req, res) => {
    const payload = req.user as LoginSuccessResponse;
    res.json(payload);
  },
);

authRouter.get("/oauth/google/failure", (_req, res) => {
  res.status(400).json({ error: { message: "Google OAuth failed" } });
});

