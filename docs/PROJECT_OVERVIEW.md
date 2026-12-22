# 1. Project Overview — Ethiopian Tax Clearance Management System (eTax Ethiopia)

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Target Audience:** Business Owners, Engineering Teams, Database Administrators, Security Auditors, QA Engineers

---

## 1.1 Executive Summary

The **Ethiopian Tax Clearance Management System (`etax-ethiopia`)** is a full-stack web platform engineered to digitize the lifecycle of **Tax Clearance Certificates (TCC)** for the Ethiopian Ministry of Revenue and regional tax authorities across Ethiopia's **14 administrative regions and chartered cities**.

The platform provides an end-to-end digital workflow covering taxpayer onboarding, TCC application submission, multi-tier administrative review, tax compliance assessment, payment evidence verification, final clearance approval, QR-embedded PDF certificate generation, public non-PII certificate authenticity verification, and certificate renewal/revocation.

---

## 1.2 Handover Documentation Index

| # | Document | File | Purpose |
|---|---|---|---|
| 1 | Project Overview | [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Executive summary, scope, technology inventory, repository layout |
| 2 | Product Requirements Document (PRD) | [PRD.md](./PRD.md) | Business goals, personas, functional & non-functional capabilities |
| 3 | Software Requirements Specification (SRS) | [SRS.md](./SRS.md) | Detailed testable system requirements, data rules, external interfaces |
| 4 | System Architecture Document | [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Runtime topology, backend/frontend layers, data persistence & dual-mode routing |
| 5 | Database Design and ERD | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | All 31 schema tables, columns, foreign keys, indexes, ERD, safe SQL install & export |
| 6 | API Documentation | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | Complete REST API specification across v2, auth, public, locations, and legacy routes |
| 7 | User Roles and Permissions | [RBAC_MATRIX.md](./RBAC_MATRIX.md) | 8 RBAC actors, 17 permission codes, jurisdictional isolation, legacy aliases |
| 8 | Business Workflows | [WORKFLOW.md](./WORKFLOW.md) | 9-stage TCC state machine, payment verification rules, renewal & revocation |
| 9 | UI/UX Documentation | [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md) | Design system, CSS tokens, Light/Dark mode, EN/AM i18n, SPA route map |
| 10 | Installation and Configuration Guide | [INSTALLATION_AND_CONFIGURATION.md](./INSTALLATION_AND_CONFIGURATION.md) | Prerequisites, environment variables, local setup, database initialization |
| 11 | Production Deployment Guide | [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md) | Build pipeline, single-origin serving, PostgreSQL setup, reverse proxy & hardening |
| 12 | Testing and Quality Assurance Guide | [TESTING_PLAN.md](./TESTING_PLAN.md) | Automated E2E test suite (`workflow.test.js`), build/lint checks, manual QA matrix |
| 13 | Security Documentation | [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md) | Auth/JWT, RBAC, upload confinement, rate limiting, PII masking, handover hardening |
| 14 | Maintenance and Troubleshooting Guide | [MAINTENANCE_AND_TROUBLESHOOTING.md](./MAINTENANCE_AND_TROUBLESHOOTING.md) | Logs, JSON store backups, common error recovery, operational runbooks |
| 15 | Known Issues and Limitations | [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md) | Honest inventory of partial features, dual-persistence split, legacy technical debt |
| 16 | Future Development Roadmap | [FUTURE_ROADMAP.md](./FUTURE_ROADMAP.md) | Prioritized post-handover engineering milestones |
| — | Historical Audit & Changelog | [PROJECT_AUDIT.md](./PROJECT_AUDIT.md), [CHANGELOG.md](./CHANGELOG.md) | Pre-redesign baseline audit and release log |

---

## 1.3 Implemented Technology Stack (Verified)

| Layer | Technology / Library | Version (from `package.json`) | Usage in Codebase |
|---|---|---|---|
| **Runtime** | Node.js | 22.x (workspace) | Backend Express server & build tooling |
| **Package Management** | npm Workspaces (`backend`, `frontend`) | — | Monorepo workspace orchestration |
| **Backend Framework** | Express | `^5.1.0` | REST API routing, static SPA serving, middleware |
| **Database Driver** | `pg` (node-postgres) | `^8.16.3` | PostgreSQL connection pool (`backend/config/database.js`) |
| **Fallback Persistence** | File-backed JSON Store | Custom (`backend/services/store.js`) | Zero-dependency persistence (`backend/data/etax-store.json`) |
| **Authentication** | `jsonwebtoken` + `bcryptjs` | `^9.0.2` / `^3.0.3` | 7-day JWT Bearer tokens + bcrypt cost-10 password hashing |
| **Input Validation** | `express-validator` | `^7.2.1` | Auth login payload validation (`backend/routes/auth.js`) |
| **File Uploads** | `multer` | `^2.0.2` | Confined disk uploads (`uploads/*`) with MIME/extension filtering |
| **PDF & QR Generation** | `pdfkit`, `qrcode`, `fontkit` | `^0.17.2`, `^1.5.4`, `^2.0.4` | Official A4 TCC PDF certificates with embedded QR codes |
| **Email Library** | `nodemailer` | `^7.0.9` | Installed dependency; SMTP delivery is **not yet wired** in routes |
| **Frontend Framework** | React (`react`, `react-dom`) | `^19.2.0` | Single-Page Application (`frontend/src`) |
| **Build Tooling** | `react-scripts` | `5.0.1` | Webpack production bundle (`frontend/build`) |
| **Routing** | `react-router-dom` | `^7.9.4` | Client-side routing + permission-guarded `<ProtectedRoute>` |
| **UI & Styling** | Bootstrap + React-Bootstrap + Custom CSS Tokens | `^5.3.8` / `^2.10.10` | Light/Dark CSS variables (`frontend/src/index.css`) + grid/modals |
| **Data Visualization** | `chart.js` + `react-chartjs-2` | `^4.5.1` / `^5.3.1` | Doughnut & Bar charts on Dashboard and Reports pages |
| **Icons & HTTP Client** | `react-icons` + `axios` | `^5.5.0` / `^1.12.2` | Feather (`fi`) iconography and Bearer-authenticated API client |

---

## 1.4 Feature Implementation Status Overview

| Capability Area | Status | Notes |
|---|---|---|
| **9-Stage TCC Workflow (`/api/v2/applications/*`)** | **Implemented** | Uses persistent JSON store (`backend/services/store.js`); PostgreSQL SQL queries not yet wired to v2 routes |
| **8-Actor RBAC & Scope Isolation (`backend/middleware/rbac.js`)** | **Implemented** | Enforced on all `/api/v2/*` and workflow endpoints |
| **14 Ethiopian Regions & Tax Offices** | **Implemented** | Seeded in both `002_seed_ethiopia_data.sql` and `store.js` |
| **Bilingual EN/AM UI & Light/Dark Theme** | **Implemented** | Centralized `LanguageContext.js` & `ThemeContext.js` |
| **PDF Certificate Download & QR Verification** | **Implemented** | `certificatePdfService.js` + non-PII `/api/public/verify-certificate/:certificateNumber` (Amharic PDF subtitle uses Latin transliteration; see [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)) |
| **Role-Scoped Dashboards, Reports & CSV Export** | **Implemented** | Real-time metrics computed from repository state |
| **Immutable Audit Logs & In-App Notifications** | **Implemented** | Bilingual notifications + audit trail on auth, workflow, users, settings, certificates |
| **Tax Calculator, Predictions, Payment History, Deadlines** | **Partially Implemented** | Works via `/api/tax/*` & `/api/tax-prediction/*`; legacy SQL fallback only covers select tables |
| **Legacy Admin / Town / Staff / Stamp / Messaging Routes** | **Legacy / Partially Implemented** | Mounted in `server.js`; many require live PostgreSQL and reference tables omitted from `001_complete_schema.sql` |
| **SMTP Email Delivery & Payment Gateway Webhooks** | **Planned** | `nodemailer` installed & `paymentService.js` contains simulation logic; live external integrations not connected |

---

## 1.5 Repository Structure

```text
etax-ethiopia/
├── .env.example                 # Template environment variables
├── .gitignore                   # Git exclusions (node_modules, .env, uploads, build)
├── package.json                 # Workspace root (start, dev, build, lint)
├── README.md                    # Root project overview and quickstart
├── backend/
│   ├── server.js                # Express 5 entry point + SPA fallback + auto-build guard
│   ├── config/database.js       # PostgreSQL Pool + automatic fallback adapter
│   ├── middleware/
│   │   ├── auth.js              # JWT Bearer token verification
│   │   └── rbac.js              # 8-role RBAC matrix, scope checks, rate limiter, safe uploads
│   ├── migrations/
│   │   ├── 001_complete_schema.sql      # 31-table PostgreSQL DDL + indexes
│   │   └── 002_seed_ethiopia_data.sql   # 14 regions, roles, offices, tax brackets, settings
│   ├── routes/                  # 27 Express route modules (auth, workflow, v2Admin, tax, legacy)
│   ├── services/                # Business services (store, audit, notification, PDF, QR, tax)
│   ├── scripts/                 # Legacy SQL/password helper scripts
│   └── tests/workflow.test.js   # Automated E2E API & RBAC test suite
├── frontend/
│   ├── public/                  # index.html, manifest.json, icons
│   └── src/
│       ├── App.js               # Router, ProtectedRoute guards, legacy redirects
│       ├── index.css            # Light/Dark CSS variable design system
│       ├── contexts/            # AuthContext, LanguageContext, ThemeContext
│       ├── services/api.js      # Axios client with Bearer token interceptor
│       ├── utils/auth.js        # LocalStorage token/user helpers
│       └── components/
│           ├── layout/AppShell.js       # RBAC sidebar, topbar, search, notifications
│           ├── pages/                   # 12 primary redesigned application pages
│           ├── auth/                    # Login, RegisterWithLocation, Forgot/Reset Password
│           ├── verification/            # Public VerifyCertificate page
│           ├── tax/                     # TaxCalculator, TaxPredictionDashboard, PaymentHistory, TaxDeadlines
│           └── admin/, staff/, ...      # StampManagement & preserved legacy components
└── docs/                        # Commercial handover documentation suite
```
