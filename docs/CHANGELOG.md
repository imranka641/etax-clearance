# Changelog — Ethiopian Tax Clearance Management System

## [3.1.0] - 2026-11-23 (Commercial Handover Documentation)
### Added
- Full 16-document commercial handover package under `/docs`:
  - [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)
  - [PRD.md](./PRD.md)
  - [SRS.md](./SRS.md)
  - [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md)
  - [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)
  - [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
  - [RBAC_MATRIX.md](./RBAC_MATRIX.md)
  - [WORKFLOW.md](./WORKFLOW.md)
  - [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md)
  - [INSTALLATION_AND_CONFIGURATION.md](./INSTALLATION_AND_CONFIGURATION.md)
  - [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md)
  - [TESTING_PLAN.md](./TESTING_PLAN.md)
  - [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md)
  - [MAINTENANCE_AND_TROUBLESHOOTING.md](./MAINTENANCE_AND_TROUBLESHOOTING.md)
  - [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)
  - [FUTURE_ROADMAP.md](./FUTURE_ROADMAP.md)
- Root [README.md](../README.md) upgraded with complete architecture, setup, database, environment, UI route directory, and documentation links.

### Changed
- Audited and corrected documentation inaccuracies against live source code (e.g., documented exact 31-table schema in `001_complete_schema.sql`, dual-persistence split between `store.js` and PostgreSQL `pool`, custom in-memory `createRateLimiter`, and exact implemented vs. partial vs. planned capabilities).

---

## [3.0.0] - 2026-11-24
### Added
- Initial technical documentation suite (`docs/PROJECT_AUDIT.md`, `PRD.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `WORKFLOW.md`, `RBAC_MATRIX.md`, `API_DOCUMENTATION.md`, `TESTING_PLAN.md`).
- Unified PostgreSQL schema migration (`backend/migrations/001_complete_schema.sql`) and seed data (`002_seed_ethiopia_data.sql`) covering all 14 Ethiopian administrative regions, zones/woredas, tax offices, RBAC tables, 9-stage workflow, assessments, payment verification, certificates, notifications, and audit logs.
- Persistent stateful store fallback (`backend/services/store.js`) enabling complete end-to-end execution even when an external PostgreSQL server is not attached.
- Centralized RBAC permission & regional scope enforcement (`backend/middleware/rbac.js`) supporting 8 actors (`super_admin`, `federal_admin`, `regional_admin`, `tax_officer`, `tax_inspector`, `finance_officer`, `approval_officer`, `taxpayer`).
- Complete 9-stage TCC workflow API (`/api/v2/applications/*`), bilingual PDF certificate generation (`en`/`am`), public non-PII QR/number certificate verification, and analytics/reporting CSV export.
- Redesigned government-grade UI (`AppShell` responsive sidebar, topbar, breadcrumbs, global search, notification center, Light/Dark theme, full English & Amharic localization, Chart.js dashboards, and complete operational pages replacing all `PlaceholderPage`s).
- Automated end-to-end workflow and RBAC test suite (`backend/tests/workflow.test.js`).

### Fixed
- Replaced mocked `VerifyCertificate.js` with live backend verification and removed PII exposure from `/api/public/verify-certificate/:certificateNumber`.
- Fixed broken/duplicate routes (`/apply-tcc`, `/town/tcc-reviews`, `/town/receipt-review`, `/about`, `/contact`, and `PlaceholderPage` admin routes).
- Removed broken external Google Translate DOM script dependency in favor of native centralized `en`/`am` localization.
