## Implementation Plan

### 1. Core Services

- **Hashing Service**  
  - Wrap Argon2id hashing + verification.
  - Support optional pepper via env secret.

- **Token Service**  
  - Load RSA key pairs from file system on boot.  
  - Issue access & refresh JWTs (RS256).  
  - Verify & decode tokens.  
  - Provide helper to sign MFA challenge tokens (short-lived).

- **Session Service**  
  - Store sessions in Redis using namespace + session ID.  
  - Persist payload (userId, device info, refreshTokenHash, issuedAt, expiresAt).  
  - Handle create, get, rotate, revoke, listByUser.

- **MFA Service**  
  - Manage TOTP secret generation with Speakeasy.  
  - Verify codes, enforce drift tolerance, throttle attempts using Redis counters.  
  - Generate encrypted backup codes.

- **OAuth Service**  
  - Configure Passport (Google) for OAuth2 login.  
  - Normalize profile, link/create user + account.

### 2. Controllers & Routes

- `/auth/register` — create user, optional MFA setup.  
- `/auth/login` — username/password, enforce MFA as needed.  
- `/auth/mfa/challenge` — verify TOTP, finalize session.  
- `/auth/token/refresh` — rotate refresh token, issue new tokens.  
- `/auth/logout` — revoke session, optional all sessions via query flag.  
- `/auth/sessions` — list active sessions, allow revocation.  
- `/auth/oauth/google` & callback — start/complete OAuth2 login.

### 3. Middleware

- Request validation using Zod schemas.  
- Rate limiting using `rate-limiter-flexible`.  
- Authentication guard for protected endpoints (bearer access tokens).
- Attach request-scoped logger context (pino).

### 4. Persistence & Prisma

- Add migration for models defined.  
- Seed script for local development user.  
- Repository helpers for User, Account, AuditEvent.

### 5. Testing

- Unit tests for services (token, session, MFA).  
- Integration tests for auth flows with supertest + in-memory Redis (upstash mock or redis-mock) + SQLite memory DB.

### 6. Operational

- Add Dockerfile and docker-compose (app + redis + db).  
- Health check extends to Prisma + Redis connectivity.  
- Metrics endpoint (Prometheus) for login attempts, sessions, MFA success rate.  
- Update documentation with API reference and sequence diagrams.


