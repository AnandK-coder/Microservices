import { PrismaClient } from "@prisma/client";

import { env } from "./env";
import { logger } from "./logger";

export const prisma = new PrismaClient({
  log: env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["warn", "error"],
});

process.on("beforeExit", async () => {
  await prisma.$disconnect();
  logger.info("Disconnected Prisma client");
});

