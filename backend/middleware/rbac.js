const path = require('path');
const fs = require('fs');
const multer = require('multer');

const ROLE_PERMISSIONS = {
  super_admin: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:assign',
    'applications:initial_review',
    'applications:assess',
    'applications:inspect',
    'payments:verify',
    'applications:approve',
    'certificates:view',
    'certificates:revoke',
    'regions:manage',
    'offices:manage',
    'users:manage',
    'roles:manage',
    'reports:view',
    'audit_logs:view',
    'settings:manage'
  ],
  federal_admin: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:assign',
    'applications:inspect',
    'applications:approve',
    'certificates:view',
    'certificates:revoke',
    'regions:view',
    'offices:manage',
    'users:view',
    'roles:view',
    'reports:view',
    'audit_logs:view'
  ],
  regional_admin: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:assign',
    'applications:initial_review',
    'applications:assess',
    'applications:inspect',
    'payments:verify',
    'applications:approve',
    'certificates:view',
    'certificates:revoke',
    'regions:manage',
    'offices:manage',
    'users:manage',
    'reports:view',
    'audit_logs:view'
  ],
  tax_officer: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:initial_review',
    'applications:assess',
    'certificates:view',
    'reports:view'
  ],
  tax_inspector: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:initial_review',
    'applications:assess',
    'applications:inspect',
    'certificates:view',
    'reports:view'
  ],
  finance_officer: [
    'dashboard:view',
    'applications:view_scoped',
    'payments:verify',
    'certificates:view',
    'reports:view'
  ],
  approval_officer: [
    'dashboard:view',
    'applications:view_scoped',
    'applications:approve',
    'certificates:view',
    'certificates:revoke',
    'reports:view'
  ],
  taxpayer: [
    'dashboard:view',
    'applications:create',
    'applications:view_own',
    'applications:resubmit',
    'payments:submit_evidence',
    'certificates:view'
  ]
};

const LEGACY_ROLE_MAP = {
  town_admin: 'tax_officer',
  staff: 'tax_officer'
};

function getEffectiveRole(user) {
  if (!user) return null;
  if (user.is_super_admin) return 'super_admin';
  const raw = String(user.role || 'taxpayer').toLowerCase();
  if (ROLE_PERMISSIONS[raw]) return raw;
  return LEGACY_ROLE_MAP[raw] || 'taxpayer';
}

function getPermissionsForUser(user) {
  const effectiveRole = getEffectiveRole(user);
  if (!effectiveRole) return [];
  return ROLE_PERMISSIONS[effectiveRole] || [];
}

function hasPermission(user, permission) {
  return getPermissionsForUser(user).includes(permission);
}

function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const userPerms = getPermissionsForUser(req.user);
    const allowed = permissions.some((p) => userPerms.includes(p));
    if (!allowed) {
      return res.status(403).json({
        error: `Access denied. Required permission: ${permissions.join(' or ')}`
      });
    }
    next();
  };
}

function canAccessRegion(user, regionId) {
  const role = getEffectiveRole(user);
  if (role === 'super_admin' || role === 'federal_admin') return true;
  if (!regionId) return true;
  return Number(user.region_id) === Number(regionId);
}

function canAccessApplication(user, app) {
  if (!user || !app) return false;
  const role = getEffectiveRole(user);
  if (role === 'super_admin' || role === 'federal_admin') return true;
  if (role === 'taxpayer') return Number(app.user_id) === Number(user.user_id || user.id);
  if (role === 'regional_admin') return Number(app.region_id) === Number(user.region_id);
  // Office-level roles: check region match, and office match if user has tax_office_id
  if (app.region_id && user.region_id && Number(app.region_id) !== Number(user.region_id)) {
    return false;
  }
  if (user.tax_office_id && app.tax_office_id && Number(app.tax_office_id) !== Number(user.tax_office_id)) {
    return false;
  }
  return true;
}

// Simple in-memory rate limiter
function createRateLimiter({ windowMs = 60000, max = 60 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl || ''}`;
    const now = Date.now();
    const record = hits.get(key);
    if (!record || now - record.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      return next();
    }
    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({ error: 'Too many requests. Please wait and try again.' });
    }
    next();
  };
}

// Safe file upload configuration with path confinement and MIME/extension checks
function createSafeUpload(subDir = 'documents', maxBytes = 5 * 1024 * 1024) {
  const baseUploads = path.resolve(process.cwd(), 'uploads');
  const targetDir = path.resolve(baseUploads, subDir);
  if (!targetDir.startsWith(baseUploads + path.sep)) {
    throw new Error('Invalid upload directory path');
  }
  fs.mkdirSync(targetDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, targetDir),
    filename: (req, file, cb) => {
      const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${subDir}-${unique}${safeExt}`);
    }
  });

  const allowedExt = /^\.(jpe?g|png|pdf)$/;
  const allowedMime = /^(image\/(jpeg|jpg|png)|application\/pdf)$/;

  return multer({
    storage,
    limits: { fileSize: maxBytes },
    fileFilter: (req, file, cb) => {
      const extOk = allowedExt.test(path.extname(file.originalname || '').toLowerCase());
      const mimeOk = allowedMime.test(String(file.mimetype || '').toLowerCase());
      if (extOk && mimeOk) return cb(null, true);
      cb(new Error('Only JPEG, PNG, and PDF files up to 5MB are allowed'));
    }
  });
}

module.exports = {
  ROLE_PERMISSIONS,
  getEffectiveRole,
  getPermissionsForUser,
  hasPermission,
  requirePermission,
  canAccessRegion,
  canAccessApplication,
  createRateLimiter,
  createSafeUpload
};
