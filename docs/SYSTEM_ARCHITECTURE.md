# 4. System Architecture Document — Ethiopian Tax Clearance Management System

**Document Version:** 2.0  
**Related:** [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md)

---

## 4.1 Architectural Overview

`etax-ethiopia` is structured as a **unified single-origin Node.js/Express application** (`backend/server.js`, default port `3000`) serving both:
1. **RESTful API endpoints** under `/api/*`
2. **Compiled React 19 Single-Page Application** static assets from `frontend/build/` (with SPA catch-all fallback to `index.html`)

```mermaid
flowchart TB
    Browser[Client Browser / Mobile Web<br/>React 19 SPA + Bootstrap 5 + Chart.js]
    ReverseProxy[HTTPS Reverse Proxy / Cloud Run<br/>Port 443 -> Port 3000]
    Express[Express 5 Server<br/>backend/server.js]

    subgraph Middleware
        CORS[cors]
        Static[express.static /uploads & frontend/build]
        AuthMW[JWT Auth Middleware<br/>middleware/auth.js]
        RBACMW[RBAC & Scope Middleware<br/>middleware/rbac.js]
        RateLimit[In-Memory Rate Limiter]
    end

    subgraph RouteModules[API Route Modules]
        AuthR[/api/auth & /api/users]
        V2WFR[/api/v2/applications<br/>routes/workflow.js]
        V2AdmR[/api/v2/*<br/>routes/v2Admin.js]
        PubLocR[/api/public & /api/locations]
        TaxR[/api/tax & /api/tax-prediction]
        LegacyR[Legacy Compatibility Routes<br/>admin, staff, townAdmin, tcc, etc.]
    end

    subgraph Services[Domain Services]
        CertPDF[certificatePdfService.js<br/>PDFKit + QRCode]
        AuditSvc[auditService.js]
        NotifSvc[notificationService.js]
        TaxCalc[taxCalculationService.js]
        StoreSvc[store.js<br/>In-Memory + File Persistence]
    end

    subgraph Storage[Persistence & Filesystem]
        PG[(PostgreSQL 14+<br/>via pg Pool)]
        JSONStore[(backend/data/etax-store.json)]
        Uploads[(uploads/*<br/>ids, receipts, taxpayer-docs, stamps)]
    end

    Browser --> ReverseProxy --> Express
    Express --> CORS --> Static
    Express --> RateLimit --> AuthMW --> RBACMW --> RouteModules
    V2WFR --> StoreSvc
    V2AdmR --> StoreSvc
    V2AdmR --> CertPDF
    V2WFR --> AuditSvc
    V2WFR --> NotifSvc
    AuthR --> PG
    AuthR --> StoreSvc
    PubLocR --> PG
    PubLocR --> StoreSvc
    TaxR --> PG
    LegacyR --> PG
    StoreSvc --> JSONStore
    RouteModules --> Uploads
```

---

## 4.2 Server Lifecycle & Static Asset Resilience (`backend/server.js`)

1. **Startup Directory Provisioning**: Automatically creates `uploads/`, `uploads/ids`, `uploads/receipts`, `uploads/stamps`, `uploads/staff-stamps`, `uploads/taxpayer-docs`, and `uploads/reduction-requests`.
2. **API Mounting Order**: Registers `/api/v2/applications`, `/api/v2`, `/api/users`, `/api/tax-prediction`, `/api/messages`, `/api/tax-reduction`, `/api/tax` (both `advancedPredictionRoutes` and `taxRoutes`), `/api/town-staff`, `/api/auth`, `/api/applications`, `/api/staff`, `/api/admin`, `/api/locations`, `/api/town-admin`, `/api/regional-admin`, `/api/town-tax`, `/api/taxpayer`, `/api/tcc`, `/api/public`, `/api/stamp`.
3. **Frontend Auto-Build Safeguard**: `ensureFrontendBuilt()` checks if `frontend/build/index.html` exists at startup and on non-`/api` requests. If missing (and `SKIP_AUTO_BUILD !== 'true'`), it spawns `npm run build --workspace=frontend` asynchronously and serves a temporary auto-refreshing (`3s`) HTML holding page until compilation finishes, preventing `ENOENT` crashes.
4. **Error Handling**: API 404 requests under `/api/*` return structured JSON `{ error: 'API endpoint not found' }`, and a global Express error middleware catches unhandled errors safely.

