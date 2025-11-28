import type { RequestHandler } from "express";
import { ZodError, type ZodSchema } from "zod";

import { ApiError } from "../utils/api-error";

type Schemas = {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
};

export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        const result = schemas.body.parse(req.body);
        req.body = result;
      }

      if (schemas.query) {
        const result = schemas.query.parse(req.query);
        req.query = result as typeof req.query;
      }

      if (schemas.params) {
        const result = schemas.params.parse(req.params);
        req.params = result as typeof req.params;
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return next(new ApiError(400, "Invalid request payload", error.flatten()));
      }

      return next(error as Error);
    }
  };
}

