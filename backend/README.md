# Backend

Express API for the Ethiopian Tax Clearance Certificate application. The API listens on `PORT` (default `3000`) and uses PostgreSQL when configured.

## Setup

```powershell
npm install
npm run dev
```

Create a local `backend/.env` file (do not commit it) with either a `DATABASE_URL` or the local database settings below:

```dotenv
PORT=3000
JWT_SECRET=replace-with-a-long-random-secret
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tax_clearance_db
DB_USER=postgres
DB_PASSWORD=replace-with-a-local-password
```

For hosted PostgreSQL, set `DATABASE_URL`. The local JSON fallback store is used when PostgreSQL is not configured or cannot be reached. It starts with empty user and transaction collections; its runtime data is kept in the ignored `backend/data/` directory. Do not use the fallback store for production data.

The backend integration test opts into synthetic demo data with `ETAX_DEMO_MODE=true` and a test-only password. Do not enable demo mode in a production deployment. Review scripts in `scripts/` before running them. Use a disposable database for setup and test data; never use production taxpayer data in development.

## Endpoints

- `GET /` — service status
- `GET /api/health` — reports API and configured database/fallback-store status
- `/api/auth`, `/api/tax`, `/api/tcc`, `/api/taxpayer`, `/api/town-admin`, `/api/regional-admin` — route groups registered in `server.js`

Unknown backend paths return a JSON `404`. No route inventory endpoint is exposed.

## Tests

From the repository root, run `npm test --workspace=backend`. The integration test starts a local server and exercises the demo fallback store. Review test logs and use isolated test data.
