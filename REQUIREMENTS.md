# System Requirements

## Runtime requirements

| Component | Requirement |
|---|---|
| Node.js | 18 or newer |
| npm | 9 or newer |
| PostgreSQL | 14 or newer |
| Backend | Express API, default port `5000` |
| Frontend | React single-page application, development port `3000` |
| Browser | Current evergreen browser with JavaScript enabled |

Version targets are the project's stated baseline; deployment qualification on the exact production versions remains required.

## Configuration

The backend requires a strong, private `JWT_SECRET` and a reachable PostgreSQL database. Configure either `DATABASE_URL` or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. `PORT` is optional and defaults to `5000`. Hosted database TLS certificate verification is enabled by default.

Keep credentials and production configuration outside source control. Use separate credentials and databases for development, test, and production.

## Functional requirements

1. Taxpayers can register, submit required profile/document information, and view their tax and TCC workflow status.
2. Authorized staff can review assigned taxpayer registrations, receipts, and TCC applications.
3. Administrators can manage records within their configured geographic and role scope.
4. Approved TCCs can be generated, retrieved by authorized users, and checked through certificate verification.
5. Unknown frontend routes render a human-readable 404 page, including on direct URL loads through configured SPA rewrites or static-host error documents; unknown API routes return a JSON 404 response.
6. The health endpoint reports database availability accurately and returns an unavailable status when PostgreSQL cannot be queried.

These are intended product requirements, not a claim that every route or permission has passed acceptance testing.

## Operational and security requirements

- Enforce authentication and server-side authorization on every protected API operation.
- Use TLS for application and database connections; verify certificates in production.
- Store passwords using an established password hash and use managed secrets for signing/database credentials.
- Restrict and validate uploaded files; define retention, access, backup, and deletion policies for taxpayer documents.
- Keep personal, payment, and identity data out of logs, public artifacts, and demo fixtures.
- Provide database backup/restore procedures, audit logging, monitoring, and incident-response ownership.
- Verify tax rules, notices, generated certificates, language translations, and legal obligations with the relevant Ethiopian authorities and counsel.

## Release gates

- Remove tracked secrets and generated archives/dependencies; rotate any credential exposed in Git history.
- Complete a security, privacy, dependency-license, and data-ownership review.
- Add backend automated tests for authentication, role boundaries, validation, error handling, and database-backed flows.
- Run end-to-end checks for registration, payment/receipt review, TCC approval, certificate verification, and 404 behavior.
- Confirm production environment configuration, migrations, TLS, backups, observability, and deployment rollback.
- Replace the copyright-holder placeholder in `LICENSE` and approve commercial license terms.
