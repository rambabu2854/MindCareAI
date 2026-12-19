# Local deployment and configuration

Use `setup.bat` and `run.bat` for the standard Windows workflow. Both resolve paths relative to their own location. Node.js 24 or later is required. The launchers use a new mindcare-v2.db and ports 3100/4100.

## Manual setup

In server, install dependencies with `npm ci`. Copy `.env.example` to `.env` only if you do not already have one. Set DATABASE_URL to the intended SQLite database. Do not point schema tools at a valuable database without a backup.

Run:

```
npx prisma generate
node scripts/init-db.cjs
npm run build
npm run seed
npm start
```

`npm run seed` is non-destructive: it creates an example account and separate synthetic organization only when the configured ADMIN_EMAIL does not exist. The default email is reviewer@mindcare.local; a strong password is randomly generated. You may supply ADMIN_EMAIL and ADMIN_PASSWORD through the process environment (minimum 12 characters). There is no password reset or shared default credential. Original accounts with dummy hashes cannot log in.

In client, `npm ci`, `npm run build -- --webpack`, then `npm start -- --hostname 127.0.0.1 --port 3100`.

The client sends same-origin /api requests. The Next.js rewrite forwards them to API_INTERNAL_URL (default http://127.0.0.1:4100); configure that value at build time. APP_ORIGINS is a comma-separated exact-origin allowlist for writes. No wildcard CORS is enabled. Scripted writes must send an allowed Origin header and a valid session cookie.

LOCAL_ONLY=true binds the backend to loopback. Production mode requires SECURE_COOKIES=true unless LOCAL_ONLY=true. Production hosting has not been performed or validated. HTTPS and a trusted reverse proxy are required before external use; do not expose this local configuration publicly.

## Optional local Docker workflow

Use Docker Compose with BuildKit additional build contexts. Build from the repository root so the server image includes python-ai/prepare.py. The generated credential file is inside the container at /app/.local-login.txt. Keep it private and save it before recreating the container. The automated server image check covers Python retrieval. Test the full stack separately.

`docker compose up --build -d` binds only the client to 127.0.0.1:3100. The API is internal to the Docker network, with a persistent named SQLite volume. After the first startup, run `docker compose exec server node scripts/setup.cjs` and save the generated credentials. No account is seeded automatically. This configuration uses HTTP for loopback use and is not a production hosting configuration.

## Backups and audit

The launchers preserve the original dev.db. Back up the working SQLite database using a consistent SQLite backup or after stopping services; protect it as sensitive data if you later load real records. Review/correction writes and audit entries use transactions. Audit data remains editable by someone with database access; no tamper-proof archive is claimed.
