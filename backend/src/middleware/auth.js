const crypto = require('node:crypto');

const SECRET = process.env.MARTEN_JWT_SECRET || 'marten-kpg-wonorejo-nabire-2026-secret-key';

function hashPin(pin) {
  const salt = 'kpg-marten-salt-2026';
  return crypto.scryptSync(String(pin), salt, 32).toString('hex');
}

function verifyPin(pin, hash) {
  const derived = hashPin(pin);
  return crypto.timingSafeEqual(Buffer.from(derived, 'hex'), Buffer.from(hash, 'hex'));
}

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 * 7 })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

const { hasCapability, isSuperAdminRole } = require('../config/rbac');

function attachUser(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    token = req.query.token.trim();
  }
  if (token) {
    const user = verifyToken(token);
    if (user) req.user = user;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk terlebih dahulu.' });
  }
  next();
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk terlebih dahulu.' });
    }
    // Super Admin always has full 100% access across all endpoints
    if (isSuperAdminRole(req.user.role)) {
      return next();
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Akses ditolak untuk peran "${req.user.title || req.user.role}". Tindakan ini memerlukan wewenang: ${allowedRoles.join(', ')}.`,
      });
    }
    next();
  };
}

function requireCapability(capability) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk terlebih dahulu.' });
    }
    if (!hasCapability(req.user.role, capability)) {
      return res.status(403).json({
        error: `Akses ditolak untuk peran "${req.user.title || req.user.role}". Fitur ini di luar hak akses role Anda (${capability}).`,
      });
    }
    next();
  };
}

function requireAnyCapability(...capabilities) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Sesi login tidak valid. Silakan masuk terlebih dahulu.' });
    }
    if (!capabilities.some((cap) => hasCapability(req.user.role, cap))) {
      return res.status(403).json({
        error: `Akses ditolak untuk peran "${req.user.title || req.user.role}". Anda tidak memiliki izin untuk mengakses fitur ini.`,
      });
    }
    next();
  };
}

function recordAudit(db, req, { action, entity, entity_id = '', details = '' }) {
  try {
    const user = req?.user || {};
    const ip =
      req?.headers?.['cf-connecting-ip'] ||
      req?.headers?.['x-forwarded-for'] ||
      req?.socket?.remoteAddress ||
      '';
    db.prepare(`
      INSERT INTO audit_logs (username, full_name, role, action, entity, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      user.username || 'system',
      user.full_name || 'Sistem',
      user.role || 'system',
      String(action),
      String(entity),
      String(entity_id ?? ''),
      String(details ?? ''),
      String(ip).slice(0, 64)
    );
  } catch {
    // Non-blocking audit logging
  }
}

module.exports = {
  hashPin,
  verifyPin,
  signToken,
  verifyToken,
  attachUser,
  requireAuth,
  requireRoles,
  requireCapability,
  requireAnyCapability,
  recordAudit,
};
