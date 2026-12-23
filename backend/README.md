# Backend

Express API for the Ethiopian Tax Clearance Certificate application. The API listens on `PORT` (default `5000`) and uses PostgreSQL.

## Setup

```powershell
npm install
npm run dev
```

Create a local `backend/.env` file (do not commit it) with either a `DATABASE_URL` or the local database settings below:

```dotenv
PORT=5000
JWT_SECRET=replace-with-a-long-random-secret
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tax_clearance_db
DB_USER=postgres
DB_PASSWORD=replace-with-a-local-password
```

For hosted PostgreSQL, set `DATABASE_URL`. TLS certificate verification is enabled by default; `DB_SSL_REJECT_UNAUTHORIZED=false` disables verification and should not be used in production.

Review the scripts in `scripts/` before running them. Use a disposable database for setup and test data. Do not use production taxpayer data in development.

## Endpoints

- `GET /` — service status
- `GET /api/health` — checks PostgreSQL connectivity and returns `503` if the database is unavailable
- `/api/auth`, `/api/tax`, `/api/tcc`, `/api/taxpayer`, `/api/town-admin`, `/api/regional-admin` — route groups registered in `server.js`

Unknown backend paths return a JSON `404`. No route inventory endpoint is exposed.

## Tests

The backend `npm test` command is currently a placeholder and does not run tests. Add automated route, authorization, and database integration tests before production use.
