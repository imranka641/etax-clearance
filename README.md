# Ethiopian Tax Clearance Certificate System

A full-stack application for taxpayer registration, tax-payment workflows, Tax Clearance Certificate (TCC) applications, certificate verification, and multi-level administration.

> This repository describes a software product; it is not an official service of a government authority unless separately authorized. Tax calculations, predictions, and verification outputs must be validated by the relevant authority before operational use.

## Product status

The application is under active development. Some administrative routes are placeholders, and the repository has not been independently certified for production, regulatory compliance, or sale. See [PRD.md](./PRD.md) for product scope and acceptance criteria, and [REQUIREMENTS.md](./REQUIREMENTS.md) for technical prerequisites and release gates.

## Features

- Taxpayer registration, profile management, document submission, and payment history
- TCC application, staff review, certificate generation, and public certificate verification
- Town, regional, and national administration workflows
- Staff dashboards and receipt/application review
- PDF and QR-code services, tax prediction, and tax-verification features
- JWT-based authentication and role-oriented interfaces

Feature availability and authorization must be verified against the running deployment; a visible frontend route alone does not guarantee backend authorization.

## Technology

- Frontend: React, React Router, React Bootstrap
- Backend: Node.js, Express, PostgreSQL
- Supporting services: JWT, PDFKit, QRCode, Multer

## Requirements

- Node.js 18 or newer and npm 9 or newer
- PostgreSQL 14 or newer
- Git

Install dependencies separately:

```powershell
cd backend
npm install
cd ..\frontend
npm install
```

Configure the backend environment before starting it. See [backend/README.md](./backend/README.md) for database, JWT, and TLS settings. Apply and review the SQL setup scripts in `backend/scripts/` against a disposable database before using them on real data.

Start the services in separate terminals:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm start
```

The backend defaults to port `5000`; the Create React App development server defaults to port `3000`. The frontend API base URL must be configured for the intended deployment. The frontend includes a Netlify SPA rewrite and a standalone static-host 404 page; configure equivalent fallback behavior on other hosts.

## Validation

From `frontend/`:

```powershell
npm test -- --watchAll=false
npm run build
```

The backend currently has no automated test suite configured. Do not treat a successful frontend build as proof that database, authorization, payment, or certificate workflows are production-ready.

## Repository documents

- [Product requirements (PRD)](./PRD.md)
- [Technical requirements and release gates](./REQUIREMENTS.md)
- [Proprietary license notice](./LICENSE)
- [Backend setup](./backend/README.md)
- [Frontend setup](./frontend/README.md)

## Commercial and security handoff

The repository currently contains tracked environment, dependency, and archive files. The environment file was not inspected. Before sharing or selling this repository:

1. Remove secrets from the current revision and rotate every credential that may have appeared in Git history.
2. Plan an approved history-cleanup and collaborator coordination process; adding ignore rules does not remove historical content.
3. Remove generated dependencies and archives from version control while preserving any required local copies.
4. Review third-party licenses, data ownership/consents, security controls, privacy obligations, deployment configuration, and jurisdiction-specific tax requirements.
5. Replace the copyright-holder placeholder in `LICENSE` and have the commercial terms reviewed by qualified counsel.

No ownership, government endorsement, compliance, or measured performance claim is made by this README.
