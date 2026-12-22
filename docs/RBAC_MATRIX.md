# 7. User Roles and Permissions (RBAC Matrix)

**Document Version:** 2.0  
**Implementation Reference:** `backend/middleware/rbac.js`, `backend/middleware/auth.js`, `frontend/src/contexts/AuthContext.js`  
**Related:** [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md) | [WORKFLOW.md](./WORKFLOW.md)

---

## 7.1 Supported Actors & Scope Hierarchy

| Role Code | Display Name | Scope Level | Legacy Alias Mapping |
|---|---|---|---|
| `super_admin` | Super Administrator | `national` (Unrestricted) | `is_super_admin === true` |
| `federal_admin` | Federal Administrator | `national` (Monitoring & Escalations) | — |
| `regional_admin` | Regional Tax Administrator | `regional` (`user.region_id`) | — |
| `tax_officer` | Tax Officer | `office` (`region_id` + optional `tax_office_id`) | `town_admin`, `staff` |
| `tax_inspector` | Tax Inspector / Reviewer | `office` (`region_id` + optional `tax_office_id`) | — |
| `finance_officer` | Finance Officer / Cashier | `office` (`region_id` + optional `tax_office_id`) | — |
| `approval_officer` | Approval Officer | `office` (`region_id` + optional `tax_office_id`) | — |
| `taxpayer` | Taxpayer (Individual / Business) | `own` (`user_id` ownership only) | Unrecognized role fallback |

---

## 7.2 Exact Permission Matrix (`ROLE_PERMISSIONS` in `backend/middleware/rbac.js`)

| Permission Code | `super_admin` | `federal_admin` | `regional_admin` | `tax_officer` | `tax_inspector` | `finance_officer` | `approval_officer` | `taxpayer` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `dashboard:view` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `applications:create` | No | No | No | No | No | No | No | Yes |
| `applications:view_own` | No | No | No | No | No | No | No | Yes |
| `applications:resubmit` | No | No | No | No | No | No | No | Yes |
| `applications:view_scoped` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No |
| `applications:assign` | Yes | Yes | Yes | No | No | No | No | No |
| `applications:initial_review` | Yes | No | Yes | Yes | Yes | No | No | No |
| `applications:assess` | Yes | No | Yes | Yes | Yes | No | No | No |
| `applications:inspect` | Yes | Yes | Yes | No | Yes | No | No | No |
| `payments:submit_evidence` | No | No | No | No | No | No | No | Yes |
| `payments:verify` | Yes | No | Yes | No | No | Yes | No | No |
| `applications:approve` | Yes | Yes | Yes | No | No | **No** | Yes | No |
| `certificates:view` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `certificates:revoke` | Yes | Yes | Yes | No | No | No | Yes | No |
| `regions:view` | — | Yes | — | — | — | — | — | — |
| `regions:manage` | Yes | No | Yes (view/scoped) | No | No | No | No | No |
| `offices:manage` | Yes | Yes | Yes | No | No | No | No | No |
| `users:view` | — | Yes | — | — | — | — | — | — |
| `users:manage` | Yes | No | Yes (region staff) | No | No | No | No | No |
| `roles:view` | — | Yes | — | — | — | — | — | — |
| `roles:manage` | Yes | No | No | No | No | No | No | No |
| `reports:view` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No |
| `audit_logs:view` | Yes | Yes | Yes | No | No | No | No | No |
| `settings:manage` | Yes | No | No | No | No | No | No | No |

*Note: On `POST /api/v2/regions`, `v2Admin.js` additionally verifies `effectiveRole === 'super_admin'`, so `regional_admin` cannot create new Ethiopian regions despite holding `regions:manage`.*

---

## 7.3 Backend Enforcement Rules

1. **Fresh Database/Store Lookup on Every Request**: `backend/middleware/auth.js` decodes the JWT, reloads the user record by `user_id`, verifies `is_active !== false`, and recomputes `effective_role` and `permissions` dynamically—meaning role changes or account deactivations take immediate effect even before JWT expiration.
2. **Jurisdictional Isolation (`canAccessApplication` & `canAccessRegion`)**:
   - `super_admin` and `federal_admin` can access all regions and applications.
   - `regional_admin` is constrained to `Number(app.region_id) === Number(user.region_id)`.
   - Office roles (`tax_officer`, `tax_inspector`, `finance_officer`, `approval_officer`) are constrained to matching `region_id` and (when `user.tax_office_id` is set) matching `tax_office_id`.
   - `taxpayer` is constrained strictly to `Number(app.user_id) === Number(user.user_id)`.
3. **Separation of Duties**:
   - `finance_officer` holds `payments:verify` but NOT `applications:approve`.
   - `tax_officer` / `tax_inspector` hold `applications:initial_review` / `applications:assess` / `applications:inspect` but NOT `payments:verify` or `applications:approve`.
   - `approval_officer` holds `applications:approve` and `certificates:revoke` but cannot submit or verify payments.
4. **Privilege Escalation Prevention**:
   - `POST /api/auth/register` and `/register-with-id` ignore any `role` field in the request body and force `role = 'taxpayer'`, `is_super_admin = false`.
   - `PUT /api/v2/users/:id/role` blocks self-modification (`400`) and blocks `regional_admin` from assigning `super_admin`, `federal_admin`, or `regional_admin` roles (`403`).
