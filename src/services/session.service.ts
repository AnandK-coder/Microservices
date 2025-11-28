import type { ChainableCommander } from "ioredis";
import { v4 as uuid } from "uuid";

import { env } from "../config/env";
import { redis } from "../config/redis";
import { hashToken } from "../utils/crypto";

const namespace = env.SESSION_NAMESPACE;

export type CreateSessionInput = {
  sessionId?: string;
  userId: string;
  refreshToken: string;
  ipAddress?: string;
  userAgent?: string;
  context?: Record<string, unknown>;
};

type SessionRecord = {
  id: string;
  userId: string;
  refreshTokenHash: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  ipAddress?: string;
  userAgent?: string;
  context?: Record<string, unknown>;
};

const ttlSeconds = env.SESSION_TTL_SECONDS;

function sessionKey(sessionId: string) {
  return `${namespace}:${sessionId}`;
}

function userSessionsKey(userId: string) {
  return `${namespace}:user:${userId}`;
}

function parseSession(value: string | null): SessionRecord | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as SessionRecord;
  } catch {
    return null;
  }
}

async function execPipeline(pipeline: ChainableCommander): Promise<void> {
  const results = (await pipeline.exec()) as [Error | null, unknown][] | null;
  if (!results) return;

  for (const [error] of results) {
    if (error) {
      throw error;
    }
  }
}

export async function createSession({
  sessionId: providedSessionId,
  userId,
  refreshToken,
  ipAddress,
  userAgent,
  context,
}: CreateSessionInput): Promise<SessionRecord> {
  const sessionId = providedSessionId ?? uuid();
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + ttlSeconds * 1000);

  const baseSession: SessionRecord = {
    id: sessionId,
    userId,
    refreshTokenHash: hashToken(refreshToken),
    createdAt: issuedAt.toISOString(),
    updatedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  const session: SessionRecord = {
    ...baseSession,
    ...(ipAddress ? { ipAddress } : {}),
    ...(userAgent ? { userAgent } : {}),
    ...(context ? { context } : {}),
  };

  const pipeline = redis.multi();
  pipeline.set(sessionKey(sessionId), JSON.stringify(session), "EX", ttlSeconds);
  pipeline.sadd(userSessionsKey(userId), sessionId);
  pipeline.expire(userSessionsKey(userId), ttlSeconds);

  await execPipeline(pipeline);

  return session;
}

export async function getSession(sessionId: string): Promise<SessionRecord | null> {
  const raw = await redis.get(sessionKey(sessionId));
  return parseSession(raw);
}

export async function verifySession(
  sessionId: string,
  refreshToken: string,
): Promise<SessionRecord | null> {
  const session = await getSession(sessionId);
  if (!session) {
    return null;
  }

  if (session.refreshTokenHash !== hashToken(refreshToken)) {
    return null;
  }

  return session;
}

export async function rotateSession(
  sessionId: string,
  refreshToken: string,
): Promise<SessionRecord | null> {
  const session = await getSession(sessionId);
  if (!session) {
    return null;
  }

  const updatedAt = new Date();
  const expiresAt = new Date(updatedAt.getTime() + ttlSeconds * 1000);
  const updated: SessionRecord = {
    ...session,
    refreshTokenHash: hashToken(refreshToken),
    updatedAt: updatedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  const pipeline = redis.multi();
  pipeline.set(sessionKey(sessionId), JSON.stringify(updated), "EX", ttlSeconds);
  pipeline.expire(userSessionsKey(session.userId), ttlSeconds);

  await execPipeline(pipeline);

  return updated;
}

export async function removeSession(sessionId: string, userId: string): Promise<void> {
  const pipeline = redis.multi();
  pipeline.del(sessionKey(sessionId));
  pipeline.srem(userSessionsKey(userId), sessionId);

  await execPipeline(pipeline);
}

export async function removeAllUserSessions(userId: string): Promise<void> {
  const key = userSessionsKey(userId);
  const sessionIds = await redis.smembers(key);

  if (!sessionIds.length) {
    return;
  }

  const pipeline = redis.multi();
  sessionIds.forEach((sessionId) => {
    pipeline.del(sessionKey(sessionId));
  });
  pipeline.del(key);

  await execPipeline(pipeline);
}

export async function listUserSessions(userId: string): Promise<SessionRecord[]> {
  const key = userSessionsKey(userId);
  const sessionIds = await redis.smembers(key);

  if (!sessionIds.length) {
    return [];
  }

  const pipeline = redis.multi();
  sessionIds.forEach((sessionId) => pipeline.get(sessionKey(sessionId)));

  const results = (await pipeline.exec()) as [Error | null, string | null][] | null;
  if (!results) {
    return [];
  }

  return results
    .map(([error, value]) => {
      if (error || !value) {
        return null;
      }

      return parseSession(value);
    })
    .filter((session): session is SessionRecord => Boolean(session));
}

