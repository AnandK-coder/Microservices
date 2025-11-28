# Authentication Microservice Architecture

## Overview

This service provides secure user authentication for downstream applications. It exposes RESTful endpoints for username/password login, OAuth2 social login, multi-factor authentication (MFA), access token issuance, refresh token rotation, and session management. The service is designed to run as a stateless Node.js container backed by Redis for session storage and an SQL database for persistent user data.

## Core Components

- **API Layer (`Express`)**  
  Handles HTTP routing, request validation, and response formatting. All endpoints are namespaced under `/auth`.

- **Business Services**  
  Encapsulate domain logic for user management, password verification, token issuance, MFA operations, and OAuth2 flows.

- **Persistence Layer (`Prisma` + SQLite/PostgreSQL)**  
  Manages durable storage for users, credentials, MFA secrets, and audit trails. Prisma provides schema management and type-safe queries. SQLite is used locally; switch to PostgreSQL in production via environment configuration.

- **Cache & Session Store (`Redis`)**  
  Stores short-lived session records and refresh token metadata, enabling token revocation, MFA challenge throttling, and rate limiting.

- **Identity Providers (`OAuth2`)**  
  Integrates with third-party providers (e.g., Google) using OAuth2, normalizing provider profiles into internal user identities.

- **Token Service (`JWT`)**  
  Issues short-lived access tokens and long-lived refresh tokens. Access tokens encode scopes, user ID, and session ID. Tokens are signed with RS256 keys stored in a secure secrets manager.

- **MFA Service (TOTP)**  
  Generates and verifies time-based one-time passwords using `speakeasy`. Stores encrypted MFA secrets per user.

## Data Flow Summary

1. **Sign-up**  
   - User submits email/password.  
   - Password hashed with Argon2id.  
   - User record stored in database.  
   - Optional MFA enrollment initiated.

2. **Login (Password)**  
   - Validate credentials.  
   - Enforce MFA if enabled (send challenge, verify TOTP).  
   - Create session record in Redis with device metadata.  
   - Issue access + refresh tokens (JWT).

3. **Login (OAuth2)**  
   - User redirected to provider authorization URL.  
   - Callback exchanges authorization code for provider tokens.  
   - Provider profile mapped to internal user; new user optional auto-provision.  
   - Session + JWT issuance identical to password flow.

4. **Token Refresh**  
   - Client sends refresh token.  
   - Refresh token verified against Redis session.  
   - Rotate refresh token, revoke old session entry, issue new tokens.

5. **Logout / Revoke**  
   - Invalidate session in Redis and mark refresh token as revoked.  
   - Downstream services honour revocation via introspection endpoint.

## Security Measures

- Argon2id hashing with pepper support.  
- JWT signed with asymmetric keys (RS256).  
- Session IDs are UUIDv4; stored alongside device fingerprint + IP.  
- Redis TTLs enforce session expiry; refresh rotation prevents reuse.  
- Rate limits via Redis counters on login and MFA endpoints.  
- Input validation using `zod`.  
- Audit logging on authentication events.

## Deployment Considerations

- Environment variables define DB URLs, Redis URL, JWT key paths, OAuth client secrets, and MFA options.  
- Health checks at `/healthz` monitor Redis and DB connectivity.  
- Expose metrics via Prometheus endpoint `/metrics`.  
- Container image built with multi-stage Dockerfile (tsc build + dist).  
- Use HTTPS termination at ingress; enforce HSTS and secure cookies for web integrations.

## Next Steps

1. Bootstrap project scaffold with TypeScript, Express, Prisma, Redis, and testing tooling.  
2. Implement authentication flows and integrate OAuth2 + MFA.  
3. Add comprehensive tests (unit + integration) and documentation.


