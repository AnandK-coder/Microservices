import type { RequestHandler } from "express";

import { ApiError } from "../utils/api-error";

export const notFoundHandler: RequestHandler = (req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.path} not found`));
};

