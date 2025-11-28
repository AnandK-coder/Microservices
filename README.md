# Authentication Microservice

Secure Node.js authentication microservice featuring JWT access/refresh tokens, OAuth2 social login, multi-factor authentication (MFA), Redis-backed session management, and rate-limited login flows.

## Tech Stack

- Node.js + Express (TypeScript)
- Prisma ORM (SQLite dev, PostgreSQL prod)
- Redis (sessions, rate limiting)
- JWT (RS256)
- OAuth2 (Google by default)
- Pino logging, Zod validation, Argon2 password hashing

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Environment configuration**

   - Copy `config/env.example` to `.env` and adjust values.
   - Generate RSA key pairs for access (`access-private.pem` / `access-public.pem`) and refresh tokens (`refresh-private.pem` / `refresh-public.pem`). Store them securely and update the `.env` paths.
   - Create a 32-byte base64-encoded MFA encryption key (`openssl rand -base64 32`) and set `MFA_ENCRYPTION_KEY`.
   - Optional: configure Google OAuth credentials and callback URL to enable social login.

3. **Database & Prisma**

   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

4. **Run in development**

   ```bash
   npm run dev
   ```

5. **Build & run production bundle**

   ```bash
   npm run build
   npm start
   ```

## Project Structure

- `src/` – Application source (Express app, routes, services, config)
- `prisma/` – Prisma schema and migrations
- `config/` – Environment templates, secrets guidance
- `docs/` – Architecture and design references

## API Highlights

- `POST /auth/register` – email/password sign-up
- `POST /auth/login` – password login with MFA challenge support
- `POST /auth/mfa/verify` – complete MFA challenge and issue tokens
- `POST /auth/token/refresh` – refresh + rotate tokens
- `POST /auth/logout` / `POST /auth/logout-all` – revoke one or all sessions
- `GET /auth/sessions` – list active sessions (requires access token)
- `GET /auth/oauth/google` – begin Google OAuth2 login, callback at `/auth/oauth/google/callback`

## Next Steps

- Build MFA enrollment & recovery endpoints
- Add audit logging and Prometheus metrics
- Harden OAuth multi-provider support and refresh handling
- Write automated tests and CI workflows

