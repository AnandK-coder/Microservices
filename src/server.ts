import http from "http";

import { app } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { redis } from "./config/redis";
import { shutdownRateLimiter } from "./middleware/rate-limit";

async function start() {
  try {
    await redis.connect();

    const server = http.createServer(app);

    server.listen(env.PORT, () => {
      logger.info({ port: env.PORT }, "Authentication service listening");
    });

    const shutdown = (signal: NodeJS.Signals) => {
      logger.info({ signal }, "Shutting down gracefully");
      server.close(() => {
        redis.quit().catch((error) => logger.error({ error }, "Failed to quit Redis"));
        shutdownRateLimiter().catch((error) =>
          logger.error({ error }, "Failed to shutdown rate limiter"),
        );
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    logger.error({ error }, "Failed to start server");
    process.exit(1);
  }
}

void start();

