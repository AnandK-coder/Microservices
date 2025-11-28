import type { Profile } from "passport";

import { issueSessionForUser } from "./auth.service";
import { createUser, findUserByEmail } from "./user.service";
import { prisma } from "../config/prisma";
import { ApiError } from "../utils/api-error";

type OAuthContext = {
  ipAddress?: string;
  userAgent?: string;
};

type OAuthTokens = {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scope?: string | null;
};

function extractPrimaryEmail(profile: Profile): string | null {
  const emails = profile.emails ?? [];
  return emails.length > 0 ? emails[0]?.value ?? null : null;
}

export async function handleGoogleOAuth(
  profile: Profile,
  tokens: OAuthTokens,
  context: OAuthContext,
) {
  if (!profile.id) {
    throw new ApiError(400, "Google profile is missing an identifier");
  }

  const provider = "google";
  const providerAccountId = profile.id;

  const existingAccount = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    include: { user: true },
  });

  const accountData = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? null,
    scope: tokens.scope ?? null,
    expiresAt: tokens.expiresAt ?? null,
  };

  if (existingAccount?.user) {
    await prisma.account.update({
      where: { id: existingAccount.id },
      data: accountData,
    });

    const result = await issueSessionForUser(existingAccount.user, context);
    return result;
  }

  const email = extractPrimaryEmail(profile);
  if (!email) {
    throw new ApiError(400, "Unable to determine email address from Google profile");
  }

  const existingUser = await findUserByEmail(email);
  const user =
    existingUser ??
    (await createUser({
      email,
      displayName: profile.displayName ?? profile.name?.givenName ?? null,
    }));

  const account = await prisma.account.create({
    data: {
      provider,
      providerAccountId,
      userId: user.id,
      ...accountData,
    },
  });

  if (!account) {
    throw new ApiError(500, "Failed to link Google account");
  }

  const result = await issueSessionForUser(user, context);
  return result;
}

