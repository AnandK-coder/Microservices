import type { RequestHandler } from "express";
import { RateLimiterRedis } from "rate-limiter-flexible";

import { env } from "../config/env";
import { logger } from "../config/logger";
import { redis } from "../config/redis";
import { ApiError } from "../utils/api-error";

const rateLimiterClient = redis.duplicate();
rateLimiterClient.on("error", (error) => {
  logger.error({ error }, "Rate limiter Redis client error");
});

void rateLimiterClient.connect().catch((error) => {
  logger.error({ error }, "Failed to connect rate limiter Redis client");
});

const limiter = new RateLimiterRedis({
  storeClient: rateLimiterClient,
  keyPrefix: "rate",
  points: env.RATE_LIMIT_MAX_ATTEMPTS,
  duration: env.RATE_LIMIT_WINDOW_SECONDS,
});

export function rateLimit(keyPrefix: string): RequestHandler {
  return async (req, _res, next) => {
    const key = `${keyPrefix}:${req.ip ?? "unknown"}`;

    try {
      await limiter.consume(key);
      next();
    } catch {
      next(new ApiError(429, "Too many requests"));
    }
  };
}

export async function shutdownRateLimiter() {
  try {
    await rateLimiterClient.quit();
  } catch (error) {
    logger.warn({ error }, "Failed to gracefully shutdown rate limiter client");
  }
}

