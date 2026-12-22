# Ethiopian Tax Clearance Certificate System

A full-stack application for taxpayer registration, tax-payment workflows, Tax Clearance Certificate (TCC) applications, certificate verification, and multi-level administration.

> This repository describes a software product; it is not an official service of a government authority unless separately authorized. Tax calculations, predictions, and verification outputs must be validated by the relevant authority before operational use.

## Status and scope

The project is under active development and has not been independently certified for production, regulatory compliance, or sale. It includes a React application, Express API, PostgreSQL integration, a JSON fallback store, role-based access controls, TCC workflows, reporting, and certificate verification. Feature availability and authorization must be verified against a running deployment.

See [PRD.md](./PRD.md) for product scope, [REQUIREMENTS.md](./REQUIREMENTS.md) for technical prerequisites and release gates, and [LICENSE](./LICENSE) for the proprietary license notice.

## Technology

- Frontend: React, React Router, React Bootstrap
- Backend: Node.js, Express, PostgreSQL
- Supporting services: JWT, PDFKit, QRCode, Multer

The backend can use PostgreSQL or its local JSON fallback. The fallback is intended for development and testing, not as a production database. Runtime uploads, environment files, and fallback data are excluded from version control.

## Requirements

- Node.js 20 or newer and npm 10 or newer
- PostgreSQL 14 or newer for relational database mode
- Git

Install dependencies from the repository root:

```powershell
npm install
```

Create `backend/.env` from the documented configuration in [backend/README.md](./backend/README.md). Never commit real credentials. Use the root `.env.example` only as a variable-name template.

Start the services:

```powershell
npm run dev
```

The backend defaults to port `3000` and serves the frontend build in production. For local frontend development, run the API on a separate port and use a second terminal:

```powershell
cd backend
$env:PORT = "5000"
npm run dev
```

```powershell
cd frontend
$env:REACT_APP_API_URL = "http://localhost:5000/api"
npm start
```

The React development server defaults to port `3000`; set `REACT_APP_API_URL` to the API URL as shown.

## Validation

```powershell
npm test --workspace=frontend -- --watchAll=false
npm run build --workspace=frontend
npm test --workspace=backend
```

The frontend test/build commands do not prove that database, authorization, payment, or certificate workflows are production-ready. Review the backend test output and perform deployment-specific integration checks.

## Project documentation

- [Product requirements](./PRD.md)
- [Technical requirements and release gates](./REQUIREMENTS.md)
- [Backend setup](./backend/README.md)
- [Frontend setup](./frontend/README.md)
- [Architecture](./docs/SYSTEM_ARCHITECTURE.md)
- [API documentation](./docs/API_DOCUMENTATION.md)
- [Roles and permissions](./docs/RBAC_MATRIX.md)
- [Security guidance](./docs/SECURITY_DOCUMENTATION.md)
- [Deployment guide](./docs/PRODUCTION_DEPLOYMENT.md)
- [Testing plan](./docs/TESTING_PLAN.md)
- [Known issues and limitations](./docs/KNOWN_ISSUES_AND_LIMITATIONS.md)

## Commercial and security handoff

Before distributing or selling this software, review third-party licenses, data ownership and consent, privacy obligations, security controls, deployment configuration, and jurisdiction-specific tax requirements. Replace the copyright-holder placeholder in [LICENSE](./LICENSE) and have commercial terms reviewed by qualified counsel. No ownership, government endorsement, compliance, or measured performance claim is made by this README.
