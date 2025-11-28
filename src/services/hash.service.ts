import argon2 from "argon2";

import { env } from "../config/env";

const ARGON_OPTIONS: argon2.Options & { type: typeof argon2.argon2id } = {
  type: argon2.argon2id,
  memoryCost: 64 * 1024,
  timeCost: 3,
  parallelism: 1,
};

function withPepper(input: string) {
  return env.PASSWORD_PEPPER ? `${input}${env.PASSWORD_PEPPER}` : input;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(withPepper(password), ARGON_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, withPepper(password), ARGON_OPTIONS);
}

