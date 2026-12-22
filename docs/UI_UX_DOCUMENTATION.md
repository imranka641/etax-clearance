# 9. UI/UX Documentation — Ethiopian Tax Clearance Management System

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | [PRD.md](./PRD.md) | [RBAC_MATRIX.md](./RBAC_MATRIX.md) | [WORKFLOW.md](./WORKFLOW.md)

---

## 9.1 Design System & Visual Tokens

The frontend styling system is defined centrally in `frontend/src/index.css` using CSS custom properties paired with Bootstrap `5.3.8` (`react-bootstrap ^2.10.10`). No external CSS framework configuration or separate Tailwind build step is used.

### 9.1.1 Color Palette (Light & Dark Modes)

Dark mode is activated by adding the `.dark` class onto `document.documentElement` (`<html>`), managed by `ThemeContext` (`frontend/src/contexts/ThemeContext.js`) and persisted in `localStorage` under the key `etax_theme`.

| Token | Light Mode (`:root`) | Dark Mode (`html.dark`) | Purpose |
|---|---|---|---|
| `--bg-canvas` | `#f8fafc` | `#0b1120` | Page background canvas |
| `--bg-surface` | `#ffffff` | `#111827` | Cards, topbar, dropdowns, modals |
| `--bg-subtle` | `#f1f5f9` | `#1e293b` | Table header tint, row hover, secondary surface |
| `--bg-sidebar` | `#0f2744` | `#081224` | Fixed navigation rail (deep navy) |
| `--text-primary` | `#0f172a` | `#f1f5f9` | Primary body text and headings |
| `--text-secondary` | `#475569` | `#cbd5e1` | Secondary labels and descriptions |
| `--text-muted` | `#64748b` | `#94a3b8` | Metadata, helper text, subtle captions |
| `--border-color` | `#e2e8f0` | `#1f2937` | Card, table, and divider hairlines |
| `--border-strong` | `#cbd5e1` | `#334155` | Input fields and outlined buttons |
| `--brand-primary` | `#0f2744` | `#1e40af` | Primary action buttons & authority header |
| `--brand-secondary` | `#1d4ed8` | `#3b82f6` | Focus rings, secondary accents, chart primary |
| `--brand-accent` | `#059669` | `#10b981` | Emerald green primary CTA & clearance accents |
| `--status-success` | `#059669` | `#34d399` | Approved, verified, active status text |
| `--status-warning` | `#d97706` | `#fbbf24` | Pending, correction required, returned status |
| `--status-danger` | `#dc2626` | `#f87171` | Rejected, revoked, error status |
| `--status-info` | `#1d4ed8` | `#60a5fa` | Submitted, in-review, informational status |

### 9.1.2 Typography & Layout Tokens

