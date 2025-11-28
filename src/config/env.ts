import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const optionalString = z
  .string()
  .transform((value) => (value.trim().length === 0 ? undefined : value))
  .optional();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  JWT_ACCESS_PRIVATE_KEY_PATH: z.string().min(1),
  JWT_ACCESS_PUBLIC_KEY_PATH: z.string().min(1),
  JWT_REFRESH_PRIVATE_KEY_PATH: z.string().min(1),
  JWT_REFRESH_PUBLIC_KEY_PATH: z.string().min(1),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 24 * 14),
  JWT_ISSUER: z.string().min(1).default("auth-service"),
  JWT_AUDIENCE: optionalString,
  MFA_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 24 * 30),
  SESSION_NAMESPACE: z.string().min(1).default("auth:sessions"),

  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),

  PASSWORD_PEPPER: optionalString,
  MFA_ENCRYPTION_KEY: optionalString,

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_CALLBACK_URL: optionalString,
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";

