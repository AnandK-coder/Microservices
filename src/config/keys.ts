import { readFileSync } from "node:fs";
import path from "node:path";

import { env } from "./env";
import { logger } from "./logger";

function readKey(filePath: string, description: string): string {
  const resolved = path.resolve(filePath);

  try {
    return readFileSync(resolved, "utf-8");
  } catch (error) {
    logger.error({ error, resolved, description }, "Failed to read key file");
    throw new Error(`Unable to load ${description} at ${resolved}`);
  }
}

export const keys = {
  access: {
    private: readKey(env.JWT_ACCESS_PRIVATE_KEY_PATH, "JWT access private key"),
    public: readKey(env.JWT_ACCESS_PUBLIC_KEY_PATH, "JWT access public key"),
  },
  refresh: {
    private: readKey(env.JWT_REFRESH_PRIVATE_KEY_PATH, "JWT refresh private key"),
    public: readKey(env.JWT_REFRESH_PUBLIC_KEY_PATH, "JWT refresh public key"),
  },
};

