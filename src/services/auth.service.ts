import type { User } from "@prisma/client";
import { v4 as uuid } from "uuid";

import { hashPassword, verifyPassword } from "./hash.service";
import { verifyEncryptedMfaToken } from "./mfa.service";
import {
  createSession,
  listUserSessions,
  removeAllUserSessions,
  removeSession,
  rotateSession,
  verifySession,
} from "./session.service";
import type { CreateSessionInput } from "./session.service";
import {
  signAccessToken,
  signMfaToken,
  signRefreshToken,
  verifyMfaToken as decodeMfaToken,
  verifyRefreshToken,
} from "./token.service";
import { createUser, findUserByEmail } from "./user.service";
import { prisma } from "../config/prisma";
import { ApiError } from "../utils/api-error";

export type AuthContext = {
  ipAddress?: string;
  userAgent?: string;
  [key: string]: unknown;
};

type TokenBundle = {
  accessToken: string;
  accessExpiresAt: Date;
  refreshToken: string;
  refreshExpiresAt: Date;
  sessionId: string;
};

type SanitizedUser = Pick<
  User,
  "id" | "email" | "displayName" | "mfaEnabled" | "createdAt" | "updatedAt"
>;

export type LoginSuccessResponse = {
  requiresMfa: false;
  tokens: TokenBundle;
  user: SanitizedUser;
};

type LoginMfaResponse = {
  requiresMfa: true;
  mfaToken: string;
  mfaTokenExpiresAt: Date;
  user: SanitizedUser;
};

export type LoginResponse = LoginSuccessResponse | LoginMfaResponse;

function sanitizeUser(user: User): SanitizedUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName ?? null,
    mfaEnabled: user.mfaEnabled,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function buildTokenBundle(userId: string, sessionId: string): TokenBundle {
  const { token: accessToken, expiresAt: accessExpiresAt } = signAccessToken(userId, sessionId);
  const { token: refreshToken, expiresAt: refreshExpiresAt } = signRefreshToken(
    userId,
    sessionId,
  );

  return { accessToken, accessExpiresAt, refreshToken, refreshExpiresAt, sessionId };
}

export async function registerUser(input: {
  email: string;
  password: string;
  displayName?: string | null;
}): Promise<SanitizedUser> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new ApiError(409, "An account with that email already exists");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await createUser({
    email: input.email,
    passwordHash,
    displayName: input.displayName ?? null,
  });

  return sanitizeUser(user);
}

export async function loginWithPassword(
  email: string,
  password: string,
  context: AuthContext,
): Promise<LoginResponse> {
  const user = await findUserByEmail(email);
  if (!user || !user.passwordHash) {
    throw new ApiError(401, "Invalid credentials");
  }

  const isValidPassword = await verifyPassword(user.passwordHash, password);
  if (!isValidPassword) {
    throw new ApiError(401, "Invalid credentials");
  }

  const safeUser = sanitizeUser(user);

  if (user.mfaEnabled && user.mfaSecret) {
    const challengeId = uuid();
    const { token: mfaToken, expiresAt } = signMfaToken(user.id, challengeId, context);

    return {
      requiresMfa: true,
      mfaToken,
      mfaTokenExpiresAt: expiresAt,
      user: safeUser,
    };
  }

  return issueSessionForUser(user, context);
}

export async function completeMfaChallenge(
  mfaToken: string,
  code: string,
  context: AuthContext,
): Promise<LoginSuccessResponse> {
  const payload = decodeMfaToken(mfaToken);
  const userId = payload.sub;

  if (typeof userId !== "string") {
    throw new ApiError(400, "Invalid MFA token");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || !user.mfaSecret) {
    throw new ApiError(400, "MFA is not configured for this user");
  }

  const isValid = verifyEncryptedMfaToken(user.mfaSecret, code);
  if (!isValid) {
    throw new ApiError(401, "Invalid MFA code");
  }

  const sessionId = payload.sid ?? uuid();
  const challengeContext = (payload.context as AuthContext | undefined) ?? {};
  const combinedContext: AuthContext = {
    ...challengeContext,
    ...context,
  };

  return issueSessionForUser(user, combinedContext, sessionId);
}

export async function refreshSession(refreshToken: string): Promise<LoginSuccessResponse> {
  const payload = verifyRefreshToken(refreshToken);
  const userId = payload.sub;
  const sessionId = payload.sid;

  if (typeof userId !== "string" || typeof sessionId !== "string") {
    throw new ApiError(400, "Invalid refresh token payload");
  }

  const session = await verifySession(sessionId, refreshToken);
  if (!session) {
    throw new ApiError(401, "Refresh token is invalid or expired");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const tokens = buildTokenBundle(userId, sessionId);
  await rotateSession(sessionId, tokens.refreshToken);

  return {
    requiresMfa: false,
    tokens,
    user: sanitizeUser(user),
  };
}

export async function logoutSession(userId: string, sessionId: string): Promise<void> {
  await removeSession(sessionId, userId);
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await removeAllUserSessions(userId);
}

export async function getUserSessions(userId: string) {
  const sessions = await listUserSessions(userId);
  return sessions.map((session) => ({
    id: session.id,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    expiresAt: session.expiresAt,
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    context: session.context,
  }));
}

export async function issueSessionForUser(
  user: User,
  context: AuthContext,
  providedSessionId?: string,
): Promise<LoginSuccessResponse> {
  const sessionId = providedSessionId ?? uuid();
  const tokens = buildTokenBundle(user.id, sessionId);
  const { ipAddress, userAgent, ...metadata } = context;
  const metadataEntries = Object.entries(metadata).filter(([, value]) => value !== undefined);
  const contextMetadata =
    metadataEntries.length > 0
      ? Object.fromEntries(metadataEntries) as Record<string, unknown>
      : undefined;

  const sessionInput: CreateSessionInput = {
    sessionId,
    userId: user.id,
    refreshToken: tokens.refreshToken,
  };

  if (typeof ipAddress === "string") {
    sessionInput.ipAddress = ipAddress;
  }
  if (typeof userAgent === "string") {
    sessionInput.userAgent = userAgent;
  }
  if (contextMetadata) {
    sessionInput.context = contextMetadata;
  }

  await createSession(sessionInput);

  return {
    requiresMfa: false,
    tokens,
    user: sanitizeUser(user),
  };
}