---

## 4.3 Data Access Architecture (Dual Persistence Model)

Understanding the exact data path is critical for ownership handover:

### Mode A: File-Backed Store (`backend/services/store.js`)
- Loaded lazily into `stateCache` from `backend/data/etax-store.json`; if absent, initialized via `createSeedState()`.
- Automatically persists synchronously via `fs.writeFileSync` on mutations (`saveState()`).
- **Used directly by**: `routes/workflow.js` (`/api/v2/applications/*`) and `routes/v2Admin.js` (`/api/v2/*`), as well as fallback branches in `auth.js`, `locations.js`, `public.js`, `users.js`, `verify.js`, `auditService.js`, and `notificationService.js`.

### Mode B: PostgreSQL (`backend/config/database.js`)
- Activated when `process.env.DATABASE_URL` or `process.env.DB_HOST` is set.
- Wraps `pg.Pool` so connection errors (`ECONNREFUSED`, `ENOTFOUND`, `ETIMEDOUT`) fall back to `createFallbackAdapter()`, which matches common `SELECT` patterns against `store.js`.
- **Architectural Note**: `routes/workflow.js` and `routes/v2Admin.js` currently bypass `pool` and call `store.getState()` directly even when PostgreSQL is configured. Migrating those two modules to `pool.query(...)` is Priority #1 in [FUTURE_ROADMAP.md](./FUTURE_ROADMAP.md).

---

## 4.4 Backend Services Breakdown

| Service File | Responsibility | Status |
|---|---|---|
| `services/store.js` | Seed state generator + persistent JSON repository (`backend/data/etax-store.json`) | **Active (Primary for v2)** |
| `services/auditService.js` | Writes immutable security/workflow audit events to `store` or `system_audit_log` | **Active** |
| `services/notificationService.js` | Dispatches bilingual (`en`/`am`) notifications to users or scoped office roles | **Active** |
| `services/certificatePdfService.js` | Generates official A4 TCC PDFs with QR code, verification hash, and digital seal | **Active (`/api/v2/certificates/:id/pdf`)** |
| `services/taxCalculationService.js` | Income bracket, VAT (15%), and Business Profit Tax (30%) helper methods | **Active (utility)** |
| `services/pdfService.js` | Legacy PDF generator querying `admin_stamps` / `system_settings` | **Legacy (used by `staff.js` / `townAdmin.js`)** |
| `services/pdfGenerator.js` | Legacy "AdvancedPDFGenerator" calling HTTP localhost stamp endpoints | **Legacy** |
| `services/qrCodeService.js` | Legacy QR service embedding full taxpayer PII in QR JSON | **Legacy (do not use for public)** |
| `services/paymentService.js` | Simulated Telebirr/CBE/Awash/Dashen payment processor | **Legacy / Mock Simulation** |
| `services/aiTaxVerification.js` | Legacy rule-based tax expectation verifier | **Legacy** |
| `services/taxPredictionService.js` | Legacy tax prediction helper | **Legacy** |
| `services/AdvancedPredictionService.js` | Legacy explanation/suggestion helper (`prediction_logs`) | **Legacy** |
| `services/verificationService.js` | Legacy TIN compliance checker against `taxpayer_records` | **Legacy** |

---

## 4.5 Frontend Architecture

- **Global Context Stack (`frontend/src/App.js`)**:
  `ThemeProvider` -> `LanguageProvider` -> `AuthProvider` -> `BrowserRouter` -> `AppShell` -> `Routes`.
- **HTTP Layer (`frontend/src/services/api.js`)**:
  Axios instance configured with `baseURL = process.env.REACT_APP_API_URL || '/api'` and a request interceptor attaching `Authorization: Bearer <token>` from `localStorage`.
- **Route Protection (`ProtectedRoute`)**:
  Verifies active authenticated user and optional `anyPermissions` array via `useAuth().hasAnyPermission(...)`, redirecting unauthenticated users to `/login` and unauthorized users to `/access-denied`.
- **Legacy Route Consolidation**:
  All legacy paths (`/admin/*`, `/regional/*`, `/town/*`, `/staff-dashboard`, `/apply-tcc`, `/my-tcc-applications`) redirect cleanly via `<Navigate replace />` to the unified role-aware v2 pages.
