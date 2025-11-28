import type { RequestHandler } from "express";

import { verifyAccessToken } from "../services/token.service";
import { ApiError } from "../utils/api-error";

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return next(new ApiError(401, "Authorization header missing or malformed"));
  }

  try {
    const payload = verifyAccessToken(token);
    const userId = payload.sub;
    const sessionId = payload.sid;

    if (typeof userId !== "string" || typeof sessionId !== "string") {
      return next(new ApiError(401, "Invalid access token payload"));
    }

    req.auth = {
      userId,
      sessionId,
    };

    if (Array.isArray(payload.scope)) {
      req.auth.scope = payload.scope;
    }

    return next();
  } catch (error) {
    return next(new ApiError(401, "Invalid or expired access token", error));
  }
};

