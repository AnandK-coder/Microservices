import crypto from "node:crypto";
import speakeasy from "speakeasy";

import { env } from "../config/env";
import {
  decryptSensitive,
  deriveKeyFromBase64,
  encryptSensitive,
  generateBackupCodes,
} from "../utils/crypto";

const issuer = env.JWT_ISSUER ?? "Auth Service";
const encryptionKey = env.MFA_ENCRYPTION_KEY
  ? deriveKeyFromBase64(env.MFA_ENCRYPTION_KEY)
  : null;

function requireEncryptionKey(): Buffer {
  if (!encryptionKey) {
    throw new Error("MFA_ENCRYPTION_KEY is required to use MFA features");
  }

  return encryptionKey;
}

export type MfaSecret = {
  secret: string;
  otpauthUrl: string;
  encryptedSecret: string;
  backupCodes: string[];
  recoveryCodeHash: string;
};

export function generateMfaSecret(email: string): MfaSecret {
  const secret = speakeasy.generateSecret({
    length: 32,
    name: `${issuer}:${email}`,
  });

  const backupCodes = generateBackupCodes();
  const recoveryCode = crypto.randomBytes(16).toString("hex");
  const recoveryCodeHash = crypto.createHash("sha256").update(recoveryCode).digest("hex");

  return {
    secret: secret.base32,
    otpauthUrl: secret.otpauth_url ?? "",
    encryptedSecret: encryptSensitive(secret.base32, requireEncryptionKey()),
    backupCodes,
    recoveryCodeHash,
  };
}

export function verifyMfaToken(secret: string, token: string): boolean {
  return speakeasy.totp.verify({
    secret,
    encoding: "base32",
    token,
    window: 1,
  });
}

export function verifyEncryptedMfaToken(encryptedSecret: string, token: string): boolean {
  const decrypted = decryptSensitive(encryptedSecret, requireEncryptionKey());
  return verifyMfaToken(decrypted, token);
}

