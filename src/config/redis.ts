import Redis from "ioredis";

import { env } from "./env";
import { logger } from "./logger";

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 2,
});

redis.on("connect", () => {
  logger.info("Connected to Redis");
});

redis.on("error", (error) => {
  logger.error({ error }, "Redis connection error");
});

