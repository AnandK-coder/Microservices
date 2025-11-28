import type { Request, RequestHandler } from "express";
import { z } from "zod";

import {
  completeMfaChallenge,
  getUserSessions,
  loginWithPassword,
  logoutAllSessions,
  logoutSession,
  refreshSession,
  registerUser,
  type AuthContext,
} from "../services/auth.service";
import { findUserById } from "../services/user.service";
import { ApiError } from "../utils/api-error";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(1).max(120).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const mfaSchema = z.object({
  mfaToken: z.string().min(1),
  code: z.string().min(6).max(8),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

function buildAuthContext(req: Request): AuthContext {
  const context: AuthContext = {};

  if (req.ip) {
    context.ipAddress = req.ip;
  }

  const userAgent = req.get("user-agent");
  if (userAgent) {
    context.userAgent = userAgent;
  }

  return context;
}

export const authController = {
  register: (async (req, res, next) => {
    try {
      const body = registerSchema.parse(req.body);
      const user = await registerUser({
        ...body,
        displayName: body.displayName ?? null,
      });
      res.status(201).json({ user });
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  login: (async (req, res, next) => {
    try {
      const body = loginSchema.parse(req.body);
      const context = buildAuthContext(req);

      const result = await loginWithPassword(body.email, body.password, context);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  verifyMfa: (async (req, res, next) => {
    try {
      const body = mfaSchema.parse(req.body);
      const context = buildAuthContext(req);

      const result = await completeMfaChallenge(body.mfaToken, body.code, context);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  refresh: (async (req, res, next) => {
    try {
      const body = refreshSchema.parse(req.body);
      const result = await refreshSession(body.refreshToken);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  logout: (async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new ApiError(401, "Not authenticated");
      }

      await logoutSession(req.auth.userId, req.auth.sessionId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  logoutAll: (async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new ApiError(401, "Not authenticated");
      }

      await logoutAllSessions(req.auth.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  sessions: (async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new ApiError(401, "Not authenticated");
      }

      const sessions = await getUserSessions(req.auth.userId);
      res.json({ sessions });
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,

  me: (async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new ApiError(401, "Not authenticated");
      }

      const user = await findUserById(req.auth.userId);
      if (!user) {
        throw new ApiError(404, "User not found");
      }

      res.json({
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          mfaEnabled: user.mfaEnabled,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }) as RequestHandler,
};

