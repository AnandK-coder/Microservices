import type { ErrorRequestHandler } from "express";

import { logger } from "../config/logger";
import { ApiError } from "../utils/api-error";

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (!err) {
    return next();
  }

  const isApiError = err instanceof ApiError;
  const statusCode = isApiError ? err.statusCode : 500;
  const message = isApiError ? err.message : "Internal server error";

  logger.error(
    {
      err,
      path: req.path,
      method: req.method,
      requestId: req.headers["x-request-id"],
    },
    "Request failed",
  );

  res.status(statusCode).json({
    error: {
      message,
      details: isApiError ? err.details ?? null : null,
    },
  });
};

