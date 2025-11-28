import type { Request } from "express";
import passport from "passport";
import type { Profile } from "passport";
import type { VerifyCallback } from "passport-google-oauth20";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

import { env } from "./env";
import { logger } from "./logger";
import { handleGoogleOAuth } from "../services/oauth.service";

type GoogleParams = {
  expires_in?: number;
  scope?: string | string[];
};

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CALLBACK_URL) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
        passReqToCallback: true,
      },
      async (req: Request, accessToken: string, refreshToken: string, params: GoogleParams, profile: Profile, done: VerifyCallback) => {
        try {
          const result = await handleGoogleOAuth(
            profile,
            {
              accessToken,
              refreshToken: refreshToken ?? null,
              scope: Array.isArray(params?.scope) ? params.scope.join(" ") : params?.scope ?? null,
              expiresAt:
                typeof params?.expires_in === "number"
                  ? new Date(Date.now() + Number(params.expires_in) * 1000)
                  : null,
            },
            {
              ...(req.ip ? { ipAddress: req.ip } : {}),
              ...(req.get("user-agent") ? { userAgent: req.get("user-agent") as string } : {}),
            },
          );
          done(null, result);
        } catch (error) {
          done(error as Error);
        }
      },
    ),
  );
} else {
  logger.warn("Google OAuth credentials not fully configured; skipping Google strategy");
}

export { passport };