Google Fonts are loaded in `frontend/public/index.html`:
- **Body Font:** `DM Sans` + `Noto Sans Ethiopic` (Amharic Ge'ez glyph coverage)
- **Display / Headings (`h1`–`h6`, `.etax-display`):** `Plus Jakarta Sans` + `Noto Sans Ethiopic` (`letter-spacing: -0.015em`)
- **Monospace / Numeric (`.font-mono`, `.tabular-nums`):** `JetBrains Mono` (`font-variant-numeric: tabular-nums` for TINs, application numbers, TCC numbers, and ETB totals)

| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | `6px` | Buttons, nav links, form inputs |
| `--radius-md` | `10px` | Surface cards (`.etax-card`), KPI cards, dropdown menus |
| `--radius-lg` | `14px` | Large feature containers |
| `--shadow-sm` | `0 1px 2px rgba(15, 23, 42, 0.05)` (Light) | Subtle single-elevation card shadow |
| `--shadow-md` | `0 4px 12px rgba(15, 23, 42, 0.08)` (Light) | Elevated popovers (search results, notifications, user menu) |

### 9.1.3 Reusable CSS Utility Classes (`index.css`)

- **Shell & Containers:** `.etax-shell`, `.etax-sidebar` (`260px` width, sticky `100vh`), `.etax-topbar` (`64px` height, sticky), `.etax-content` (`max-width: 1440px`, `24px` padding), `.etax-card`, `.etax-kpi-card`
- **Buttons & Controls:** `.etax-btn-primary`, `.etax-btn-accent`, `.etax-btn-outline`, `.etax-input`, `.etax-select`, `.etax-textarea`
- **Tables & Statuses:** `.etax-table`, `.etax-status` + `.etax-status-{success,warning,danger,info,muted}` (rendered via `frontend/src/components/common/StatusText.js` as unboxed semantic text indicators—avoiding cluttered pill badges)
- **Dark Mode Bootstrap Overrides:** `html.dark` overrides `.card`, `.modal-content`, `.dropdown-menu`, `.form-control`, `.form-select`, `.table`, and `.text-muted`.
- **Motion Accessibility:** `@media (prefers-reduced-motion: reduce)` disables all transitions and animations.

---

## 9.2 Global Navigation Architecture (`AppShell.js`)

`frontend/src/components/layout/AppShell.js` adapts automatically based on authentication state:

### 9.2.1 Unauthenticated Header
When `user === null` (e.g., `/`, `/login`, `/register`, `/verify-certificate`):
- Renders a full-width `.etax-topbar` containing:
  - Brand mark + localized title (`Ethiopian Tax Clearance System` / `የኢትዮጵያ የታክስ ክሊራንስ ስርዓት`)
  - Public **Verify Certificate** link (`/verify-certificate`)
  - Bilingual switcher button (`English` <-> `አማርኛ`)
  - Theme toggle button (`FiSun` / `FiMoon`)
  - **Sign In** CTA (`/login`)

### 9.2.2 Authenticated Application Shell
When authenticated (`user !== null`):
- **Sticky Left Sidebar (`.etax-sidebar`, `260px`)**: Strictly permission-filtered (`hasPermission(...)` / `hasAnyPermission(...)`) into 5 sections:
  1. **Overview:** `Dashboard` (`/dashboard`), `Notifications` (`/notifications` with live unread badge)
  2. **Clearance Workflow:** `Applications` (`/applications`), `New Application` (`/tcc/apply` if `applications:create`), `Certificates` (`/certificates` if `certificates:view`), `Verify Certificate` (`/verify-certificate`)
  3. **Tax Utilities:** `Tax Calculator` (`/tax/calculator`), `Tax Predictions` (`/tax/predict`), plus `Payment History` (`/tax/history`) and `Tax Deadlines` (`/tax/deadlines`) shown when `effectiveRole === 'taxpayer'`
  4. **Administration:** `Regions & Offices` (`/regions-offices`), `Users & Roles` (`/users-roles`), `Reports & Analytics` (`/reports`)
  5. **Governance & Audit:** `Audit Logs` (`/audit-logs`), `System Settings` (`/settings`)
  - Sidebar Footer displays `user.full_name` and localized `effectiveRole`.
- **Sticky Topbar (`.etax-topbar`, `64px`)**:
  - Mobile drawer toggle button (`< 991.98px`)
  - Dynamic Breadcrumb (`ROUTE_BREADCRUMBS` map)
  - Global Search bar (`GET /api/v2/search?q=...`, debounced 220ms, linking directly to matching `/applications/:id` and `/verify-certificate/:tcc_number`)
  - Language switcher (`አማ` / `EN`)
  - Light/Dark theme toggle
  - Notification popover (loads latest 6 via `GET /api/v2/notifications`, supports click-to-mark-read)
  - User profile dropdown (`/profile` and `Sign Out`)

### 9.2.3 Mobile Responsive Breakpoints
- Below `991.98px` (`max-width: 991.98px`): Sidebar slides off-canvas (`transform: translateX(-100%)`) and opens with `.etax-sidebar-backdrop.open` overlay; `.etax-topbar` reduces horizontal padding to `14px` and `.etax-content` to `16px`.
- Global search bar hides on `< md` viewports (`d-none d-md-block`).

---

## 9.3 Bilingual Localization (English & Amharic)

Implemented in `frontend/src/contexts/LanguageContext.js` (**no** external third-party translation widgets):
- **Persistence:** Stored in `localStorage` under key `language` (`'en'` or `'am'`).
- **Translation Coverage:** `en` and `am` translation dictionaries cover navigation items, section headers, all 8 role titles, common actions, auth/registration fields, dashboard KPIs, all 11 workflow/payment statuses (`SUBMITTED`, `UNDER_REVIEW`, `CORRECTION_REQUIRED`, `RESUBMITTED`, `ACCEPTED_FOR_ASSESSMENT`, `ASSESSED`, `PENDING_PAYMENT`, `PAYMENT_SUBMITTED`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `RETURNED_FOR_REVIEW`, `ACTIVE`, `EXPIRED`, `REVOKED`, `REPLACED`), workflow actions, and certificate verification copy.
- **API Fallback:** Backend regions, offices, and notifications also carry `*_am` fields (`name_am`, `title_am`, `message_am`) which UI components render conditionally when `language === 'am'`.

---

## 9.4 Complete SPA Route Inventory (`frontend/src/App.js`)

### 9.4.1 Public Routes

| Path | Component | Purpose |
|---|---|---|
| `/` | `HomePage` | Ethiopian Ministry of Revenue portal landing page, workflow summary, quick Verify & Sign-In CTAs |
| `/login` | `Login` | Email/password sign-in + collapsible role demo quick-fill panel |
| `/register` | `RegisterWithLocation` | Taxpayer registration with 14-region/office selector and optional National ID file upload |
| `/forgot-password` | `ForgotPasswordPage` | Password reset request (displays preview reset link in non-SMTP mode) |
| `/reset-password` | `ResetPasswordPage` | Token-based password update (`?token=...`) |
| `/access-denied` | `AccessDeniedPage` | Friendly 403 boundary page when `<ProtectedRoute>` rejects permissions |
| `/verify-certificate` | `VerifyCertificate` | Public certificate lookup by TCC number |
| `/verify-certificate/:certificateNumber` | `VerifyCertificate` | Deep-link target embedded inside PDF QR codes |

### 9.4.2 Authenticated Core & Governance Routes

| Path | Component | Required Permission(s) | Purpose |
|---|---|---|---|
| `/dashboard` | `DashboardPage` | Any authenticated user | Role-scoped KPIs, Chart.js Doughnut (status breakdown) & Bar (monthly trends), Action Required queue, recent activity, regional table |
| `/applications` | `ApplicationsListPage` | Any authenticated user | Filterable/searchable application queue scoped by role/jurisdiction |
| `/applications/:id` | `ApplicationDetailPage` | Any authenticated user (server checks `canAccessApplication`) | Full 9-stage workspace: assign, initial review, resubmit, assessment, payment upload, finance verify, approve/reject/return, history timeline |
| `/tcc/apply` | `NewApplicationPage` | `applications:create` | New TCC submission & certificate renewal (`?renew=:certId`) with multi-file upload |
| `/certificates` | `CertificatesPage` | `certificates:view` | Issued TCC directory, EN/AM PDF downloads, renewal trigger, revocation modal |
| `/notifications` | `NotificationsPage` | Any authenticated user | Bilingual notification center with mark-read and mark-all-read |
| `/profile` | `UserProfile` | Any authenticated user | View & update personal/business profile details |
| `/regions-offices` | `RegionsOfficesPage` | `regions:manage` OR `offices:manage` OR `regions:view` | Manage 14 Ethiopian regions and tax offices/branches |
| `/users-roles` | `UsersRolesPage` | `users:manage` OR `users:view` | Staff/taxpayer directory, create user, role assignment, region/office scoping, activate/deactivate |
| `/reports` | `ReportsAnalyticsPage` | `reports:view` | Region & date-range filters, summary KPIs, Chart.js Officer Workload bar chart, CSV export (`ethiopia-tcc-report.csv`) |
| `/audit-logs` | `AuditLogsPage` | `audit_logs:view` | Searchable/filterable immutable audit log viewer |
| `/settings` | `SystemSettingsPage` | `settings:manage` | Configure TCC validity days, service fee ETB, max upload MB, renewal window, auto-assign, bilingual notices |

### 9.4.3 Preserved Tax Utility Routes & Legacy Redirects

| Path | Component / Target | Notes |
|---|---|---|
| `/tax/calculator` | `TaxCalculator` | Ethiopian income/tax bracket calculator (`ProtectedRoute`) |
| `/tax/predict` | `TaxPredictionDashboard` | Statistical tax prediction view (`ProtectedRoute`) |
| `/tax/history` | `PaymentHistory` | Taxpayer payment history (`ProtectedRoute`) |
| `/tax/deadlines` | `TaxDeadlines` | Tax filing/payment deadline calendar (`ProtectedRoute`) |
| `/stamp-management` | `StampManagement` | Legacy digital stamp management (`settings:manage` or `regions:manage`; **note:** relies on legacy `/api/stamp` routes requiring PostgreSQL `admin_stamps`) |
| `/apply-tcc`, `/my-tcc-applications`, `/admin/*`, `/regional/*`, `/town/*`, `/staff-dashboard`, `/staff/receipt-review`, `/tcc/application/:id`, `/tcc/certificate/:id` | `<Navigate replace />` | Redirected seamlessly to unified `/dashboard`, `/applications`, `/certificates`, `/regions-offices`, `/users-roles`, `/reports`, `/settings` |
| `*` | `NotFoundPage` | Clean 404 screen with return button |

### 9.4.4 Unused Legacy Frontend Components
Pre-redesign components remain in `frontend/src/components/admin/*`, `frontend/src/components/staff/*`, `frontend/src/components/taxpayer/*`, `frontend/src/components/common/Header.js`, and `frontend/src/components/PlaceholderPage.js`. They are **not imported** by `App.js` (except `StampManagement.js` and `UserProfile.js`) and are preserved for reference only.

---

## 9.5 Known UI/UX Issues Verified in Code

1. **`NewApplicationPage.js` Tax Office Dropdown Bug:** Line 55 reads `res.data.tax_offices || []` from `GET /api/locations/tax-offices/:regionId`, whereas `backend/routes/locations.js` returns `{ success: true, offices: [...] }`. As a result, the Tax Office selector falls back to displaying only `"Regional Headquarters Office"` even when branch offices exist for the selected region. See [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md).
2. **`StampManagement.js` Legacy Dependencies:** Linked at `/stamp-management`, not surfaced in the `AppShell` sidebar, and calls legacy `/api/stamp/*` endpoints that require PostgreSQL tables absent from `001_complete_schema.sql`.
