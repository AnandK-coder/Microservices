import pino, { type TransportSingleOptions } from "pino";

import { env, isProduction } from "./env";

export const logger = pino({
  level: isProduction ? "info" : "debug",
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
          },
        } satisfies TransportSingleOptions<Record<string, unknown>>,
      }),
  base: {
    env: env.NODE_ENV,
    service: "auth-service",
  },
});

