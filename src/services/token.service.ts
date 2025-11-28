import jwt from "jsonwebtoken";

import { env } from "../config/env";
import { keys } from "../config/keys";

type JwtSignOptions = {
  expiresIn: number;
  subject: string;
  sessionId?: string;
  scope?: string[];
  tokenType: "access" | "refresh" | "mfa";
};

type SignResult = {
  token: string;
  expiresAt: Date;
};

type AccessTokenPayload = jwt.JwtPayload & {
  sid: string;
  scope?: string[];
  token_type: "access";
};

type RefreshTokenPayload = jwt.JwtPayload & {
  sid: string;
  token_type: "refresh";
};

type MfaTokenPayload = jwt.JwtPayload & {
  sid: string;
  challengeId?: string;
  context?: Record<string, unknown>;
  token_type: "mfa";
};

const baseVerifyOptions: jwt.VerifyOptions = {
  algorithms: ["RS256"],
  issuer: env.JWT_ISSUER,
  ...(env.JWT_AUDIENCE ? { audience: env.JWT_AUDIENCE } : {}),
};

function signToken(
  key: string,
  { expiresIn, subject, sessionId, scope, tokenType }: JwtSignOptions,
  additionalPayload: Record<string, unknown> = {},
): SignResult {
  const payload: jwt.JwtPayload = {
    ...additionalPayload,
    sid: sessionId,
    scope,
    token_type: tokenType,
  };

  const token = jwt.sign(payload, key, {
    algorithm: "RS256",
    expiresIn,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE ?? undefined,
    subject,
    jwtid: sessionId,
  });

  return {
    token,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
}

export function signAccessToken(
  userId: string,
  sessionId: string,
  scope: string[] = [],
): SignResult {
  return signToken(
    keys.access.private,
    {
      expiresIn: env.JWT_ACCESS_TTL_SECONDS,
      subject: userId,
      sessionId,
      scope,
      tokenType: "access",
    },
    { sid: sessionId },
  );
}

export function signRefreshToken(userId: string, sessionId: string): SignResult {
  return signToken(
    keys.refresh.private,
    {
      expiresIn: env.JWT_REFRESH_TTL_SECONDS,
      subject: userId,
      sessionId,
      tokenType: "refresh",
    },
    { sid: sessionId },
  );
}

export function signMfaToken(
  userId: string,
  challengeId: string,
  context?: Record<string, unknown>,
): SignResult {
  return signToken(
    keys.access.private,
    {
      expiresIn: env.MFA_TOKEN_TTL_SECONDS,
      subject: userId,
      sessionId: challengeId,
      tokenType: "mfa",
    },
    {
      challengeId,
      context,
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, keys.access.public, baseVerifyOptions) as AccessTokenPayload;
  if (decoded.token_type !== "access") {
    throw new Error("Token is not an access token");
  }

  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, keys.refresh.public, baseVerifyOptions) as RefreshTokenPayload;
  if (decoded.token_type !== "refresh") {
    throw new Error("Token is not a refresh token");
  }

  return decoded;
}

export function verifyMfaToken(token: string): MfaTokenPayload {
  const decoded = jwt.verify(token, keys.access.public, baseVerifyOptions) as MfaTokenPayload;
  if (decoded.token_type !== "mfa") {
    throw new Error("Token is not an MFA challenge token");
  }

  return decoded;
}

