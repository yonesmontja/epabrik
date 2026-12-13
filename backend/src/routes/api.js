const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { getDb } = require('../db/database');
const {
  hashPin,
  verifyPin,
  signToken,
  requireAuth,
  requireRoles,
  requireCapability,
  requireAnyCapability,
  recordAudit,
} = require('../middleware/auth');
const {
  ROLE_POLICIES,
  VALID_ROLES,
  getRolePolicy,
  isSuperAdminRole,
  hasCapability,
  buildHumanPermissionsList,
  filterDashboardForRole,
  filterCustomDatasetsForRole,
  filterInventoryForRole,
  filterFormulasForRole,
} = require('../config/rbac');
const {
  solveAllFormulas,
  calculateMixingBatch,
  evaluateProductionBatch,
  round,
} = require('../services/formulaEngine');
const {
  getConfigMap,
  getMaterialsMap,
  computeProductionStats,
  computeInventory,
  computeSalesSummary,
  computeMachineAndPowerSummary,
  computeDashboard,
  generateWhatsAppReport,
  syncFinishedGoodsLot,
  getFefoLots,
} = require('../services/analyticsService');
const { registerW1Routes } = require('./w1Routes');
const {
  DISSERTATION_DIR,
  SYNC_INTERVAL_HOURS,
  buildDissertationContext,
  syncTechnicalAndDissertationDocs,
  getSyncMetaFromDb,
} = require('../services/docSyncService');
const {
  refreshDriveFolder,
  refreshRootDriveFolder,
  syncFromGoogleSheets,
  syncSalesFromGoogleSheets,
  sync4W1HFromGoogleSheets,
  syncAllGoogleSheets,
  pushToGoogleSheets,
  importProductionCsv,
  getConnectorStatus,
} = require('../services/googleConnector');
const {
  getLiveStesContext,
  generateStesMarkdown,
} = require('../services/stesService');
const {
  WA_MEDIA_DIR,
  guessMediaMeta,
  extractArchiveFromZipBuffer,
  parseWhatsAppWithAi,
  commitParsedCandidates,
  SAMPLE_THEO_WA_CHAT,
} = require('../services/waAiParser');
const { analyzeGoogleDriveFolder } = require('../services/gdriveAiAnalyzer');
const {
  getBusinessFrameworkSummary,
  calculateLandedCost,
  calculatePigWeightAndFeeding,
} = require('../services/businessFrameworkService');
const {
  getAutomationsDashboard,
  runAutomationJob,
  runAllAutomations,
  ensureAutomationJobsSeeded,
} = require('../services/automationEngine');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function csvEscape(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function createApiRouter() {
  const router = express.Router();

  // Health Check
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'MARTEN KPG Feed Mill Management API',
      company: 'PT Kampung Papua Global (KPG)',
      location: 'Wonorejo, Nabire',
      timestamp: new Date().toISOString(),
    });
  });

  // Auth: List KPG users for role picker (no pin_hash exposed)
  router.get('/auth/users', (_req, res) => {
    const db = getDb();
    const users = db
      .prepare('SELECT id, username, full_name, role, title, authority_level, phone, certified_operator FROM users WHERE active = 1 ORDER BY id ASC')
      .all();
    res.json({ users });
  });

  // Auth: Login with username + PIN
  router.post('/auth/login', (req, res) => {
    const { username, pin } = req.body || {};
    if (!username || !pin) {
      return res.status(400).json({ error: 'Username dan PIN wajib diisi.' });
    }
    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(String(username).trim());
    if (!user || !verifyPin(pin, user.pin_hash)) {
      return res.status(401).json({ error: 'Username atau PIN salah.' });
    }
    const safeUser = {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      title: user.title,
      authority_level: user.authority_level,
      phone: user.phone,
      certified_operator: Boolean(user.certified_operator),
    };
    const token = signToken(safeUser);
    const rbacPolicy = getRolePolicy(safeUser.role);
    recordAudit(db, { ...req, user: safeUser }, {
      action: 'LOGIN',
      entity: 'users',
      entity_id: safeUser.username,
      details: `${safeUser.full_name} (${safeUser.title}) masuk ke sistem.`,
    });
    res.json({
      token,
      user: safeUser,
      rbac: rbacPolicy,
      is_super_admin: isSuperAdminRole(safeUser.role),
      is_admin: hasCapability(safeUser.role, 'view_all_audit'),
    });
  });

  router.get('/auth/me', (req, res) => {
    if (!req.user) {
      return res.json({
        user: null,
        profile: null,
        is_super_admin: false,
        is_admin: false,
        rbac: null,
        permissions: [],
      });
    }
    const db = getDb();
    const dbUser = db
      .prepare('SELECT id, username, full_name, role, title, authority_level, phone, certified_operator, created_at FROM users WHERE id = ?')
      .get(req.user.id);
    const hrProfile = db
      .prepare('SELECT department, employment_stage, career_target, mentor_name, autonomy_stage, functions_json, join_date FROM hr_profiles WHERE LOWER(username) = LOWER(?) LIMIT 1')
      .get(req.user.username);

    const mergedUser = dbUser
      ? { ...dbUser, certified_operator: Boolean(dbUser.certified_operator) }
      : req.user;

    const policy = getRolePolicy(mergedUser.role);
    const isSuperAdmin = isSuperAdminRole(mergedUser.role);
    const canViewAllAudit = hasCapability(mergedUser.role, 'view_all_audit');
    const myActivityCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM audit_logs WHERE username = ? OR full_name = ?')
      .get(mergedUser.username, mergedUser.full_name).cnt;

    let hrFunctions = [];
    if (hrProfile?.functions_json) {
      try {
        hrFunctions = JSON.parse(hrProfile.functions_json);
      } catch {
        hrFunctions = [];
      }
    }

    res.json({
      user: mergedUser,
      is_super_admin: isSuperAdmin,
      is_admin: canViewAllAudit,
      can_manage_users: hasCapability(mergedUser.role, 'manage_users'),
      rbac: policy,
      permissions: buildHumanPermissionsList(mergedUser.role),
      my_activity_count: myActivityCount,
      profile: {
        ...mergedUser,
        department: hrProfile?.department || (canViewAllAudit ? 'Manajemen & Tata Kelola' : 'Operasional Pabrik'),
        employment_stage: hrProfile?.employment_stage || 'Aktif',
        career_target: hrProfile?.career_target || '-',
        mentor_name: hrProfile?.mentor_name || '-',
        autonomy_stage: hrProfile?.autonomy_stage || '-',
        join_date: hrProfile?.join_date || (mergedUser.created_at ? String(mergedUser.created_at).slice(0, 10) : '-'),
        functions: Array.isArray(hrFunctions) ? hrFunctions : [],
      },
    });
  });

  // RBAC Matrix reference (for authenticated users to inspect own policy, or admin to inspect all roles)
  router.get('/rbac/matrix', requireAuth, (req, res) => {
    if (isSuperAdminRole(req.user.role)) {
      return res.json({
        current_role: req.user.role,
        roles: Object.values(ROLE_POLICIES),
        valid_roles: VALID_ROLES,
      });
    }
    return res.json({
      current_role: req.user.role,
      roles: [getRolePolicy(req.user.role)],
      valid_roles: [req.user.role],
    });
  });

  // SUPER ADMIN ONLY: User & Role Management CRUD
  router.get('/admin/users', requireRoles('admin'), (_req, res) => {
    const db = getDb();
    const users = db
      .prepare('SELECT id, username, full_name, role, title, authority_level, phone, certified_operator, active, created_at FROM users ORDER BY id ASC')
      .all()
      .map((u) => ({
        ...u,
        certified_operator: Boolean(u.certified_operator),
        active: Boolean(u.active),
        role_label: getRolePolicy(u.role).label,
      }));
    res.json({
      users,
      roles: Object.values(ROLE_POLICIES).map((r) => ({
        role: r.role,
        label: r.label,
        tier: r.tier,
        description: r.description,
      })),
    });
  });

  router.post('/admin/users', requireRoles('admin'), (req, res) => {
    const b = req.body || {};
    const username = String(b.username || '').trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const fullName = String(b.full_name || '').trim();
    const role = String(b.role || 'operator').trim().toLowerCase();
    const pin = String(b.pin || '1234').trim();

    if (!username || !fullName) {
      return res.status(400).json({ error: 'Username dan nama lengkap wajib diisi.' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: `Role tidak valid. Pilihan: ${VALID_ROLES.join(', ')}` });
    }
    if (!/^\d{4,8}$/.test(pin)) {
      return res.status(400).json({ error: 'PIN harus 4 hingga 8 digit angka.' });
    }

    const db = getDb();
    const dup = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
    if (dup) {
      return res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
    }

    const roleMeta = getRolePolicy(role);
    const title = String(b.title || roleMeta.label).trim();
    const authority = String(b.authority_level || roleMeta.description).trim();
    const phone = String(b.phone || '').trim();
    const certified = b.certified_operator ? 1 : 0;

    const info = db
      .prepare(`
        INSERT INTO users (username, full_name, role, title, authority_level, pin_hash, phone, certified_operator, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
      `)
      .run(username, fullName, role, title, authority, hashPin(pin), phone, certified);

    const created = db
      .prepare('SELECT id, username, full_name, role, title, authority_level, phone, certified_operator, active, created_at FROM users WHERE id = ?')
      .get(info.lastInsertRowid);

    recordAudit(db, req, {
      action: 'CREATE_USER',
      entity: 'users',
      entity_id: username,
      details: `Super Admin menambahkan user ${fullName} (@${username}) dengan role ${role}.`,
    });

    res.status(201).json({
      user: {
        ...created,
        certified_operator: Boolean(created.certified_operator),
        active: Boolean(created.active),
        role_label: roleMeta.label,
      },
    });
  });

  router.patch('/admin/users/:id', requireRoles('admin'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }

    const b = req.body || {};
    const nextRole = b.role !== undefined ? String(b.role).trim().toLowerCase() : existing.role;
    if (!VALID_ROLES.includes(nextRole)) {
      return res.status(400).json({ error: `Role tidak valid. Pilihan: ${VALID_ROLES.join(', ')}` });
    }
    if (existing.username === 'admin' && (nextRole !== 'admin' || b.active === false || b.active === 0)) {
      return res.status(400).json({ error: 'Akun Super Admin utama tidak boleh diturunkan rolenya atau dinonaktifkan.' });
    }

    let nextPinHash = existing.pin_hash;
    let pinReset = false;
    if (b.reset_pin !== undefined && String(b.reset_pin).trim() !== '') {
      const cleanPin = String(b.reset_pin).trim();
      if (!/^\d{4,8}$/.test(cleanPin)) {
        return res.status(400).json({ error: 'PIN reset harus terdiri dari 4 hingga 8 digit angka.' });
      }
      nextPinHash = hashPin(cleanPin);
      pinReset = true;
    }

    const nextFullName = b.full_name !== undefined ? String(b.full_name).trim() : existing.full_name;
    const nextTitle = b.title !== undefined ? String(b.title).trim() : existing.title;
    const nextAuthority = b.authority_level !== undefined ? String(b.authority_level).trim() : existing.authority_level;
    const nextPhone = b.phone !== undefined ? String(b.phone).trim() : existing.phone;
    const nextCertified = b.certified_operator !== undefined ? (b.certified_operator ? 1 : 0) : existing.certified_operator;
    const nextActive = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;

    db.prepare(`
      UPDATE users
      SET full_name = ?, role = ?, title = ?, authority_level = ?, phone = ?, certified_operator = ?, active = ?, pin_hash = ?
      WHERE id = ?
    `).run(nextFullName, nextRole, nextTitle, nextAuthority, nextPhone, nextCertified, nextActive, nextPinHash, id);

    const updated = db
      .prepare('SELECT id, username, full_name, role, title, authority_level, phone, certified_operator, active, created_at FROM users WHERE id = ?')
      .get(id);

    recordAudit(db, req, {
      action: 'UPDATE_USER',
      entity: 'users',
      entity_id: updated.username,
      details: `Super Admin memperbarui user ${updated.full_name} (role: ${updated.role}, aktif: ${Boolean(updated.active)}${pinReset ? ', PIN direset' : ''}).`,
    });

    res.json({
      user: {
        ...updated,
        certified_operator: Boolean(updated.certified_operator),
        active: Boolean(updated.active),
        role_label: getRolePolicy(updated.role).label,
      },
    });
  });

  router.delete('/admin/users/:id', requireRoles('admin'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }
    if (existing.username === 'admin' || existing.id === req.user.id) {
      return res.status(400).json({ error: 'Akun Super Admin atau akun yang sedang login tidak dapat dihapus.' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    recordAudit(db, req, {
      action: 'DELETE_USER',
      entity: 'users',
      entity_id: existing.username,
      details: `Super Admin menghapus akun ${existing.full_name} (@${existing.username}).`,
    });
    res.json({ deleted: true, id });
  });

  // Auth: Record Logout event in audit_logs
  router.post('/auth/logout', requireAuth, (req, res) => {
    const db = getDb();
    recordAudit(db, req, {
      action: 'LOGOUT',
      entity: 'users',
      entity_id: req.user.username,
      details: `${req.user.full_name} (${req.user.title}) keluar dari sistem.`,
    });
    res.json({ ok: true });
  });

  // Auth: Change PIN (Authenticated user changes own PIN)
  router.post('/auth/change-pin', requireAuth, (req, res) => {
    const { current_pin, new_pin } = req.body || {};
    if (!current_pin || !new_pin) {
      return res.status(400).json({ error: 'PIN lama dan PIN baru wajib diisi.' });
    }
    const cleanNew = String(new_pin).trim();
    if (!/^\d{4,8}$/.test(cleanNew)) {
      return res.status(400).json({ error: 'PIN baru harus terdiri dari 4 hingga 8 digit angka.' });
    }
    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user || !verifyPin(current_pin, user.pin_hash)) {
      return res.status(401).json({ error: 'PIN lama tidak sesuai.' });
    }
    db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hashPin(cleanNew), user.id);
    recordAudit(db, req, {
      action: 'CHANGE_PIN',
      entity: 'users',
      entity_id: user.username,
      details: `${user.full_name} memperbarui PIN akses akun.`,
    });
    res.json({ updated: true, message: 'PIN berhasil diperbarui.' });
  });

  // Audit Trail (Roles with view_all_audit see all users; others see only own activity)
  router.get('/audit-logs', requireAuth, (req, res) => {
    const db = getDb();
    const canViewAll = hasCapability(req.user.role, 'view_all_audit');
    const limit = Math.min(300, Math.max(10, Number(req.query.limit || 120)));
    const actorFilter = String(req.query.actor || '').trim();
    const searchQ = String(req.query.q || '').trim().toLowerCase();

    const whereClauses = [];
    const params = [];

    if (!canViewAll) {
      whereClauses.push('(username = ? OR full_name = ?)');
      params.push(req.user.username, req.user.full_name);
    } else if (actorFilter && actorFilter !== 'ALL') {
      whereClauses.push('username = ?');
      params.push(actorFilter);
    }

    if (searchQ) {
      whereClauses.push('(LOWER(action) LIKE ? OR LOWER(entity) LIKE ? OR LOWER(details) LIKE ? OR LOWER(full_name) LIKE ?)');
      const like = `%${searchQ}%`;
      params.push(like, like, like, like);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const logs = db
      .prepare(`SELECT * FROM audit_logs ${whereSql} ORDER BY id DESC LIMIT ?`)
      .all(...params, limit);

    const actors = canViewAll
      ? db
          .prepare(`
            SELECT DISTINCT username, full_name, role
            FROM audit_logs
            WHERE username IS NOT NULL AND username != ''
            ORDER BY full_name ASC
          `)
          .all()
      : [{ username: req.user.username, full_name: req.user.full_name, role: req.user.role }];

    res.json({
      logs,
      is_admin: canViewAll,
      is_super_admin: isSuperAdminRole(req.user.role),
      scope: canViewAll ? 'all_users' : 'own_only',
      actors,
      total: logs.length,
    });
  });

  // Executive / Role-Scoped Dashboard
  router.get('/dashboard', requireAuth, (req, res) => {
    const db = getDb();
    const raw = computeDashboard(db);
    res.json(filterDashboardForRole(raw, req.user.role));
  });

  // System Config (read allowed for authenticated users; patch restricted to edit_config roles)
  router.get('/config', requireAuth, (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM system_config ORDER BY category ASC, key ASC').all();
    res.json({ config: getConfigMap(db), items: rows });
  });

  router.patch('/config', requireCapability('edit_config'), (req, res) => {
    const db = getDb();
    const updates = req.body || {};
    const stmt = db.prepare('UPDATE system_config SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?');
    let updated = 0;
    for (const [k, v] of Object.entries(updates)) {
      const info = stmt.run(String(v), k);
      updated += info.changes;
    }
    recordAudit(db, req, {
      action: 'UPDATE_CONFIG',
      entity: 'system_config',
      entity_id: Object.keys(updates).join(','),
      details: `Memperbarui ${updated} parameter konfigurasi sistem.`,
    });
    res.json({ updated, config: getConfigMap(db) });
  });

  // Formulas & Raw Materials (HPP/GPM & prices masked for operational roles)
  router.get('/formulas', requireCapability('view_formulasi'), (req, res) => {
    const db = getDb();
    const config = getConfigMap(db);
    const materialsMap = getMaterialsMap(db);
    const prodStats = computeProductionStats(db);

    const overrideConfig = {
      ...config,
      active_scenario: req.query.scenario || config.active_scenario || 'B',
      fish_preset: req.query.fish_preset || config.fish_preset || 'v3',
      bekatul_ratio: req.query.bekatul_ratio !== undefined ? Number(req.query.bekatul_ratio) : Number(config.bekatul_ratio || 0.92),
      lignobond_pct: req.query.lignobond_pct !== undefined ? Number(req.query.lignobond_pct) : Number(config.lignobond_pct || 0.10),
      actual_yield_ratio: prodStats.valid_yield_pct / 100,
    };

    const result = filterFormulasForRole(solveAllFormulas(materialsMap, overrideConfig), req.user.role);
    const canSeePrices = hasCapability(req.user.role, 'view_hpp_gpm') || hasCapability(req.user.role, 'view_stock_rp');
    const materials = Object.values(materialsMap).map((m) =>
      canSeePrices ? m : { ...m, price_per_kg: null }
    );
    res.json({
      ...result,
      actual_yield_pct: prodStats.valid_yield_pct,
      materials,
    });
  });

  router.patch('/materials/:code', requireCapability('edit_material_prices'), (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').toUpperCase();
    const existing = db.prepare('SELECT * FROM raw_materials WHERE code = ?').get(code);
    if (!existing) {
      return res.status(404).json({ error: `Bahan baku ${code} tidak ditemukan.` });
    }
    const { price_per_kg, cp_pct, me_kcal, cf_pct, lys_pct, initial_stock_kg, notes } = req.body || {};
    db.prepare(`
      UPDATE raw_materials
      SET price_per_kg = ?, cp_pct = ?, me_kcal = ?, cf_pct = ?, lys_pct = ?, initial_stock_kg = ?, notes = ?
      WHERE code = ?
    `).run(
      price_per_kg !== undefined ? Number(price_per_kg) : existing.price_per_kg,
      cp_pct !== undefined ? Number(cp_pct) : existing.cp_pct,
      me_kcal !== undefined ? Number(me_kcal) : existing.me_kcal,
      cf_pct !== undefined ? Number(cf_pct) : existing.cf_pct,
      lys_pct !== undefined ? Number(lys_pct) : existing.lys_pct,
      initial_stock_kg !== undefined ? Number(initial_stock_kg) : existing.initial_stock_kg,
      notes !== undefined ? String(notes) : existing.notes,
      code
    );
    const updated = db.prepare('SELECT * FROM raw_materials WHERE code = ?').get(code);
    recordAudit(db, req, {
      action: 'UPDATE_MATERIAL',
      entity: 'raw_materials',
      entity_id: code,
      details: `Harga/nutrisi ${code} diperbarui (Rp ${updated.price_per_kg}/kg, CP ${updated.cp_pct}%).`,
    });
    res.json({ material: updated });
  });

  // Reverse Mixing Calculator + Hot-Water Wet Mixing SOP
  router.post('/formulas/mix', requireCapability('view_formulasi'), (req, res) => {
    try {
      const db = getDb();
      const config = getConfigMap(db);
      const materialsMap = getMaterialsMap(db);
      const prodStats = computeProductionStats(db);
      const body = req.body || {};

      const formulaResult = solveAllFormulas(materialsMap, {
        ...config,
        active_scenario: body.scenario || config.active_scenario || 'B',
        fish_preset: body.fish_preset || config.fish_preset || 'v3',
        bekatul_ratio: body.bekatul_ratio !== undefined ? Number(body.bekatul_ratio) : Number(config.bekatul_ratio || 0.92),
        actual_yield_ratio: prodStats.valid_yield_pct / 100,
      });

      const mix = calculateMixingBatch(formulaResult, {
        variant: body.variant || 'Grower',
        anchorCode: body.anchor_code || 'JAGUNG',
        anchorKg: Number(body.anchor_kg ?? 40),
        mode: body.mode || 'ingredient',
        mixerCapacityKg: Number(config.mixer_capacity_kg || 100),
        actualYieldRatio: prodStats.valid_yield_pct / 100,
        useHotWaterSopLignobond: Boolean(body.use_hot_water_sop_lignobond),
      });
      if (!hasCapability(req.user.role, 'view_hpp_gpm')) {
        mix.estimated_cost_rp = null;
        if (Array.isArray(mix.ingredients)) {
          mix.ingredients = mix.ingredients.map((i) => ({ ...i, cost_rp: null, price_per_kg: null }));
        }
      }
      res.json(mix);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Production Logs
  router.get('/production', requireCapability('view_production'), (req, res) => {
    const db = getDb();
    const { variant, qc_status, limit } = req.query;
    let sql = 'SELECT * FROM production_logs WHERE 1=1';
    const params = [];
    if (variant && variant !== 'ALL') {
      sql += ' AND variant = ?';
      params.push(variant);
    }
    if (qc_status && qc_status !== 'ALL') {
      sql += ' AND qc_status LIKE ?';
      params.push(`%${qc_status}%`);
    }
    sql += ' ORDER BY prod_date DESC, id DESC';
    if (limit) {
      sql += ' LIMIT ?';
      params.push(Number(limit));
    }
    const logs = db.prepare(sql).all(...params);
    const stats = computeProductionStats(db);
    res.json({ stats, logs });
  });

  router.post('/production', requireCapability('input_production'), (req, res) => {
    const db = getDb();
    const config = getConfigMap(db);
    if (config.emergency_stop === '1') {
      return res.status(423).json({
        error: 'STOP PRODUKSI K3 sedang aktif! Cabut status Emergency Stop terlebih dahulu setelah area dinyatakan aman.',
      });
    }

    const body = req.body || {};
    const prodDate = body.prod_date || new Date().toISOString().slice(0, 10);
    const expiryDate = body.expiry_date || addDays(prodDate, 90);
    const session = body.session || 'Pagi';
    const variant = body.variant || 'Grower';

    const materialsMap = getMaterialsMap(db);
    const prodStats = computeProductionStats(db);
    const formulaResult = solveAllFormulas(materialsMap, {
      ...config,
      actual_yield_ratio: prodStats.valid_yield_pct / 100,
    });

    const evalRes = evaluateProductionBatch(body, formulaResult, config);
    const countOnDate = db
      .prepare('SELECT COUNT(*) AS cnt FROM production_logs WHERE prod_date = ?')
      .get(prodDate).cnt;
    const batchCode =
      body.batch_code || `MRT-${prodDate.replace(/-/g, '')}-${String(countOnDate + 1).padStart(2, '0')}`;

    const releaseAllowed = new Set(['RELEASED', 'HOLD', 'REWORK', 'REJECTED']);
    const defaultRelease = String(evalRes.qc_status || '').includes('DITOLAK') ? 'HOLD' : 'RELEASED';
    const qcReleaseStatus =
      body.qc_release_status && releaseAllowed.has(String(body.qc_release_status).toUpperCase())
        ? String(body.qc_release_status).toUpperCase()
        : defaultRelease;
    const rawLotCodesJson = Array.isArray(body.raw_lot_codes)
      ? JSON.stringify(body.raw_lot_codes.filter(Boolean))
      : typeof body.raw_lot_codes_json === 'string'
      ? body.raw_lot_codes_json
      : '[]';

    const info = db
      .prepare(`
        INSERT INTO production_logs (
          batch_code, prod_date, expiry_date, session, variant,
          jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
          total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
          inhouse_sak25, sold_sak25, sample_sak25,
          moisture_dough_pct, moisture_dry_pct, qc_status, water_temp_c, water_liters, conditioning_min,
          formula_max_diff, formula_compliant, flag, valid_batch, operator_name, notes,
          fines_pct, pdi_pct, parent_batch_id, qc_release_status,
          retained_sample_location, retained_until_date, raw_lot_codes_json, weight_variance_pct, client_op_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        batchCode,
        prodDate,
        expiryDate,
        session,
        variant,
        Number(body.jagung_kg || 0),
        Number(body.dedak_kg || 0),
        Number(body.tepung_ikan_kg || 0),
        Number(body.mineral10_kg || 0),
        Number(body.pigmix_kg || 0),
        Number(body.lignobond_kg || 0),
        evalRes.total_input_kg,
        Number(body.output_sak25 || 0),
        Number(body.output_sak50 || 0),
        body.weighed_kg !== undefined && body.weighed_kg !== '' ? Number(body.weighed_kg) : null,
        evalRes.effective_kg,
        evalRes.yield_pct,
        Number(body.inhouse_sak25 || 0),
        Number(body.sold_sak25 || 0),
        Number(body.sample_sak25 || 0),
        body.moisture_dough_pct !== undefined && body.moisture_dough_pct !== '' ? Number(body.moisture_dough_pct) : null,
        body.moisture_dry_pct !== undefined && body.moisture_dry_pct !== '' ? Number(body.moisture_dry_pct) : null,
        evalRes.qc_status,
        body.water_temp_c !== undefined && body.water_temp_c !== '' ? Number(body.water_temp_c) : null,
        body.water_liters !== undefined && body.water_liters !== '' ? Number(body.water_liters) : null,
        body.conditioning_min !== undefined && body.conditioning_min !== '' ? Number(body.conditioning_min) : null,
        evalRes.formula_max_diff,
        evalRes.formula_compliant,
        evalRes.flag,
        evalRes.valid_batch,
        body.operator_name || req.user?.full_name || 'Gabriel',
        body.notes || '',
        body.fines_pct !== undefined && body.fines_pct !== '' ? Number(body.fines_pct) : null,
        body.pdi_pct !== undefined && body.pdi_pct !== '' ? Number(body.pdi_pct) : null,
        body.parent_batch_id ? Number(body.parent_batch_id) : null,
        qcReleaseStatus,
        String(body.retained_sample_location || '').trim(),
        body.retained_until_date || expiryDate,
        rawLotCodesJson,
        evalRes.weight_variance_pct,
        String(body.client_op_id || '').trim()
      );

    const created = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(info.lastInsertRowid);
    const finishedLot = syncFinishedGoodsLot(db, created);
    const weightVariance = {
      nominal_kg: evalRes.nominal_kg,
      weighed_kg: created.weighed_kg,
      diff_kg: evalRes.weight_variance_kg,
      diff_pct: evalRes.weight_variance_pct,
      warning: evalRes.weight_variance_warning,
    };
    recordAudit(db, req, {
      action: 'CREATE_PRODUCTION',
      entity: 'production_logs',
      entity_id: created.batch_code,
      details: `Batch ${created.batch_code} (${variant}, ${created.effective_kg} kg, Yield ${created.yield_pct}%, QC ${created.qc_status}, Rilis ${created.qc_release_status}).`,
    });
    // Non-blocking 2-way auto-push to Google Sheets if Apps Script Bridge is configured
    pushToGoogleSheets(db, { type: 'production', payload: created }).catch(() => {});
    res.status(201).json({ log: created, finished_lot: finishedLot, weight_variance: weightVariance });
  });

  router.patch('/production/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Log produksi tidak ditemukan.' });

    const body = req.body || {};
    const config = getConfigMap(db);
    const materialsMap = getMaterialsMap(db);
    const prodStats = computeProductionStats(db);
    const formulaResult = solveAllFormulas(materialsMap, {
      ...config,
      actual_yield_ratio: prodStats.valid_yield_pct / 100,
    });

    const prodDate = body.prod_date || existing.prod_date;
    const expiryDate = addDays(prodDate, 90);
    const variant = body.variant || existing.variant;
    const session = body.session || existing.session;
    const jagungKg = body.jagung_kg !== undefined && body.jagung_kg !== '' ? Number(body.jagung_kg) : existing.jagung_kg;
    const dedakKg = body.dedak_kg !== undefined && body.dedak_kg !== '' ? Number(body.dedak_kg) : existing.dedak_kg;
    const ikanKg = body.tepung_ikan_kg !== undefined && body.tepung_ikan_kg !== '' ? Number(body.tepung_ikan_kg) : existing.tepung_ikan_kg;
    const min10Kg = body.mineral10_kg !== undefined && body.mineral10_kg !== '' ? Number(body.mineral10_kg) : existing.mineral10_kg;
    const pigmixKg = body.pigmix_kg !== undefined && body.pigmix_kg !== '' ? Number(body.pigmix_kg) : existing.pigmix_kg;
    const lignoKg = body.lignobond_kg !== undefined && body.lignobond_kg !== '' ? Number(body.lignobond_kg) : existing.lignobond_kg;
    const out25 = body.output_sak25 !== undefined && body.output_sak25 !== '' ? Number(body.output_sak25) : existing.output_sak25;
    const out50 = body.output_sak50 !== undefined && body.output_sak50 !== '' ? Number(body.output_sak50) : existing.output_sak50;
    const weighedKg =
      body.weighed_kg !== undefined
        ? body.weighed_kg === '' || body.weighed_kg === null
          ? null
          : Number(body.weighed_kg)
        : existing.weighed_kg;
    const moistureDough =
      body.moisture_dough_pct !== undefined && body.moisture_dough_pct !== ''
        ? Number(body.moisture_dough_pct)
        : existing.moisture_dough_pct;
    const moistureDry =
      body.moisture_dry_pct !== undefined && body.moisture_dry_pct !== ''
        ? Number(body.moisture_dry_pct)
        : existing.moisture_dry_pct;

    const evalRes = evaluateProductionBatch(
      {
        variant,
        jagung_kg: jagungKg,
        dedak_kg: dedakKg,
        tepung_ikan_kg: ikanKg,
        mineral10_kg: min10Kg,
        pigmix_kg: pigmixKg,
        lignobond_kg: lignoKg,
        output_sak25: out25,
        output_sak50: out50,
        weighed_kg: weighedKg,
        moisture_dry_pct: moistureDry,
      },
      formulaResult,
      config
    );

    const waterLiters =
      body.water_liters !== undefined && body.water_liters !== ''
        ? Number(body.water_liters)
        : round(evalRes.total_input_kg * 0.16, 1);

    const finesPct = body.fines_pct !== undefined && body.fines_pct !== '' ? Number(body.fines_pct) : existing.fines_pct;
    const pdiPct = body.pdi_pct !== undefined && body.pdi_pct !== '' ? Number(body.pdi_pct) : existing.pdi_pct;
    const releaseAllowed = new Set(['RELEASED', 'HOLD', 'REWORK', 'REJECTED']);
    const qcReleaseStatus =
      body.qc_release_status && releaseAllowed.has(String(body.qc_release_status).toUpperCase())
        ? String(body.qc_release_status).toUpperCase()
        : existing.qc_release_status || 'RELEASED';
    const retainedLoc =
      body.retained_sample_location !== undefined
        ? String(body.retained_sample_location).trim()
        : existing.retained_sample_location || '';
    const retainedUntil = body.retained_until_date || existing.retained_until_date || expiryDate;

    db.prepare(`
      UPDATE production_logs
      SET prod_date = ?, expiry_date = ?, session = ?, variant = ?,
          jagung_kg = ?, dedak_kg = ?, tepung_ikan_kg = ?, mineral10_kg = ?, pigmix_kg = ?, lignobond_kg = ?,
          total_input_kg = ?, output_sak25 = ?, output_sak50 = ?, weighed_kg = ?, effective_kg = ?, yield_pct = ?,
          inhouse_sak25 = ?, sold_sak25 = ?, sample_sak25 = ?,
          moisture_dough_pct = ?, moisture_dry_pct = ?, qc_status = ?, water_liters = ?,
          formula_max_diff = ?, formula_compliant = ?, flag = ?, valid_batch = ?, operator_name = ?, notes = ?,
          fines_pct = ?, pdi_pct = ?, qc_release_status = ?, retained_sample_location = ?, retained_until_date = ?,
          weight_variance_pct = ?
      WHERE id = ?
    `).run(
      prodDate,
      expiryDate,
      session,
      variant,
      jagungKg,
      dedakKg,
      ikanKg,
      min10Kg,
      pigmixKg,
      lignoKg,
      evalRes.total_input_kg,
      out25,
      out50,
      weighedKg,
      evalRes.effective_kg,
      evalRes.yield_pct,
      body.inhouse_sak25 !== undefined ? Number(body.inhouse_sak25 || 0) : existing.inhouse_sak25,
      body.sold_sak25 !== undefined ? Number(body.sold_sak25 || 0) : existing.sold_sak25,
      body.sample_sak25 !== undefined ? Number(body.sample_sak25 || 0) : existing.sample_sak25,
      moistureDough,
      moistureDry,
      evalRes.qc_status,
      waterLiters,
      evalRes.formula_max_diff,
      evalRes.formula_compliant,
      evalRes.flag,
      evalRes.valid_batch,
      body.operator_name ?? existing.operator_name,
      body.notes !== undefined ? body.notes : existing.notes,
      finesPct,
      pdiPct,
      qcReleaseStatus,
      retainedLoc,
      retainedUntil,
      evalRes.weight_variance_pct,
      id
    );

    const updated = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(id);
    const finishedLot = syncFinishedGoodsLot(db, updated);
    const weightVariance = {
      nominal_kg: evalRes.nominal_kg,
      weighed_kg: updated.weighed_kg,
      diff_kg: evalRes.weight_variance_kg,
      diff_pct: evalRes.weight_variance_pct,
      warning: evalRes.weight_variance_warning,
    };
    recordAudit(db, req, {
      action: 'VERIFY_EDIT_PRODUCTION',
      entity: 'production_logs',
      entity_id: updated.batch_code,
      details: `Verifikasi/Edit oleh ${req.user?.full_name}: ${updated.batch_code} (${updated.variant}, Input ${updated.total_input_kg} kg → Hasil ${updated.effective_kg} kg, Yield ${updated.yield_pct}%).`,
    });
    res.json({ log: updated, finished_lot: finishedLot, weight_variance: weightVariance });
  });

  router.delete('/production/:id', requireRoles('pj_pabrik', 'manajer_proyek', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, batch_code FROM production_logs WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Log produksi tidak ditemukan.' });
    db.prepare('DELETE FROM production_logs WHERE id = ?').run(id);
    db.prepare('DELETE FROM finished_goods_lots WHERE batch_code = ?').run(existing.batch_code);
    recordAudit(db, req, {
      action: 'DELETE_PRODUCTION',
      entity: 'production_logs',
      entity_id: id,
      details: `Menghapus log produksi #${id} (${existing.batch_code}).`,
    });
    res.json({ deleted: true });
  });

  router.post(
    '/production/bulk-update',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const body = req.body || {};
      const ids = Array.from(
        new Set(
          (Array.isArray(body.ids) ? body.ids : [])
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n > 0)
        )
      );
      if (!ids.length) {
        return res.status(400).json({ error: 'Pilih minimal 1 baris batch produksi terlebih dahulu.' });
      }

      const qcStatus = typeof body.qc_status === 'string' ? body.qc_status.trim() : '';
      const session = typeof body.session === 'string' ? body.session.trim() : '';
      const variant = typeof body.variant === 'string' ? body.variant.trim() : '';
      const operatorName = typeof body.operator_name === 'string' ? body.operator_name.trim() : '';
      const appendNote = typeof body.append_note === 'string' ? body.append_note.trim() : '';
      const markVerified = Boolean(body.mark_verified);

      const effectiveNote =
        appendNote ||
        (markVerified
          ? `Diverifikasi massal oleh ${req.user?.full_name || 'Admin'} (${new Date().toISOString().slice(0, 10)})`
          : '');

      if (!qcStatus && !session && !variant && !operatorName && !effectiveNote) {
        return res.status(400).json({ error: 'Pilih minimal satu perubahan yang ingin disimpan pada batch terpilih.' });
      }

      const updatedCodes = [];
      db.exec('BEGIN');
      try {
        const selectStmt = db.prepare('SELECT id, batch_code, notes FROM production_logs WHERE id = ?');
        const setClauses = [];
        if (qcStatus) setClauses.push('qc_status = ?');
        if (session) setClauses.push('session = ?');
        if (variant) setClauses.push('variant = ?');
        if (operatorName) setClauses.push('operator_name = ?');
        if (effectiveNote) setClauses.push('notes = ?');
        const updateStmt = db.prepare(`UPDATE production_logs SET ${setClauses.join(', ')} WHERE id = ?`);

        for (const id of ids) {
          const row = selectStmt.get(id);
          if (!row) continue;
          const params = [];
          if (qcStatus) params.push(qcStatus);
          if (session) params.push(session);
          if (variant) params.push(variant);
          if (operatorName) params.push(operatorName);
          if (effectiveNote) {
            const existingNotes = (row.notes || '').trim();
            params.push(existingNotes ? `${existingNotes} · ${effectiveNote}` : effectiveNote);
          }
          params.push(id);
          updateStmt.run(...params);
          updatedCodes.push(row.batch_code);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      if (!updatedCodes.length) {
        return res.status(404).json({ error: 'Tidak ada baris log produksi yang cocok ditemukan.' });
      }

      const summaryParts = [];
      if (qcStatus) summaryParts.push(`QC=${qcStatus}`);
      if (session) summaryParts.push(`Sesi=${session}`);
      if (variant) summaryParts.push(`Varian=${variant}`);
      if (operatorName) summaryParts.push(`Operator=${operatorName}`);
      if (effectiveNote) summaryParts.push(`Catatan="${effectiveNote}"`);

      recordAudit(db, req, {
        action: 'BULK_UPDATE_PRODUCTION',
        entity: 'production_logs',
        entity_id: `${updatedCodes.length}_batches`,
        details: `Simpan massal ${updatedCodes.length} batch (${summaryParts.join(', ')}): ${updatedCodes.slice(0, 8).join(', ')}${updatedCodes.length > 8 ? ` (+${updatedCodes.length - 8} lainnya)` : ''}.`,
      });

      res.json({ updated_count: updatedCodes.length, updated_codes: updatedCodes });
    }
  );

  router.post(
    '/production/bulk-delete',
    requireRoles('pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const ids = Array.from(
        new Set(
          (Array.isArray(req.body?.ids) ? req.body.ids : [])
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n > 0)
        )
      );
      if (!ids.length) {
        return res.status(400).json({ error: 'Pilih minimal 1 baris batch produksi untuk dihapus.' });
      }

      const deletedCodes = [];
      db.exec('BEGIN');
      try {
        const CHUNK = 200;
        for (let i = 0; i < ids.length; i += CHUNK) {
          const slice = ids.slice(i, i + CHUNK);
          const placeholders = slice.map(() => '?').join(',');
          const rows = db
            .prepare(`SELECT id, batch_code FROM production_logs WHERE id IN (${placeholders})`)
            .all(...slice);
          for (const r of rows) deletedCodes.push(r.batch_code);
          db.prepare(`DELETE FROM production_logs WHERE id IN (${placeholders})`).run(...slice);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      if (!deletedCodes.length) {
        return res.status(404).json({ error: 'Baris log produksi yang dipilih tidak ditemukan.' });
      }

      recordAudit(db, req, {
        action: 'BULK_DELETE_PRODUCTION',
        entity: 'production_logs',
        entity_id: `${deletedCodes.length}_batches`,
        details: `Menghapus massal ${deletedCodes.length} batch produksi: ${deletedCodes.slice(0, 10).join(', ')}${deletedCodes.length > 10 ? ` (+${deletedCodes.length - 10} lainnya)` : ''}.`,
      });

      res.json({ deleted_count: deletedCodes.length, deleted_codes: deletedCodes });
    }
  );

  router.get('/production/export.csv', requireCapability('export_production_csv'), (_req, res) => {
    const db = getDb();
    const logs = db.prepare('SELECT * FROM production_logs ORDER BY prod_date ASC, id ASC').all();
    const headers = [
      'Batch Code', 'Tanggal', 'Kadaluarsa', 'Sesi', 'Varian',
      'Jagung (kg)', 'Dedak (kg)', 'Tepung Ikan (kg)', 'Min-10 (kg)', 'Pigmix (kg)', 'Lignobond (kg)',
      'Total Input (kg)', 'Hasil Sak 25kg', 'Hasil Efektif (kg)', 'Yield (%)',
      'Kadar Air Adonan (%)', 'Kadar Air Kering (%)', 'QC Status', 'Kepatuhan Formula', 'Operator', 'Catatan',
    ];
    const lines = [headers.join(',')];
    for (const r of logs) {
      lines.push(
        [
          r.batch_code, r.prod_date, r.expiry_date, r.session, r.variant,
          r.jagung_kg, r.dedak_kg, r.tepung_ikan_kg, r.mineral10_kg, r.pigmix_kg, r.lignobond_kg,
          r.total_input_kg, r.output_sak25, r.effective_kg, r.yield_pct,
          r.moisture_dough_pct, r.moisture_dry_pct, r.qc_status, r.formula_compliant ? 'OK' : 'Menyimpang',
          r.operator_name, r.notes,
        ]
          .map(csvEscape)
          .join(',')
      );
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="log_produksi_marten_kpg.csv"');
    res.send(lines.join('\n'));
  });

  // Inventory & Goods Receipts
  router.get('/inventory', requireCapability('view_inventory'), (req, res) => {
    const db = getDb();
    const variant = req.query.variant || 'Starter';
    const inv = filterInventoryForRole(computeInventory(db, variant), req.user.role);
    const canSeeRp = hasCapability(req.user.role, 'view_stock_rp');
    const receipts = db
      .prepare('SELECT * FROM stock_receipts ORDER BY receipt_date DESC, id DESC LIMIT 50')
      .all()
      .map((r) => (canSeeRp ? r : { ...r, price_per_kg: null }));
    res.json({ ...inv, receipts, can_see_rp: canSeeRp });
  });

  router.post('/inventory/receipts', requireCapability('input_stock_receipt'), (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const materialCode = String(body.material_code || '').toUpperCase();
    const weightKg = Number(body.weight_kg || 0);
    if (!materialCode || weightKg <= 0) {
      return res.status(400).json({ error: 'Kode bahan dan berat (kg) > 0 wajib diisi.' });
    }
    const mat = db.prepare('SELECT * FROM raw_materials WHERE code = ?').get(materialCode);
    if (!mat) {
      return res.status(404).json({ error: `Bahan baku ${materialCode} tidak ditemukan.` });
    }
    const receiptDate = body.receipt_date || new Date().toISOString().slice(0, 10);
    const sacks50 = body.sacks_50kg !== undefined && body.sacks_50kg !== '' ? Number(body.sacks_50kg) : round(weightKg / 50, 2);
    const pricePerKg = body.price_per_kg !== undefined && body.price_per_kg !== '' ? Number(body.price_per_kg) : mat.price_per_kg;
    const gateAllowed = new Set(['LULUS', 'KARANTINA', 'TOLAK_RETUR']);
    const qcGateStatus =
      body.qc_gate_status && gateAllowed.has(String(body.qc_gate_status).toUpperCase())
        ? String(body.qc_gate_status).toUpperCase()
        : 'LULUS';
    const docNo = body.doc_number || `RCV-${receiptDate.replace(/-/g, '')}`;
    const lotCode = String(body.lot_code || `LOT-${materialCode.slice(0, 4)}-${receiptDate.replace(/-/g, '')}`).trim();
    const visualOk = body.visual_ok === false || body.visual_ok === 0 ? 0 : 1;
    const odorOk = body.odor_ok === false || body.odor_ok === 0 ? 0 : 1;
    const moisturePct = body.moisture_pct !== undefined && body.moisture_pct !== '' ? Number(body.moisture_pct) : null;
    const coaNumber = String(body.coa_number || '').trim();
    const aflatoxinTest = String(body.aflatoxin_rapid_test || 'Negatif').trim();
    const photoAssetId = body.photo_asset_id ? Number(body.photo_asset_id) : null;
    const inspectedBy = String(body.inspected_by || req.user?.full_name || 'Gabriel').trim();

    const info = db
      .prepare(`
        INSERT INTO stock_receipts (
          receipt_date, material_code, sacks_50kg, weight_kg, price_per_kg, supplier, doc_number, notes, created_by,
          lot_code, visual_ok, odor_ok, moisture_pct, coa_number, aflatoxin_rapid_test, photo_asset_id,
          qc_gate_status, inspected_by, client_op_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        receiptDate,
        materialCode,
        sacks50,
        weightKg,
        pricePerKg,
        body.supplier || '',
        docNo,
        body.notes || '',
        body.created_by || req.user?.full_name || 'Gabriel',
        lotCode,
        visualOk,
        odorOk,
        moisturePct,
        coaNumber,
        aflatoxinTest,
        photoAssetId,
        qcGateStatus,
        inspectedBy,
        String(body.client_op_id || '').trim()
      );

    let ncrDraft = null;
    if (qcGateStatus === 'TOLAK_RETUR' && body.auto_create_ncr) {
      const ncrNo = `NCR-D1-${receiptDate.replace(/-/g, '')}-${String(info.lastInsertRowid).padStart(3, '0')}`;
      const ncrInfo = db
        .prepare(`
          INSERT INTO qms_ncr_capa (
            ncr_number, report_date, source_type, batch_code, machine_code, severity,
            description, root_cause, disposition, capa_action, pic_name, due_date, status, created_by
          ) VALUES (?, ?, 'Penerimaan Bahan (Gate D1)', ?, '', 'Tinggi', ?, ?, 'Retur Pemasok', ?, 'Theo', ?, 'Terbuka', ?)
        `)
        .run(
          ncrNo,
          receiptDate,
          lotCode,
          `Penolakan Gate D1 bahan ${materialCode} (${weightKg} kg) dari ${body.supplier || 'Pemasok'}: Visual=${visualOk ? 'OK' : 'Gagal'}, Bau=${odorOk ? 'OK' : 'Apek'}, KA=${moisturePct ?? '—'}%, Aflatoksin=${aflatoxinTest}.`,
          body.notes || 'Bahan baku tidak memenuhi spesifikasi masuk Gate D1 (SOP-MTU-01).',
          `Retur lot ${lotCode} ke pemasok & evaluasi vendor di 04_Supply_Chain.`,
          addDays(receiptDate, 7),
          inspectedBy
        );
      db.prepare('UPDATE stock_receipts SET ncr_id = ? WHERE id = ?').run(ncrInfo.lastInsertRowid, info.lastInsertRowid);
      ncrDraft = db.prepare('SELECT * FROM qms_ncr_capa WHERE id = ?').get(ncrInfo.lastInsertRowid);
    }

    const created = db.prepare('SELECT * FROM stock_receipts WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_RECEIPT',
      entity: 'stock_receipts',
      entity_id: created.doc_number,
      details: `Penerimaan ${materialCode} +${weightKg} kg (${body.supplier || 'Pemasok lokal'}) · Lot ${created.lot_code} · Gate D1: ${created.qc_gate_status}.`,
    });
    if (qcGateStatus === 'LULUS') {
      pushToGoogleSheets(db, { type: 'receipt', payload: created }).catch(() => {});
    }
    res.status(201).json({ receipt: created, ncr_draft: ncrDraft, inventory: computeInventory(db) });
  });

  router.patch('/inventory/receipts/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor', 'keuangan'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM stock_receipts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Catatan penerimaan stok tidak ditemukan.' });
    const b = req.body || {};
    const materialCode = b.material_code ? String(b.material_code).toUpperCase() : existing.material_code;
    const weightKg = b.weight_kg !== undefined && b.weight_kg !== '' ? Number(b.weight_kg) : existing.weight_kg;
    if (weightKg <= 0) return res.status(400).json({ error: 'Berat (kg) harus > 0.' });
    const sacks50 = b.sacks_50kg !== undefined && b.sacks_50kg !== '' ? Number(b.sacks_50kg) : round(weightKg / 50, 2);
    const pricePerKg = b.price_per_kg !== undefined && b.price_per_kg !== '' ? Number(b.price_per_kg) : existing.price_per_kg;
    const gateAllowed = new Set(['LULUS', 'KARANTINA', 'TOLAK_RETUR']);
    const qcGateStatus =
      b.qc_gate_status && gateAllowed.has(String(b.qc_gate_status).toUpperCase())
        ? String(b.qc_gate_status).toUpperCase()
        : existing.qc_gate_status || 'LULUS';
    db.prepare(`
      UPDATE stock_receipts
      SET receipt_date = ?, material_code = ?, sacks_50kg = ?, weight_kg = ?, price_per_kg = ?,
          supplier = ?, doc_number = ?, notes = ?, lot_code = ?, visual_ok = ?, odor_ok = ?,
          moisture_pct = ?, coa_number = ?, aflatoxin_rapid_test = ?, qc_gate_status = ?, inspected_by = ?
      WHERE id = ?
    `).run(
      b.receipt_date || existing.receipt_date,
      materialCode,
      sacks50,
      weightKg,
      pricePerKg,
      b.supplier ?? existing.supplier,
      b.doc_number ?? existing.doc_number,
      b.notes ?? existing.notes,
      b.lot_code !== undefined ? String(b.lot_code).trim() : existing.lot_code || '',
      b.visual_ok !== undefined ? (b.visual_ok ? 1 : 0) : existing.visual_ok ?? 1,
      b.odor_ok !== undefined ? (b.odor_ok ? 1 : 0) : existing.odor_ok ?? 1,
      b.moisture_pct !== undefined && b.moisture_pct !== '' ? Number(b.moisture_pct) : existing.moisture_pct,
      b.coa_number !== undefined ? String(b.coa_number).trim() : existing.coa_number || '',
      b.aflatoxin_rapid_test !== undefined ? String(b.aflatoxin_rapid_test).trim() : existing.aflatoxin_rapid_test || 'Negatif',
      qcGateStatus,
      b.inspected_by ?? existing.inspected_by ?? req.user?.full_name ?? '',
      id
    );
    const updated = db.prepare('SELECT * FROM stock_receipts WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'EDIT_RECEIPT',
      entity: 'stock_receipts',
      entity_id: updated.doc_number || id,
      details: `Edit penerimaan stok oleh ${req.user?.full_name}: ${updated.material_code} ${updated.weight_kg} kg (Gate D1: ${updated.qc_gate_status}).`,
    });
    res.json({ receipt: updated, inventory: computeInventory(db) });
  });

  router.delete('/inventory/receipts/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM stock_receipts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Catatan penerimaan stok tidak ditemukan.' });
    db.prepare('DELETE FROM stock_receipts WHERE id = ?').run(id);
    recordAudit(db, req, {
      action: 'DELETE_RECEIPT',
      entity: 'stock_receipts',
      entity_id: existing.doc_number || id,
      details: `Menghapus penerimaan stok #${id} (${existing.material_code} ${existing.weight_kg} kg).`,
    });
    res.json({ deleted: true, inventory: computeInventory(db) });
  });

  router.post('/inventory/simulate', requireCapability('view_inventory'), (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const targetSacks = Number(body.target_sacks || 400);
    const sackWeightKg = Number(body.sack_weight_kg || 50);
    const variant = body.variant || 'Grower';
    const totalFeedKg = targetSacks * sackWeightKg;

    const inv = computeInventory(db, variant);
    const config = getConfigMap(db);
    const materialsMap = getMaterialsMap(db);
    const formulas = solveAllFormulas(materialsMap, config);
    const v = formulas.variants[variant] || formulas.variants.Grower;
    const bekatulRatio = Number(config.bekatul_ratio || 0.92);
    const canSeeRp = hasCapability(req.user.role, 'view_stock_rp');

    const requirements = inv.items.map((item) => {
      let pct = v.composition[item.code] || 0;
      if (item.code === 'BEKATUL') {
        pct = v.composition.DEDAK_CUSTOM * bekatulRatio;
      }
      const neededKg = round((totalFeedKg * pct) / 100, 1);
      const deficitKg = round(Math.max(0, neededKg - item.current_kg), 1);
      const estimatedCostRp = Math.round(deficitKg * item.price_per_kg);
      return {
        code: item.code,
        name: item.name,
        current_kg: item.current_kg,
        needed_kg: neededKg,
        deficit_kg: deficitKg,
        deficit_sak50: round(deficitKg / 50, 1),
        estimated_cost_rp: canSeeRp ? estimatedCostRp : null,
        sufficient: deficitKg === 0,
      };
    });

    const totalProcurementCostRp = canSeeRp
      ? requirements.reduce((s, r) => s + (r.estimated_cost_rp || 0), 0)
      : null;
    res.json({
      variant: v.name,
      target_sacks: targetSacks,
      sack_weight_kg: sackWeightKg,
      total_feed_kg: totalFeedKg,
      requirements,
      total_procurement_cost_rp: totalProcurementCostRp,
    });
  });

  // Sales, Customers & Cash Ledger
  router.get('/sales', requireCapability('view_sales'), (req, res) => {
    const db = getDb();
    const summary = computeSalesSummary(db);
    const canSeeExpenses = hasCapability(req.user.role, 'view_cash_expenses');
    const customers = db.prepare('SELECT * FROM customers WHERE active = 1 ORDER BY tier ASC, name ASC').all();
    const availableLots = getFefoLots(db, { status: 'RELEASED', onlyAvailable: true });
    if (!canSeeExpenses) {
      const orderOnlyLedger = (summary.ledger || []).filter(
        (tx) => Number(tx.credit || 0) <= 0 && !['Ongkir', 'Operasional'].includes(tx.tx_type)
      );
      return res.json({
        ...summary,
        total_expense_rp: null,
        cash_balance_rp: null,
        ledger: orderOnlyLedger,
        expenses_restricted: true,
        customers,
        available_lots: availableLots,
      });
    }
    res.json({ ...summary, expenses_restricted: false, customers, available_lots: availableLots });
  });

  router.post('/sales', requireAnyCapability('input_sales_order', 'input_sales_expense'), (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const customerName = String(body.customer_name || '').trim();
    if (!customerName) {
      return res.status(400).json({ error: 'Nama pelanggan / keterangan transaksi wajib diisi.' });
    }
    const txType = body.tx_type || 'Order';
    const isExpenseTx = txType === 'Ongkir' || txType === 'Operasional' || Number(body.credit || 0) > 0;
    if (isExpenseTx && !hasCapability(req.user.role, 'input_sales_expense')) {
      return res.status(403).json({
        error: `Peran "${req.user.title || req.user.role}" hanya diizinkan mencatat Order Penjualan & Sampel Marketing (bukan biaya kas keluar).`,
      });
    }
    if (!isExpenseTx && !hasCapability(req.user.role, 'input_sales_order')) {
      return res.status(403).json({
        error: `Peran "${req.user.title || req.user.role}" tidak diizinkan mencatat order penjualan.`,
      });
    }
    const txDate = body.tx_date || new Date().toISOString().slice(0, 10);
    const sak25 = Number(body.sak_25kg || 0);
    const sak50 = Number(body.sak_50kg || 0);
    const price25 = Number(body.price_25kg ?? 270000);
    const price50 = Number(body.price_50kg ?? 530000);
    const variant = body.variant || 'Grower';

    // WO-08 & WO-12: Validate batch_code (block HOLD/REWORK/REJECTED) & resolve AUTO_FEFO
    let batchCode = String(body.batch_code || '').trim();
    let lotExpiryDate = '';
    const isFeedSale = (txType === 'Order' || txType === 'Order Distributor' || txType === 'Marketing' || txType === 'Sampel') && (sak25 > 0 || sak50 > 0);
    if (isFeedSale && batchCode === 'AUTO_FEFO') {
      const fefoLots = getFefoLots(db, { status: 'RELEASED', onlyAvailable: true, variant });
      const fallbackLots = fefoLots.length ? fefoLots : getFefoLots(db, { status: 'RELEASED', onlyAvailable: true });
      if (fallbackLots.length > 0) {
        batchCode = fallbackLots[0].batch_code;
        lotExpiryDate = fallbackLots[0].expiry_date || '';
      } else {
        batchCode = '';
      }
    }
    if (batchCode) {
      const batchRow = db
        .prepare('SELECT * FROM production_logs WHERE batch_code = ? ORDER BY id DESC LIMIT 1')
        .get(batchCode);
      if (batchRow) {
        const relStatus = String(batchRow.qc_release_status || 'RELEASED').toUpperCase();
        if (relStatus !== 'RELEASED') {
          return res.status(409).json({
            error: `Batch ${batchCode} terkunci berstatus ${relStatus} dan tidak boleh dijual/dirilis sebelum lolos QC.`,
          });
        }
        lotExpiryDate = batchRow.expiry_date || '';
      }
    }

    let totalAmount = Number(body.total_amount || 0);
    let debit = 0;
    let credit = 0;

    if (txType === 'Order' || txType === 'Order Distributor') {
      totalAmount = totalAmount > 0 ? totalAmount : sak25 * price25 + sak50 * price50;
      debit = totalAmount;
    } else if (txType === 'Ongkir' || txType === 'Operasional') {
      credit = totalAmount > 0 ? totalAmount : Number(body.credit || 0);
      totalAmount = credit;
    } else {
      // Marketing / Sampel
      totalAmount = 0;
      debit = 0;
      credit = 0;
    }

    const info = db
      .prepare(`
        INSERT INTO sales_transactions (
          tx_date, customer_id, customer_name, tx_type, variant,
          sak_25kg, sak_50kg, price_25kg, price_50kg, total_amount,
          debit, credit, payment_status, pic_name, notes, batch_code, lot_expiry_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        txDate,
        body.customer_id ? Number(body.customer_id) : null,
        customerName,
        txType,
        variant,
        sak25,
        sak50,
        price25,
        price50,
        totalAmount,
        debit,
        credit,
        body.payment_status || (txType === 'Marketing' ? 'Sampel' : 'Lunas'),
        body.pic_name || req.user?.full_name || 'Jidon',
        body.notes || '',
        batchCode,
        lotExpiryDate
      );

    if (batchCode) {
      const batchRow = db
        .prepare('SELECT * FROM production_logs WHERE batch_code = ? ORDER BY id DESC LIMIT 1')
        .get(batchCode);
      if (batchRow) syncFinishedGoodsLot(db, batchRow);
    }

    const created = db.prepare('SELECT * FROM sales_transactions WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_SALE',
      entity: 'sales_transactions',
      entity_id: created.id,
      details: `${txType} — ${customerName} (Rp ${totalAmount.toLocaleString('id-ID')})${batchCode ? ` · Lot ${batchCode}` : ''}.`,
    });
    pushToGoogleSheets(db, { type: 'sale', payload: created }).catch(() => {});
    res.status(201).json({ transaction: created });
  });

  router.patch('/sales/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'keuangan'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM sales_transactions WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Transaksi penjualan/kas tidak ditemukan.' });
    const body = req.body || {};
    const txType = body.tx_type || existing.tx_type;
    const sak25 = body.sak_25kg !== undefined ? Number(body.sak_25kg || 0) : existing.sak_25kg;
    const sak50 = body.sak_50kg !== undefined ? Number(body.sak_50kg || 0) : existing.sak_50kg;
    const price25 = body.price_25kg !== undefined ? Number(body.price_25kg || 0) : existing.price_25kg;
    const price50 = body.price_50kg !== undefined ? Number(body.price_50kg || 0) : existing.price_50kg;
    let totalAmount = body.total_amount !== undefined && body.total_amount !== '' ? Number(body.total_amount) : 0;
    let debit = 0;
    let credit = 0;
    if (txType === 'Order' || txType === 'Order Distributor') {
      totalAmount = totalAmount > 0 ? totalAmount : sak25 * price25 + sak50 * price50;
      debit = totalAmount;
    } else if (txType === 'Ongkir' || txType === 'Operasional') {
      credit = totalAmount > 0 ? totalAmount : Number(body.credit ?? existing.credit ?? 0);
      totalAmount = credit;
    }
    db.prepare(`
      UPDATE sales_transactions
      SET tx_date = ?, customer_name = ?, tx_type = ?, variant = ?,
          sak_25kg = ?, sak_50kg = ?, price_25kg = ?, price_50kg = ?,
          total_amount = ?, debit = ?, credit = ?, payment_status = ?, pic_name = ?, notes = ?
      WHERE id = ?
    `).run(
      body.tx_date || existing.tx_date,
      body.customer_name !== undefined ? String(body.customer_name).trim() : existing.customer_name,
      txType,
      body.variant ?? existing.variant,
      sak25,
      sak50,
      price25,
      price50,
      totalAmount,
      debit,
      credit,
      body.payment_status ?? existing.payment_status,
      body.pic_name ?? existing.pic_name,
      body.notes ?? existing.notes,
      id
    );
    const updated = db.prepare('SELECT * FROM sales_transactions WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'EDIT_SALE',
      entity: 'sales_transactions',
      entity_id: id,
      details: `Edit transaksi #${id} (${updated.customer_name}, Rp ${updated.total_amount.toLocaleString('id-ID')}).`,
    });
    res.json({ transaction: updated });
  });

  router.delete('/sales/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM sales_transactions WHERE id = ?').run(id);
    if (!info.changes) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    recordAudit(db, req, {
      action: 'DELETE_SALE',
      entity: 'sales_transactions',
      entity_id: id,
      details: `Menghapus transaksi penjualan/kas #${id}.`,
    });
    res.json({ deleted: true });
  });

  router.get('/customers', requireCapability('view_sales'), (_req, res) => {
    const db = getDb();
    const customers = db.prepare('SELECT * FROM customers WHERE active = 1 ORDER BY tier ASC, name ASC').all();
    res.json({ customers });
  });

  router.post('/customers', requireCapability('manage_customers'), (req, res) => {
    const db = getDb();
    const body = req.body || {};
    if (!body.name) return res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
    const info = db
      .prepare(`
        INSERT INTO customers (name, phone, location, tier, pig_count, monthly_need_sak25, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(body.name).trim(),
        body.phone || '',
        body.location || 'Nabire',
        body.tier || 'P1',
        Number(body.pig_count || 0),
        Number(body.monthly_need_sak25 || 0),
        body.notes || ''
      );
    const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_CUSTOMER',
      entity: 'customers',
      entity_id: created.id,
      details: `Pelanggan baru: ${created.name} (${created.tier}, ${created.location}).`,
    });
    res.status(201).json({ customer: created });
  });

  // Purchase Requests (PR to Shanti with Authority Matrix & RBAC)
  router.get('/purchase-requests', requireCapability('view_pr'), (_req, res) => {
    const db = getDb();
    const config = getConfigMap(db);
    const requests = db.prepare('SELECT * FROM purchase_requests ORDER BY req_date DESC, id DESC').all();
    res.json({
      theo_budget_limit_rp: Number(config.theo_budget_limit_rp || 2500000),
      requests,
    });
  });

  router.post('/purchase-requests', requireCapability('create_pr'), (req, res) => {
    const db = getDb();
    const config = getConfigMap(db);
    const limit = Number(config.theo_budget_limit_rp || 2500000);
    const body = req.body || {};
    if (!body.item_name) return res.status(400).json({ error: 'Nama barang/jasa wajib diisi.' });

    const estimatedCost = Number(body.estimated_cost || 0);
    const approvalTier = estimatedCost > limit ? 'Pak Eng Go' : 'Theo';
    const status = estimatedCost > limit ? 'Menunggu Eskalasi' : 'Diajukan';
    const count = db.prepare('SELECT COUNT(*) AS cnt FROM purchase_requests').get().cnt;
    const prNumber = `PR-KPG-2026-${String(count + 1).padStart(3, '0')}`;
    const reqDate = body.req_date || new Date().toISOString().slice(0, 10);

    const info = db
      .prepare(`
        INSERT INTO purchase_requests (
          pr_number, req_date, item_name, category, quantity, unit,
          estimated_cost, supplier, approval_tier, status, requested_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        prNumber,
        reqDate,
        String(body.item_name).trim(),
        body.category || 'Bahan Baku',
        Number(body.quantity || 1),
        body.unit || 'unit',
        estimatedCost,
        body.supplier || '',
        approvalTier,
        status,
        body.requested_by || req.user?.full_name || 'Gabriel',
        body.notes || ''
      );
    const created = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_PR',
      entity: 'purchase_requests',
      entity_id: created.pr_number,
      details: `${created.pr_number} (${created.item_name}, Rp ${estimatedCost.toLocaleString('id-ID')}) → Tier ${approvalTier}.`,
    });
    res.status(201).json({ request: created });
  });

  router.patch('/purchase-requests/:id', requireCapability('view_pr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'PR tidak ditemukan.' });

    const config = getConfigMap(db);
    const limit = Number(config.theo_budget_limit_rp || 2500000);
    const { status, approved_by, notes } = req.body || {};

    // RBAC Authority Matrix check when approving/rejecting PR
    if (status === 'Disetujui' || status === 'Ditolak') {
      if (Number(existing.estimated_cost || 0) > limit) {
        if (!hasCapability(req.user.role, 'approve_pr_high')) {
          return res.status(403).json({
            error: `PR > Rp ${limit.toLocaleString('id-ID')} (${existing.pr_number}) wajib persetujuan Direktur (Pak Eng Go) atau Super Admin.`,
          });
        }
      } else if (!hasCapability(req.user.role, 'approve_pr_standard')) {
        return res.status(403).json({
          error: 'Hanya Super Admin, Direktur, Manajer Proyek, PJ Pabrik (Theo), atau Keuangan (Shanti) yang berwenang menyetujui PR.',
        });
      }
    }

    db.prepare('UPDATE purchase_requests SET status = ?, approved_by = ?, notes = ? WHERE id = ?').run(
      status || existing.status,
      approved_by !== undefined ? approved_by : (status === 'Disetujui' ? req.user.full_name : existing.approved_by),
      notes !== undefined ? notes : existing.notes,
      id
    );
    const updated = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'UPDATE_PR',
      entity: 'purchase_requests',
      entity_id: updated.pr_number,
      details: `Status ${updated.pr_number} → ${updated.status} oleh ${req.user.full_name}.`,
    });
    res.json({ request: updated });
  });

  router.delete('/purchase-requests/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Purchase Request tidak ditemukan.' });
    db.prepare('DELETE FROM purchase_requests WHERE id = ?').run(id);
    recordAudit(db, req, {
      action: 'DELETE_PR',
      entity: 'purchase_requests',
      entity_id: existing.pr_number,
      details: `Menghapus PR ${existing.pr_number} (${existing.item_name}).`,
    });
    res.json({ deleted: true });
  });

  // Machines, Preventive Maintenance, PLN Outages, & K3 Safety
  router.get('/machines', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    res.json(computeMachineAndPowerSummary(db));
  });

  router.patch('/machines/:id', requireCapability('operate_main_machines'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM machines WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Mesin tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE machines
      SET status = ?, phase_assignment = ?, measured_amp_start = ?, measured_amp_idle = ?, measured_amp_load = ?,
          schedule_slot = ?, last_maintenance = ?, notes = ?
      WHERE id = ?
    `).run(
      b.status ?? existing.status,
      b.phase_assignment ?? existing.phase_assignment,
      b.measured_amp_start !== undefined ? b.measured_amp_start : existing.measured_amp_start,
      b.measured_amp_idle !== undefined ? b.measured_amp_idle : existing.measured_amp_idle,
      b.measured_amp_load !== undefined ? b.measured_amp_load : existing.measured_amp_load,
      b.schedule_slot ?? existing.schedule_slot,
      b.last_maintenance ?? existing.last_maintenance,
      b.notes ?? existing.notes,
      id
    );
    const updated = db.prepare('SELECT * FROM machines WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'UPDATE_MACHINE',
      entity: 'machines',
      entity_id: updated.code,
      details: `Update mesin ${updated.code}: status=${updated.status}, fasa=${updated.phase_assignment}.`,
    });
    res.json({ machine: updated });
  });

  // Preventive Maintenance (PM) Schedules & Running Hours
  router.get('/maintenance', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM machine_maintenance ORDER BY id ASC').all();
    const items = rows.map((r) => {
      const hoursSince = Math.max(0, round(Number(r.current_hours) - Number(r.last_service_hours), 1));
      const pct = r.interval_hours > 0 ? Math.round((hoursSince / r.interval_hours) * 100) : 0;
      const computedStatus = pct >= 100 ? 'Lewat Jadwal' : pct >= 80 ? 'Mendekati Jadwal' : 'Terjadwal';
      return { ...r, hours_since_service: hoursSince, usage_pct: pct, computed_status: computedStatus };
    });
    const overdueCount = items.filter((i) => i.computed_status === 'Lewat Jadwal').length;
    const dueSoonCount = items.filter((i) => i.computed_status === 'Mendekati Jadwal').length;
    res.json({
      summary: { total: items.length, overdue: overdueCount, due_soon: dueSoonCount },
      items,
    });
  });

  router.post('/maintenance', requireCapability('manage_maintenance'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.machine_code || !b.task_name) {
      return res.status(400).json({ error: 'Kode mesin dan jenis perawatan wajib diisi.' });
    }
    const today = new Date().toISOString().slice(0, 10);
    const interval = Math.max(5, Number(b.interval_hours || 50));
    const currentHrs = Number(b.current_hours || 0);
    const lastHrs = Number(b.last_service_hours ?? currentHrs);
    const info = db
      .prepare(`
        INSERT INTO machine_maintenance (
          machine_code, machine_name, task_name, interval_hours, last_service_hours,
          current_hours, last_service_date, next_due_date, priority, status, performed_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(b.machine_code).trim().toUpperCase(),
        String(b.machine_name || b.machine_code).trim(),
        String(b.task_name).trim(),
        interval,
        lastHrs,
        currentHrs,
        b.last_service_date || today,
        b.next_due_date || addDays(today, 14),
        b.priority || 'Sedang',
        'Terjadwal',
        b.performed_by || req.user?.full_name || 'Gabriel',
        b.notes || ''
      );
    const created = db.prepare('SELECT * FROM machine_maintenance WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_MAINTENANCE',
      entity: 'machine_maintenance',
      entity_id: created.machine_code,
      details: `Jadwal PM baru ${created.machine_code}: ${created.task_name} (interval ${interval} jam).`,
    });
    res.status(201).json({ item: created });
  });

  router.patch('/maintenance/:id', requireCapability('manage_maintenance'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM machine_maintenance WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Jadwal perawatan mesin tidak ditemukan.' });

    const b = req.body || {};
    const today = new Date().toISOString().slice(0, 10);
    let currentHours =
      b.add_hours !== undefined
        ? round(Number(existing.current_hours) + Number(b.add_hours), 1)
        : b.current_hours !== undefined
        ? Number(b.current_hours)
        : Number(existing.current_hours);
    let lastServiceHours = b.last_service_hours !== undefined ? Number(b.last_service_hours) : Number(existing.last_service_hours);
    let lastServiceDate = b.last_service_date ?? existing.last_service_date;
    let nextDueDate = b.next_due_date ?? existing.next_due_date;
    let performedBy = b.performed_by ?? existing.performed_by;

    if (b.mark_serviced) {
      lastServiceHours = currentHours;
      lastServiceDate = today;
      nextDueDate = addDays(today, 14);
      performedBy = req.user?.full_name || performedBy || 'Gabriel';
      // Also update machines.last_maintenance if code matches
      db.prepare('UPDATE machines SET last_maintenance = ? WHERE code = ?').run(today, existing.machine_code);
    }

    const hoursSince = Math.max(0, currentHours - lastServiceHours);
    const pct = existing.interval_hours > 0 ? (hoursSince / existing.interval_hours) * 100 : 0;
    const status = pct >= 100 ? 'Lewat Jadwal' : pct >= 80 ? 'Mendekati Jadwal' : 'Terjadwal';

    db.prepare(`
      UPDATE machine_maintenance
      SET current_hours = ?, last_service_hours = ?, last_service_date = ?, next_due_date = ?,
          status = ?, performed_by = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      currentHours,
      lastServiceHours,
      lastServiceDate,
      nextDueDate,
      status,
      performedBy,
      b.notes !== undefined ? b.notes : existing.notes,
      id
    );
    const updated = db.prepare('SELECT * FROM machine_maintenance WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: b.mark_serviced ? 'COMPLETE_MAINTENANCE' : 'LOG_MACHINE_HOURS',
      entity: 'machine_maintenance',
      entity_id: updated.machine_code,
      details: b.mark_serviced
        ? `Servis selesai: ${updated.machine_code} — ${updated.task_name} (jam ${currentHours}).`
        : `Update jam operasi ${updated.machine_code}: ${currentHours} jam (status: ${status}).`,
    });
    res.json({ item: updated });
  });

  router.post('/pln-outages', requireCapability('input_loto_pln'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    const duration = Number(b.duration_minutes || 0);
    if (duration <= 0) return res.status(400).json({ error: 'Durasi padam (menit) harus > 0.' });
    const info = db
      .prepare(`
        INSERT INTO pln_outages (outage_date, start_time, end_time, duration_minutes, affected_machines, notes, reported_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.outage_date || new Date().toISOString().slice(0, 10),
        b.start_time || '12:00',
        b.end_time || '13:00',
        duration,
        b.affected_machines || 'LET180B',
        b.notes || '',
        b.reported_by || req.user?.full_name || 'Gabriel'
      );
    const created = db.prepare('SELECT * FROM pln_outages WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'LOG_PLN_OUTAGE',
      entity: 'pln_outages',
      entity_id: created.id,
      details: `PLN padam ${duration} menit (${created.outage_date}, mesin: ${created.affected_machines}).`,
    });
    res.status(201).json({ outage: created });
  });

  router.patch('/pln-outages/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM pln_outages WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Log padam PLN tidak ditemukan.' });
    const b = req.body || {};
    const duration = b.duration_minutes !== undefined ? Math.max(1, Number(b.duration_minutes)) : existing.duration_minutes;
    db.prepare(`
      UPDATE pln_outages
      SET outage_date = ?, start_time = ?, end_time = ?, duration_minutes = ?, affected_machines = ?, notes = ?, reported_by = ?
      WHERE id = ?
    `).run(
      b.outage_date || existing.outage_date,
      b.start_time ?? existing.start_time,
      b.end_time ?? existing.end_time,
      duration,
      b.affected_machines ?? existing.affected_machines,
      b.notes ?? existing.notes,
      b.reported_by ?? existing.reported_by,
      id
    );
    const updated = db.prepare('SELECT * FROM pln_outages WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'EDIT_PLN_OUTAGE',
      entity: 'pln_outages',
      entity_id: id,
      details: `Edit log padam PLN #${id} (${updated.outage_date}, ${updated.duration_minutes} menit).`,
    });
    res.json({ outage: updated });
  });

  router.delete('/pln-outages/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM pln_outages WHERE id = ?').run(id);
    if (!info.changes) return res.status(404).json({ error: 'Log padam PLN tidak ditemukan.' });
    recordAudit(db, req, {
      action: 'DELETE_PLN_OUTAGE',
      entity: 'pln_outages',
      entity_id: id,
      details: `Menghapus log padam PLN #${id}.`,
    });
    res.json({ deleted: true });
  });

  router.post('/safety-incidents', requireCapability('input_loto_pln'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.description) return res.status(400).json({ error: 'Deskripsi insiden K3 wajib diisi.' });
    const info = db
      .prepare(`
        INSERT INTO safety_incidents (incident_date, severity, area, machine_code, description, action_taken, escalated_to, status, reported_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.incident_date || new Date().toISOString().slice(0, 10),
        b.severity || 'Sedang',
        b.area || 'Area Produksi',
        b.machine_code || '',
        String(b.description).trim(),
        b.action_taken || 'Produksi dihentikan sementara untuk pemeriksaan keselamatan.',
        b.escalated_to || 'Theo, Dion, Pak Eng Go',
        b.status || 'Terbuka',
        b.reported_by || req.user?.full_name || 'Gabriel'
      );
    if (b.severity === 'Tinggi' || b.severity === 'Kritis' || b.trigger_stop) {
      db.prepare("UPDATE system_config SET value = '1', updated_at = CURRENT_TIMESTAMP WHERE key = 'emergency_stop'").run();
    }
    const created = db.prepare('SELECT * FROM safety_incidents WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_K3_INCIDENT',
      entity: 'safety_incidents',
      entity_id: created.id,
      details: `Insiden K3 (${created.severity}) di ${created.area}: ${created.description.slice(0, 80)}.`,
    });
    res.status(201).json({ incident: created });
  });

  router.patch('/safety-incidents/:id', requireRoles('pj_pabrik', 'manajer_proyek', 'direktur', 'supervisor'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM safety_incidents WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Insiden K3 tidak ditemukan.' });
    const { status, action_taken, severity, area, description } = req.body || {};
    db.prepare('UPDATE safety_incidents SET status = ?, action_taken = ?, severity = ?, area = ?, description = ? WHERE id = ?').run(
      status || existing.status,
      action_taken !== undefined ? action_taken : existing.action_taken,
      severity || existing.severity,
      area || existing.area,
      description !== undefined ? description : existing.description,
      id
    );
    const updated = db.prepare('SELECT * FROM safety_incidents WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'UPDATE_K3_INCIDENT',
      entity: 'safety_incidents',
      entity_id: id,
      details: `Insiden K3 #${id} → ${updated.status}.`,
    });
    res.json({ incident: updated });
  });

  router.delete('/safety-incidents/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM safety_incidents WHERE id = ?').run(id);
    if (!info.changes) return res.status(404).json({ error: 'Insiden K3 tidak ditemukan.' });
    recordAudit(db, req, {
      action: 'DELETE_K3_INCIDENT',
      entity: 'safety_incidents',
      entity_id: id,
      details: `Menghapus insiden K3 #${id}.`,
    });
    res.json({ deleted: true });
  });

  router.post('/emergency-stop', requireAuth, (req, res) => {
    const db = getDb();
    const activate = Boolean(req.body?.active);
    if (activate && !hasCapability(req.user.role, 'activate_emergency_stop')) {
      return res.status(403).json({
        error: `Peran "${req.user.title || req.user.role}" tidak berwenang mengaktifkan STOP PRODUKSI K3.`,
      });
    }
    if (!activate && !hasCapability(req.user.role, 'release_emergency_stop')) {
      return res.status(403).json({
        error: 'Hanya Super Admin, Direktur (Pak Eng Go), Manajer Proyek (Dion), atau PJ Pabrik (Theo) yang berwenang mencabut STOP PRODUKSI K3.',
      });
    }
    const val = activate ? '1' : '0';
    db.prepare("UPDATE system_config SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'emergency_stop'").run(val);
    recordAudit(db, req, {
      action: activate ? 'K3_EMERGENCY_STOP_ON' : 'K3_EMERGENCY_STOP_OFF',
      entity: 'system_config',
      entity_id: 'emergency_stop',
      details: activate
        ? `STOP PRODUKSI K3 DIAKTIFKAN oleh ${req.user.full_name}.`
        : `STOP PRODUKSI K3 DICABUT (area dinyatakan aman) oleh ${req.user.full_name}.`,
    });
    res.json({ emergency_stop: activate });
  });

  // 4W1H Handover & Operations Tasks
  router.get('/tasks', requireAuth, (req, res) => {
    const db = getDb();
    const { phase, status } = req.query;
    let sql = 'SELECT * FROM tasks_4w1h WHERE 1=1';
    const params = [];
    if (phase && phase !== 'ALL') {
      sql += ' AND phase = ?';
      params.push(phase);
    }
    if (status && status !== 'ALL') {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY task_no ASC, id ASC';
    const tasks = db.prepare(sql).all(...params);
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY category ASC, id ASC').all();
    res.json({ tasks, contacts });
  });

  router.post('/tasks', requireCapability('create_tasks'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.what_task) return res.status(400).json({ error: 'Deskripsi tugas (WHAT) wajib diisi.' });
    const maxNo = db.prepare('SELECT COALESCE(MAX(task_no), 0) AS m FROM tasks_4w1h').get().m;
    const info = db
      .prepare(`
        INSERT INTO tasks_4w1h (task_no, phase, what_task, who_pj, who_executor, when_start, when_end, where_loc, why_reason, how_method, evidence, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        maxNo + 1,
        b.phase || 'B. Produksi & Tambal Sulam',
        String(b.what_task).trim(),
        b.who_pj || 'Theo',
        b.who_executor || 'Gabriel',
        b.when_start || new Date().toISOString().slice(0, 10),
        b.when_end || new Date().toISOString().slice(0, 10),
        b.where_loc || 'Pabrik Wonorejo',
        b.why_reason || '',
        b.how_method || '',
        b.evidence || '',
        b.status || 'Belum'
      );
    const created = db.prepare('SELECT * FROM tasks_4w1h WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_TASK_4W1H',
      entity: 'tasks_4w1h',
      entity_id: created.task_no,
      details: `Tugas 4W1H #${created.task_no}: ${created.what_task.slice(0, 80)}.`,
    });
    res.status(201).json({ task: created });
  });

  router.patch('/tasks/:id', requireCapability('update_tasks'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks_4w1h WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Tugas 4W1H tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE tasks_4w1h
      SET phase = ?, what_task = ?, who_pj = ?, who_executor = ?, when_start = ?, when_end = ?,
          where_loc = ?, why_reason = ?, how_method = ?, evidence = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.phase ?? existing.phase,
      b.what_task ?? existing.what_task,
      b.who_pj ?? existing.who_pj,
      b.who_executor ?? existing.who_executor,
      b.when_start ?? existing.when_start,
      b.when_end ?? existing.when_end,
      b.where_loc ?? existing.where_loc,
      b.why_reason ?? existing.why_reason,
      b.how_method ?? existing.how_method,
      b.evidence ?? existing.evidence,
      b.status ?? existing.status,
      id
    );
    const updated = db.prepare('SELECT * FROM tasks_4w1h WHERE id = ?').get(id);
    recordAudit(db, req, {
      action: 'UPDATE_TASK_4W1H',
      entity: 'tasks_4w1h',
      entity_id: updated.task_no,
      details: `Tugas #${updated.task_no} → ${updated.status}.`,
    });
    res.json({ task: updated });
  });

  router.delete('/tasks/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks_4w1h WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Tugas 4W1H tidak ditemukan.' });
    db.prepare('DELETE FROM tasks_4w1h WHERE id = ?').run(id);
    recordAudit(db, req, {
      action: 'DELETE_TASK_4W1H',
      entity: 'tasks_4w1h',
      entity_id: existing.task_no,
      details: `Menghapus tugas 4W1H #${existing.task_no}.`,
    });
    res.json({ deleted: true });
  });

  // Contacts
  router.get('/contacts', requireAuth, (_req, res) => {
    const db = getDb();
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY category ASC, id ASC').all();
    res.json({ contacts });
  });

  // WhatsApp 17:00 WIT Evening Report Generator
  router.get('/reports/whatsapp', requireCapability('view_wa_report'), (req, res) => {
    const db = getDb();
    res.json(generateWhatsAppReport(db, req.query.date || null));
  });

  // Machine Catalog (21 models from mesin_pakan.zip + tabel kompilasi)
  router.get('/machine-catalog', requireCapability('view_machines'), (req, res) => {
    const db = getDb();
    const { category } = req.query;
    let sql = 'SELECT * FROM machine_catalog WHERE 1=1';
    const params = [];
    if (category && category !== 'ALL') {
      sql += ' AND category = ?';
      params.push(category);
    }
    sql += ' ORDER BY in_use_factory DESC, id ASC';
    const items = db.prepare(sql).all(...params);
    res.json({
      compilation_table_image: '/mesin-pakan/tabel_kompilasi.png',
      vendor_card_image: '/mesin-pakan/vendor_maksindo_cakung.jpg',
      vendor_info: {
        name: 'Toko Mesin Maksindo Cakung (Jakarta Timur)',
        contact_person: 'Mas Edi',
        phone: '0812-3314-4166',
      },
      items,
    });
  });

  // Google Drive Folder & Google Sheets Connector (3 Spreadsheets + 2-Way Push)
  router.get('/integrations/gdrive/status', requireCapability('view_gdrive'), async (_req, res, next) => {
    try {
      const db = getDb();
      const status = await getConnectorStatus(db);
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/integrations/gdrive/config', requireCapability('edit_gdrive_config'), async (req, res, next) => {
    try {
      const db = getDb();
      const allowed = [
        'gdrive_folder_id',
        'gsheets_kalkulator_id',
        'gsheets_sales_id',
        'gsheets_4w1h_id',
        'gdrive_apps_script_url',
        'google_api_key',
      ];
      const stmt = db.prepare('UPDATE system_config SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?');
      for (const k of allowed) {
        if (req.body && req.body[k] !== undefined) {
          stmt.run(String(req.body[k]).trim(), k);
        }
      }
      recordAudit(db, req, {
        action: 'UPDATE_GDRIVE_CONFIG',
        entity: 'system_config',
        entity_id: 'gdrive_connector',
        details: 'Konfigurasi konektor Google Drive & Sheets diperbarui.',
      });
      const status = await getConnectorStatus(db);
      res.json({ saved: true, ...status });
    } catch (err) {
      next(err);
    }
  });

  router.post('/integrations/gdrive/refresh-folder', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const result = await refreshDriveFolder(db);
      recordAudit(db, req, {
        action: 'SYNC_GDRIVE_FOLDER',
        entity: 'gdrive_files',
        entity_id: result.transport,
        details: `Refresh folder GDrive: ${result.count} file via ${result.transport}.`,
      });
      const status = await getConnectorStatus(db);
      res.json({ ...result, status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/sync', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const result = await syncFromGoogleSheets(db);
      recordAudit(db, req, {
        action: 'SYNC_GSHEETS_KALKULATOR',
        entity: 'production_logs',
        entity_id: result.transport,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/sync-sales', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const result = await syncSalesFromGoogleSheets(db);
      recordAudit(db, req, {
        action: 'SYNC_GSHEETS_SALES',
        entity: 'sales_transactions',
        entity_id: result.transport,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/sync-4w1h', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const result = await sync4W1HFromGoogleSheets(db);
      recordAudit(db, req, {
        action: 'SYNC_GSHEETS_4W1H',
        entity: 'tasks_4w1h',
        entity_id: result.transport,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/sync-all', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const result = await syncAllGoogleSheets(db);
      recordAudit(db, req, {
        action: 'SYNC_GSHEETS_ALL',
        entity: 'sync_logs',
        entity_id: `${result.synced_sheets}/3`,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/push', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const type = req.body?.type || 'production';
      const result = await pushToGoogleSheets(db, { type, payload: req.body?.payload || null });
      if (result.skipped) {
        return res.status(400).json({ error: result.reason });
      }
      recordAudit(db, req, {
        action: 'PUSH_GSHEETS_2WAY',
        entity: 'sync_logs',
        entity_id: type,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/integrations/gsheets/import-csv', requireCapability('sync_gdrive'), (req, res) => {
    try {
      const db = getDb();
      const csvText = req.body?.csv_text || '';
      if (!csvText.trim()) {
        return res.status(400).json({ error: 'Tempelkan isi CSV/TSV dari tab LOG PRODUKSI terlebih dahulu.' });
      }
      const result = importProductionCsv(db, csvText);
      recordAudit(db, req, {
        action: 'IMPORT_CSV',
        entity: 'production_logs',
        entity_id: 'csv_upload',
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Living STES Documentation (Dokumen 1: Software Engineering Blueprint + Dokumen 2: STES Useful Knowledge Mokyr)
  router.get('/stes', requireCapability('view_stes_specs'), (_req, res) => {
    const db = getDb();
    res.json(getLiveStesContext(db));
  });

  router.post('/stes/revisions', requireCapability('manage_stes_dissertation'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.version || !b.title || !b.changes_summary) {
      return res.status(400).json({ error: 'Versi, judul, dan ringkasan perubahan STES wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO stes_revisions (version, doc_key, title, changes_summary, author)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        String(b.version).trim(),
        b.doc_key || 'ALL',
        String(b.title).trim(),
        String(b.changes_summary).trim(),
        b.author || req.user?.full_name || 'Tim Riset STES PT KPG'
      );
    const created = db.prepare('SELECT * FROM stes_revisions WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_STES_REVISION',
      entity: 'stes_revisions',
      entity_id: created.version,
      details: `Revisi Living Document STES ${created.version}: ${created.title}.`,
    });
    res.status(201).json({ revision: created });
  });

  router.get('/stes/export.md', requireCapability('view_stes_specs'), (req, res) => {
    const db = getDb();
    const docKey = String(req.query.doc || 'ALL').toUpperCase();
    const md = generateStesMarkdown(db, docKey);
    const filename =
      docKey === 'DOC_1'
        ? 'STES_Dokumen1_Blueprint_Software_Engineering_MARTEN_KPG.md'
        : docKey === 'DOC_2'
        ? 'STES_Dokumen2_Useful_Knowledge_Mokyr_MARTEN_KPG.md'
        : 'STES_Monograf_Lengkap_MARTEN_KPG.md';
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(md);
  });

  // AI-Assisted WhatsApp-to-ePabrik Translator (Offline Domain NLP + Optional Gemini/OpenAI LLM)
  router.get('/ai/wa-sample', requireCapability('view_ai_hub'), (_req, res) => {
    const db = getDb();
    const cfg = getConfigMap(db);
    const hasKey = Boolean((cfg.ai_api_key || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '').trim());
    res.json({
      sample_text: SAMPLE_THEO_WA_CHAT,
      has_llm_key: hasKey,
      ai_provider: cfg.ai_provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'marten_domain_nlp'),
    });
  });

  router.post('/ai/wa-parse', requireCapability('use_ai_wa'), async (req, res) => {
    try {
      const db = getDb();
      const body = req.body || {};
      let rawText = String(body.raw_text || '');
      let extractedFrom = body.filename || '';
      let mediaFiles = [];

      if (!rawText.trim() && body.zip_base64) {
        const buf = Buffer.from(String(body.zip_base64), 'base64');
        const extracted = extractArchiveFromZipBuffer(buf, { saveMedia: true });
        if (!extracted) {
          return res.status(400).json({ error: 'File ZIP tidak mengandung file chat WhatsApp (.txt / .md) maupun media foto/video yang valid.' });
        }
        rawText = extracted.chat?.text || '';
        mediaFiles = extracted.media_files || [];
        extractedFrom = `${body.filename || 'export.zip'} → ${extracted.chat?.name || 'media-only'}${mediaFiles.length ? ` (+${mediaFiles.length} media)` : ''}`;
      }

      if (!rawText.trim() && !mediaFiles.length) {
        return res.status(400).json({ error: 'Tempelkan pesan WhatsApp atau unggah file .txt / .md / .zip terlebih dahulu.' });
      }

      const result = await parseWhatsAppWithAi(db, rawText, {
        apiKey: body.api_key || '',
        provider: body.provider || 'gemini',
        mediaFiles,
      });
      res.json({ ...result, extracted_from: extractedFrom, raw_preview: rawText.slice(0, 600) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/ai/wa-commit', requireCapability('commit_ai_wa'), (req, res) => {
    const db = getDb();
    const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates : [];
    if (!candidates.length) {
      return res.status(400).json({ error: 'Pilih minimal 1 data hasil terjemahan AI untuk disimpan.' });
    }
    const outcome = commitParsedCandidates(db, candidates, req.user);
    recordAudit(db, req, {
      action: 'AI_WA_COMMIT',
      entity: 'multi_module',
      entity_id: `${outcome.committed}/${candidates.length}`,
      details: `Impor AI WhatsApp: ${outcome.committed} data tersimpan (${outcome.results.filter((r) => r.ok).map((r) => r.label).join('; ')}).`,
    });
    res.status(201).json(outcome);
  });

  // =========================================================================
  // DYNAMIC SCHEMA-EVOLVING DATABASE (Aktivitas Harian, Temuan WA Grup, dll.)
  // =========================================================================
  router.get('/dynamic/schemas', requireCapability('view_ai_hub'), (_req, res) => {
    const db = getDb();
    const schemas = db.prepare('SELECT * FROM dynamic_schemas ORDER BY id ASC').all().map((s) => {
      const count = db.prepare('SELECT COUNT(*) AS cnt FROM dynamic_records WHERE schema_key = ?').get(s.schema_key).cnt;
      let fields = [];
      try {
        fields = JSON.parse(s.fields_json || '[]');
      } catch {
        fields = [];
      }
      return { ...s, fields, record_count: count };
    });
    res.json({ schemas });
  });

  router.post('/dynamic/schemas', requireCapability('manage_dynamic_schemas'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.title) return res.status(400).json({ error: 'Judul skema pencatatan dinamis wajib diisi.' });
    const schemaKey = String(b.schema_key || b.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48);
    if (!schemaKey) return res.status(400).json({ error: 'Kode skema tidak valid.' });
    const exists = db.prepare('SELECT id FROM dynamic_schemas WHERE schema_key = ?').get(schemaKey);
    if (exists) return res.status(409).json({ error: `Skema "${schemaKey}" sudah tersedia.` });

    const fields = Array.isArray(b.fields)
      ? b.fields.map((f) => ({
          key: String(f.key || f.label || 'kolom').toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          label: String(f.label || f.key || 'Kolom').trim(),
          type: f.type || 'text',
        }))
      : [];

    const info = db
      .prepare(`
        INSERT INTO dynamic_schemas (schema_key, title, description, pillar_stes, fields_json, source_reason, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        schemaKey,
        String(b.title).trim(),
        b.description || '',
        b.pillar_stes || 'Teknologi',
        JSON.stringify(fields),
        b.source_reason || 'Dibuat manual oleh pengguna ePabrik',
        req.user?.full_name || 'Theo'
      );
    const created = db.prepare('SELECT * FROM dynamic_schemas WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_DYNAMIC_SCHEMA',
      entity: 'dynamic_schemas',
      entity_id: created.schema_key,
      details: `Skema dinamis baru dibuat: ${created.title} (${created.schema_key}).`,
    });
    res.status(201).json({ schema: { ...created, fields, record_count: 0 } });
  });

  router.get('/dynamic/records', requireCapability('view_ai_hub'), (req, res) => {
    const db = getDb();
    const schemaKey = req.query.schema_key;
    let sql = 'SELECT * FROM dynamic_records WHERE 1=1';
    const params = [];
    if (schemaKey && schemaKey !== 'ALL') {
      sql += ' AND schema_key = ?';
      params.push(schemaKey);
    }
    sql += ' ORDER BY record_date DESC, id DESC LIMIT 200';
    const records = db.prepare(sql).all(...params).map((r) => {
      let data = {};
      let media = [];
      try {
        data = JSON.parse(r.data_json || '{}');
      } catch {
        data = {};
      }
      try {
        media = JSON.parse(r.media_json || '[]');
      } catch {
        media = [];
      }
      return { ...r, data, media };
    });
    res.json({ records });
  });

  router.post('/dynamic/records', requireCapability('use_ai_wa'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.schema_key || !b.title) {
      return res.status(400).json({ error: 'Skema dan judul catatan wajib diisi.' });
    }
    const schema = db.prepare('SELECT * FROM dynamic_schemas WHERE schema_key = ?').get(b.schema_key);
    if (!schema) return res.status(404).json({ error: `Skema "${b.schema_key}" tidak ditemukan.` });

    const fieldsData = b.fields && typeof b.fields === 'object' ? b.fields : b.data || {};
    const info = db
      .prepare(`
        INSERT INTO dynamic_records (schema_key, record_date, title, summary, data_json, source_type, source_ref, media_json, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.schema_key,
        b.record_date || new Date().toISOString().slice(0, 10),
        String(b.title).trim(),
        b.summary || '',
        JSON.stringify(fieldsData),
        b.source_type || 'manual',
        b.source_ref || 'Input langsung ePabrik',
        JSON.stringify(Array.isArray(b.media) ? b.media : []),
        req.user?.full_name || 'Theo'
      );
    const created = db.prepare('SELECT * FROM dynamic_records WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_DYNAMIC_RECORD',
      entity: 'dynamic_records',
      entity_id: created.id,
      details: `Catatan dinamis [${created.schema_key}]: ${created.title.slice(0, 70)}.`,
    });
    res.status(201).json({ record: { ...created, data: fieldsData, media: Array.isArray(b.media) ? b.media : [] } });
  });

  // =========================================================================
  // GALERI MEDIA LAPANGAN (Foto & Video WhatsApp / Upload Langsung)
  // =========================================================================
  router.get('/media', requireCapability('view_ai_hub'), (req, res) => {
    const db = getDb();
    const mediaType = req.query.media_type;
    let sql = 'SELECT * FROM media_assets WHERE 1=1';
    const params = [];
    if (mediaType && mediaType !== 'ALL') {
      sql += ' AND media_type = ?';
      params.push(mediaType);
    }
    sql += ' ORDER BY linked_date DESC, id DESC LIMIT 120';
    const items = db.prepare(sql).all(...params);
    res.json({ items });
  });

  router.post('/media/upload', requireCapability('use_ai_wa'), (req, res) => {
    try {
      const db = getDb();
      const b = req.body || {};
      if (!b.filename || !b.file_base64) {
        return res.status(400).json({ error: 'File media (filename & file_base64) wajib dikirim.' });
      }
      const meta = guessMediaMeta(b.filename) || {
        media_type: String(b.mime_type || '').startsWith('video/') ? 'video' : 'photo',
        mime_type: b.mime_type || 'application/octet-stream',
      };
      const rawB64 = String(b.file_base64).includes(',')
        ? String(b.file_base64).split(',')[1]
        : String(b.file_base64);
      const buf = Buffer.from(rawB64, 'base64');
      if (!buf.length) return res.status(400).json({ error: 'Isi file kosong.' });

      fs.mkdirSync(WA_MEDIA_DIR, { recursive: true });
      const safeName = path.basename(String(b.filename)).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storedName = `${Date.now()}_${safeName}`;
      fs.writeFileSync(path.join(WA_MEDIA_DIR, storedName), buf);
      const publicUrl = `/wa-media/${storedName}`;

      const info = db
        .prepare(`
          INSERT INTO media_assets (filename, stored_name, media_type, mime_type, size_bytes, source_channel, linked_date, sender, caption, public_url, tags)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          safeName,
          storedName,
          meta.media_type,
          b.mime_type || meta.mime_type,
          buf.length,
          b.source_channel || 'direct_upload',
          b.linked_date || new Date().toISOString().slice(0, 10),
          b.sender || req.user?.full_name || 'Tim Pabrik',
          b.caption || '',
          publicUrl,
          b.tags || `lapangan,${meta.media_type}`
        );
      const created = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'UPLOAD_MEDIA_ASSET',
        entity: 'media_assets',
        entity_id: created.id,
        details: `Unggah media ${created.media_type}: ${created.filename} (${Math.round(buf.length / 1024)} KB).`,
      });
      res.status(201).json({ item: created });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // =========================================================================
  // PEMBERDAYAAN SDM: Manajemen Staf (CRUD), Pemetaan Fungsi & Peran (RACI),
  // Kalender Kerja, Gantt Chart, Log Book Harian, & Sistem Test dan Ukur (TDU)
  // =========================================================================
  function parseFunctionsJson(str) {
    try {
      const arr = JSON.parse(str || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function computeTduGrade(teori, praktik, sikap) {
    const t = Math.max(0, Math.min(100, Number(teori || 0)));
    const p = Math.max(0, Math.min(100, Number(praktik || 0)));
    const s = Math.max(0, Math.min(100, Number(sikap || 0)));
    const total = round(t * 0.3 + p * 0.5 + s * 0.2, 1);
    const grade =
      total >= 85
        ? 'A — Kompeten Unggul'
        : total >= 75
        ? 'B — Kompeten'
        : total >= 60
        ? 'C — Perlu Pembinaan'
        : 'D — Belum Kompeten';
    const passStatus = total >= 75 ? 'Lulus' : 'Remedial';
    return { t, p, s, total, grade, passStatus };
  }

  const HR_SKILL_KEYS = [
    { key: 'skill_formulasi', avgKey: 'formulasi' },
    { key: 'skill_sop_air_panas', avgKey: 'sop_air_panas' },
    { key: 'skill_mesin', avgKey: 'mesin' },
    { key: 'skill_k3_listrik', avgKey: 'k3_listrik' },
    { key: 'skill_qc_yield', avgKey: 'qc_yield' },
    { key: 'skill_manajemen', avgKey: 'manajemen' },
  ];

  function parseSkillRelevance(rawJson, globalEnabled = 1) {
    let parsed = {};
    if (typeof rawJson === 'string' && rawJson.trim()) {
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        parsed = {};
      }
    } else if (rawJson && typeof rawJson === 'object') {
      parsed = rawJson;
    }
    const enabled = Number(globalEnabled ?? 1) !== 0;
    const out = {};
    for (const d of HR_SKILL_KEYS) {
      if (!enabled) {
        out[d.key] = false;
      } else {
        out[d.key] = parsed[d.key] === undefined ? true : Boolean(parsed[d.key]);
      }
    }
    return out;
  }

  function enrichHrProfile(p) {
    const enabled = Number(p.skill_assessment_enabled ?? 1) !== 0;
    const relevance = parseSkillRelevance(p.skill_relevance_json, enabled ? 1 : 0);
    const activeVals = enabled
      ? HR_SKILL_KEYS.filter((d) => relevance[d.key]).map((d) => Number(p[d.key] || 0))
      : [];
    const avgSkill = activeVals.length
      ? round(activeVals.reduce((s, v) => s + v, 0) / activeVals.length, 1)
      : null;
    return {
      ...p,
      functions: parseFunctionsJson(p.functions_json),
      skill_assessment_enabled: enabled ? 1 : 0,
      skill_relevance: relevance,
      relevant_skill_count: activeVals.length,
      has_relevant_skills: activeVals.length > 0,
      avg_skill: avgSkill,
    };
  }

  router.get('/hr', requireAuth, (req, res) => {
    const db = getDb();
    const canViewAll = hasCapability(req.user.role, 'view_all_hr');
    const meUname = String(req.user.username || '').toLowerCase();
    const meName = String(req.user.full_name || '').toLowerCase();
    const matchesMe = (val) => {
      const s = String(val || '').toLowerCase();
      return s === meUname || s === meName || (meName && s.includes(meName));
    };

    const allProfiles = db
      .prepare('SELECT * FROM hr_profiles WHERE COALESCE(active, 1) = 1 ORDER BY id ASC')
      .all()
      .map(enrichHrProfile);
    const profiles = canViewAll
      ? allProfiles
      : allProfiles.filter((p) => String(p.username || '').toLowerCase() === meUname || matchesMe(p.full_name));

    const allRoleMappings = db.prepare('SELECT * FROM hr_role_mappings ORDER BY id ASC').all();
    const roleMappings = canViewAll
      ? allRoleMappings
      : allRoleMappings.filter((m) => String(m.staff_username || '').toLowerCase() === meUname);

    const calendar = db.prepare('SELECT * FROM hr_work_calendar ORDER BY event_date ASC, id ASC LIMIT 250').all();
    const allGantt = db.prepare('SELECT * FROM hr_gantt_items ORDER BY start_date ASC, id ASC LIMIT 120').all();
    const gantt = canViewAll ? allGantt : allGantt.filter((g) => matchesMe(g.owner_name));

    const allLogbook = db.prepare('SELECT * FROM hr_logbook ORDER BY log_date DESC, id DESC LIMIT 150').all();
    const logbook = canViewAll ? allLogbook : allLogbook.filter((l) => matchesMe(l.staff_name));

    const allTdu = db.prepare('SELECT * FROM hr_tdu_assessments ORDER BY test_date DESC, id DESC LIMIT 150').all();
    const tdu = canViewAll ? allTdu : allTdu.filter((x) => matchesMe(x.staff_name));

    const allTrainings = db.prepare('SELECT * FROM hr_training_logs ORDER BY training_date DESC, id DESC LIMIT 100').all();
    const trainings = canViewAll ? allTrainings : allTrainings.filter((t) => matchesMe(t.trainee_name));

    const allAttendance = db.prepare('SELECT * FROM hr_attendance_notes ORDER BY log_date DESC, id DESC LIMIT 120').all();
    const attendance = canViewAll ? allAttendance : allAttendance.filter((a) => matchesMe(a.member_name));

    const totalTeam = profiles.length;
    const certifiedCount = profiles.filter((p) => p.certified_operator === 1).length;
    const assessedProfiles = profiles.filter((p) => p.avg_skill !== null);
    const teamAvgSkill = assessedProfiles.length
      ? round(assessedProfiles.reduce((s, p) => s + p.avg_skill, 0) / assessedProfiles.length, 1)
      : 0;
    const totalTrainingHours = round(trainings.reduce((s, t) => s + Number(t.duration_hours || 0), 0), 1);
    const tduPassCount = tdu.filter((x) => x.pass_status === 'Lulus').length;
    const tduAvgScore = tdu.length
      ? round(tdu.reduce((s, x) => s + Number(x.total_score || 0), 0) / tdu.length, 1)
      : 0;
    const ganttAvgProgress = gantt.length
      ? round(gantt.reduce((s, g) => s + Number(g.progress_pct || 0), 0) / gantt.length, 1)
      : 0;

    const domainAverages = {};
    for (const d of HR_SKILL_KEYS) {
      const relevantList = profiles.filter((p) => p.skill_assessment_enabled === 1 && p.skill_relevance?.[d.key]);
      domainAverages[d.avgKey] = relevantList.length
        ? round(relevantList.reduce((s, p) => s + Number(p[d.key] || 0), 0) / relevantList.length, 1)
        : 0;
    }

    res.json({
      scope: canViewAll ? 'all_staff' : 'own_only',
      kpi: {
        total_team: totalTeam,
        assessed_team_count: assessedProfiles.length,
        certified_count: certifiedCount,
        certified_pct: totalTeam ? round((certifiedCount / totalTeam) * 100, 1) : 0,
        team_avg_skill: teamAvgSkill,
        total_training_hours: totalTrainingHours,
        trainings_count: trainings.length,
        attendance_count: attendance.length,
        role_mappings_count: roleMappings.length,
        calendar_count: calendar.length,
        gantt_count: gantt.length,
        gantt_avg_progress: ganttAvgProgress,
        logbook_count: logbook.length,
        tdu_count: tdu.length,
        tdu_pass_count: tduPassCount,
        tdu_pass_rate_pct: tdu.length ? round((tduPassCount / tdu.length) * 100, 1) : 0,
        tdu_avg_score: tduAvgScore,
      },
      domain_averages: domainAverages,
      profiles,
      role_mappings: roleMappings,
      calendar,
      gantt,
      logbook,
      tdu,
      trainings,
      attendance,
    });
  });

  // CREATE new staff profile (dynamic — not hardcoded!)
  router.post('/hr/profiles', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.full_name || !String(b.full_name).trim()) {
      return res.status(400).json({ error: 'Nama lengkap staf wajib diisi.' });
    }
    const rawSlug = String(b.username || b.full_name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);
    if (!rawSlug) return res.status(400).json({ error: 'Username staf tidak valid.' });
    let uname = rawSlug;
    let suffix = 2;
    while (db.prepare('SELECT id FROM hr_profiles WHERE username = ?').get(uname)) {
      uname = `${rawSlug}_${suffix++}`;
    }

    const clampSkill = (val, fallback = 60) => {
      if (val === undefined || val === null || val === '') return fallback;
      return Math.max(0, Math.min(100, Math.round(Number(val))));
    };
    const functionsArr = Array.isArray(b.functions)
      ? b.functions.map((s) => String(s).trim()).filter(Boolean)
      : typeof b.functions === 'string'
      ? b.functions.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const assessmentEnabled = b.skill_assessment_enabled === undefined ? 1 : b.skill_assessment_enabled ? 1 : 0;
    const relevanceObj = parseSkillRelevance(b.skill_relevance || b.skill_relevance_json, assessmentEnabled);

    db.prepare(`
      INSERT INTO hr_profiles (
        username, full_name, role_title, department, phone, join_date,
        functions_json, role_responsibilities, employment_stage, career_target,
        certified_operator, skill_formulasi, skill_sop_air_panas, skill_mesin,
        skill_k3_listrik, skill_qc_yield, skill_manajemen, mentor_name, empowerment_notes,
        skill_assessment_enabled, skill_relevance_json, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      uname,
      String(b.full_name).trim(),
      String(b.role_title || 'Staf Pabrik').trim(),
      String(b.department || 'Produksi & QC').trim(),
      String(b.phone || '').trim(),
      b.join_date || new Date().toISOString().slice(0, 10),
      JSON.stringify(functionsArr),
      String(b.role_responsibilities || '').trim(),
      String(b.employment_stage || 'Aktif').trim(),
      String(b.career_target || '').trim(),
      b.certified_operator ? 1 : 0,
      clampSkill(b.skill_formulasi, 60),
      clampSkill(b.skill_sop_air_panas, 60),
      clampSkill(b.skill_mesin, 60),
      clampSkill(b.skill_k3_listrik, 60),
      clampSkill(b.skill_qc_yield, 60),
      clampSkill(b.skill_manajemen, 60),
      String(b.mentor_name || req.user?.full_name || 'Theo').trim(),
      String(b.empowerment_notes || '').trim(),
      assessmentEnabled,
      JSON.stringify(relevanceObj)
    );
    const created = db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname);
    recordAudit(db, req, {
      action: 'CREATE_HR_PROFILE',
      entity: 'hr_profiles',
      entity_id: uname,
      details: `Menambahkan staf SDM baru: ${created.full_name} (${created.role_title} — ${created.department}).`,
    });
    res.status(201).json({ profile: enrichHrProfile(created) });
  });

  router.patch('/hr/profiles/:username', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const uname = String(req.params.username).toLowerCase();
    const existing = db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname);
    if (!existing) return res.status(404).json({ error: 'Profil SDM tidak ditemukan.' });
    const b = req.body || {};
    const clampSkill = (val, fallback) => {
      if (val === undefined || val === null || val === '') return fallback;
      return Math.max(0, Math.min(100, Math.round(Number(val))));
    };
    const nextFunctionsJson =
      b.functions !== undefined
        ? JSON.stringify(
            Array.isArray(b.functions)
              ? b.functions.map((s) => String(s).trim()).filter(Boolean)
              : String(b.functions)
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
          )
        : existing.functions_json;

    const nextAssessmentEnabled =
      b.skill_assessment_enabled !== undefined
        ? b.skill_assessment_enabled
          ? 1
          : 0
        : Number(existing.skill_assessment_enabled ?? 1);
    const nextRelevanceJson =
      b.skill_relevance !== undefined || b.skill_relevance_json !== undefined
        ? JSON.stringify(parseSkillRelevance(b.skill_relevance ?? b.skill_relevance_json, nextAssessmentEnabled))
        : existing.skill_relevance_json || '{}';

    db.prepare(`
      UPDATE hr_profiles
      SET full_name = ?,
          role_title = ?,
          department = ?,
          phone = ?,
          join_date = ?,
          functions_json = ?,
          role_responsibilities = ?,
          employment_stage = ?,
          career_target = ?,
          certified_operator = ?,
          skill_formulasi = ?,
          skill_sop_air_panas = ?,
          skill_mesin = ?,
          skill_k3_listrik = ?,
          skill_qc_yield = ?,
          skill_manajemen = ?,
          mentor_name = ?,
          empowerment_notes = ?,
          skill_assessment_enabled = ?,
          skill_relevance_json = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE username = ?
    `).run(
      b.full_name !== undefined ? String(b.full_name).trim() : existing.full_name,
      b.role_title ?? existing.role_title,
      b.department ?? existing.department,
      b.phone ?? existing.phone,
      b.join_date ?? existing.join_date,
      nextFunctionsJson,
      b.role_responsibilities ?? existing.role_responsibilities,
      b.employment_stage ?? existing.employment_stage,
      b.career_target ?? existing.career_target,
      b.certified_operator !== undefined ? (b.certified_operator ? 1 : 0) : existing.certified_operator,
      clampSkill(b.skill_formulasi, existing.skill_formulasi),
      clampSkill(b.skill_sop_air_panas, existing.skill_sop_air_panas),
      clampSkill(b.skill_mesin, existing.skill_mesin),
      clampSkill(b.skill_k3_listrik, existing.skill_k3_listrik),
      clampSkill(b.skill_qc_yield, existing.skill_qc_yield),
      clampSkill(b.skill_manajemen, existing.skill_manajemen),
      b.mentor_name ?? existing.mentor_name,
      b.empowerment_notes ?? existing.empowerment_notes,
      nextAssessmentEnabled,
      nextRelevanceJson,
      uname
    );
    const updated = db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname);
    recordAudit(db, req, {
      action: 'UPDATE_HR_PROFILE',
      entity: 'hr_profiles',
      entity_id: uname,
      details: `Pembaruan data & kompetensi SDM ${updated.full_name} (${updated.role_title}).`,
    });
    res.json({ profile: enrichHrProfile(updated) });
  });

  router.delete('/hr/profiles/:username', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const uname = String(req.params.username).toLowerCase();
    const existing = db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname);
    if (!existing) return res.status(404).json({ error: 'Profil SDM tidak ditemukan.' });
    db.prepare('DELETE FROM hr_profiles WHERE username = ?').run(uname);
    db.prepare('DELETE FROM hr_role_mappings WHERE staff_username = ?').run(uname);
    recordAudit(db, req, {
      action: 'DELETE_HR_PROFILE',
      entity: 'hr_profiles',
      entity_id: uname,
      details: `Menghapus data staf SDM: ${existing.full_name}.`,
    });
    res.json({ deleted: true, username: uname });
  });

  // ROLE & FUNCTION MAPPING (Pemetaan Fungsi & Peran RACI)
  router.post('/hr/role-mappings', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.staff_username || !b.function_area || !b.responsibility) {
      return res.status(400).json({ error: 'Staf, bidang fungsi, dan uraian tanggung jawab wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO hr_role_mappings (staff_username, function_area, role_level, responsibility, primary_kpi)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        String(b.staff_username).trim().toLowerCase(),
        String(b.function_area).trim(),
        String(b.role_level || 'R — Pelaksana Utama (Responsible)').trim(),
        String(b.responsibility).trim(),
        String(b.primary_kpi || '').trim()
      );
    const created = db.prepare('SELECT * FROM hr_role_mappings WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_ROLE_MAPPING',
      entity: 'hr_role_mappings',
      entity_id: created.id,
      details: `Pemetaan peran ${created.staff_username} → ${created.function_area} (${created.role_level}).`,
    });
    res.status(201).json({ mapping: created });
  });

  router.patch('/hr/role-mappings/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_role_mappings WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Pemetaan peran tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE hr_role_mappings
      SET staff_username = ?, function_area = ?, role_level = ?, responsibility = ?, primary_kpi = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.staff_username ? String(b.staff_username).trim().toLowerCase() : existing.staff_username,
      b.function_area ?? existing.function_area,
      b.role_level ?? existing.role_level,
      b.responsibility ?? existing.responsibility,
      b.primary_kpi ?? existing.primary_kpi,
      id
    );
    const updated = db.prepare('SELECT * FROM hr_role_mappings WHERE id = ?').get(id);
    res.json({ mapping: updated });
  });

  router.delete('/hr/role-mappings/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_role_mappings WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Pemetaan peran tidak ditemukan.' });
    db.prepare('DELETE FROM hr_role_mappings WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // WORK CALENDAR (Kalender Kerja SDM)
  router.post('/hr/calendar', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.event_date || !b.title) {
      return res.status(400).json({ error: 'Tanggal dan judul agenda kalender kerja wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO hr_work_calendar (event_date, end_date, title, event_type, assigned_staff, shift, status, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.event_date,
        b.end_date || b.event_date,
        String(b.title).trim(),
        b.event_type || 'Shift Produksi',
        String(b.assigned_staff || '').trim(),
        b.shift || 'Pagi',
        b.status || 'Terjadwal',
        b.notes || '',
        req.user?.full_name || 'Theo'
      );
    const created = db.prepare('SELECT * FROM hr_work_calendar WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_CALENDAR',
      entity: 'hr_work_calendar',
      entity_id: created.id,
      details: `Agenda kalender kerja (${created.event_date}): ${created.title}.`,
    });
    res.status(201).json({ event: created });
  });

  router.patch('/hr/calendar/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_work_calendar WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Agenda kalender tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE hr_work_calendar
      SET event_date = ?, end_date = ?, title = ?, event_type = ?, assigned_staff = ?, shift = ?, status = ?, notes = ?
      WHERE id = ?
    `).run(
      b.event_date ?? existing.event_date,
      b.end_date ?? existing.end_date,
      b.title ?? existing.title,
      b.event_type ?? existing.event_type,
      b.assigned_staff ?? existing.assigned_staff,
      b.shift ?? existing.shift,
      b.status ?? existing.status,
      b.notes ?? existing.notes,
      id
    );
    res.json({ event: db.prepare('SELECT * FROM hr_work_calendar WHERE id = ?').get(id) });
  });

  router.delete('/hr/calendar/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM hr_work_calendar WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // GANTT CHART (Program Pemberdayaan & Proyek SDM)
  router.post('/hr/gantt', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.title || !b.start_date || !b.end_date) {
      return res.status(400).json({ error: 'Judul program, tanggal mulai, dan tanggal selesai wajib diisi.' });
    }
    const prog = Math.max(0, Math.min(100, Math.round(Number(b.progress_pct || 0))));
    const status = b.status || (prog >= 100 ? 'Selesai' : prog > 0 ? 'Berjalan' : 'Rencana');
    const info = db
      .prepare(`
        INSERT INTO hr_gantt_items (title, category, owner_name, start_date, end_date, progress_pct, status, milestone, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(b.title).trim(),
        b.category || 'Program TDU',
        String(b.owner_name || req.user?.full_name || 'Theo').trim(),
        b.start_date,
        b.end_date,
        prog,
        status,
        b.milestone ? 1 : 0,
        b.notes || '',
        req.user?.full_name || 'Theo'
      );
    const created = db.prepare('SELECT * FROM hr_gantt_items WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_GANTT',
      entity: 'hr_gantt_items',
      entity_id: created.id,
      details: `Gantt SDM: ${created.title} (${created.start_date} s.d. ${created.end_date}, ${created.progress_pct}%).`,
    });
    res.status(201).json({ item: created });
  });

  router.patch('/hr/gantt/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_gantt_items WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Item Gantt tidak ditemukan.' });
    const b = req.body || {};
    const prog =
      b.progress_pct !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(b.progress_pct))))
        : existing.progress_pct;
    const status = b.status ?? (prog >= 100 ? 'Selesai' : existing.status);
    db.prepare(`
      UPDATE hr_gantt_items
      SET title = ?, category = ?, owner_name = ?, start_date = ?, end_date = ?,
          progress_pct = ?, status = ?, milestone = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.title ?? existing.title,
      b.category ?? existing.category,
      b.owner_name ?? existing.owner_name,
      b.start_date ?? existing.start_date,
      b.end_date ?? existing.end_date,
      prog,
      status,
      b.milestone !== undefined ? (b.milestone ? 1 : 0) : existing.milestone,
      b.notes ?? existing.notes,
      id
    );
    res.json({ item: db.prepare('SELECT * FROM hr_gantt_items WHERE id = ?').get(id) });
  });

  router.delete('/hr/gantt/:id', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM hr_gantt_items WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // LOG BOOK HARIAN SDM
  router.post('/hr/logbook', requireAuth, (req, res) => {
    const db = getDb();
    const b = req.body || {};
    const effectiveStaffName = hasCapability(req.user.role, 'manage_hr_tdu')
      ? String(b.staff_name || req.user.full_name || '').trim()
      : String(req.user.full_name || b.staff_name || '').trim();
    if (!effectiveStaffName || !b.summary) {
      return res.status(400).json({ error: 'Nama staf dan ringkasan aktivitas log book wajib diisi.' });
    }
    const rating = Math.max(1, Math.min(5, Math.round(Number(b.rating_1_5 || 4))));
    const info = db
      .prepare(`
        INSERT INTO hr_logbook (log_date, staff_name, shift, activity_type, summary, output_achieved, issue_notes, supervisor_signoff, rating_1_5, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.log_date || new Date().toISOString().slice(0, 10),
        effectiveStaffName,
        b.shift || 'Pagi',
        b.activity_type || 'Operasional',
        String(b.summary).trim(),
        b.output_achieved || '',
        b.issue_notes || '',
        b.supervisor_signoff || '',
        rating,
        req.user?.full_name || 'Theo'
      );
    const created = db.prepare('SELECT * FROM hr_logbook WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_LOGBOOK',
      entity: 'hr_logbook',
      entity_id: created.id,
      details: `Log Book SDM (${created.log_date}) ${created.staff_name}: ${created.summary.slice(0, 70)}.`,
    });
    res.status(201).json({ entry: created });
  });

  router.patch('/hr/logbook/:id', requireCapability('manage_hr_tdu'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_logbook WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Catatan Log Book tidak ditemukan.' });
    const b = req.body || {};
    const rating =
      b.rating_1_5 !== undefined ? Math.max(1, Math.min(5, Math.round(Number(b.rating_1_5)))) : existing.rating_1_5;
    db.prepare(`
      UPDATE hr_logbook
      SET log_date = ?, staff_name = ?, shift = ?, activity_type = ?, summary = ?,
          output_achieved = ?, issue_notes = ?, supervisor_signoff = ?, rating_1_5 = ?
      WHERE id = ?
    `).run(
      b.log_date ?? existing.log_date,
      b.staff_name ?? existing.staff_name,
      b.shift ?? existing.shift,
      b.activity_type ?? existing.activity_type,
      b.summary ?? existing.summary,
      b.output_achieved ?? existing.output_achieved,
      b.issue_notes ?? existing.issue_notes,
      b.supervisor_signoff ?? existing.supervisor_signoff,
      rating,
      id
    );
    res.json({ entry: db.prepare('SELECT * FROM hr_logbook WHERE id = ?').get(id) });
  });

  router.delete('/hr/logbook/:id', requireCapability('manage_hr_tdu'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM hr_logbook WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // SISTEM TEST DAN UKUR (TDU) SDM
  router.post('/hr/tdu', requireCapability('manage_hr_tdu'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.staff_name || !b.test_title) {
      return res.status(400).json({ error: 'Nama staf dan judul evaluasi TDU wajib diisi.' });
    }
    const { t, p, s, total, grade, passStatus } = computeTduGrade(b.score_teori, b.score_praktik, b.score_sikap);
    const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM hr_tdu_assessments').get().cnt;
    const testCode = b.test_code || `TDU-2026-${String(cnt + 1).padStart(3, '0')}`;
    const info = db
      .prepare(`
        INSERT INTO hr_tdu_assessments (
          test_date, staff_name, test_code, test_title, category, evaluator_name,
          score_teori, score_praktik, score_sikap, total_score, grade, pass_status,
          target_metric, actual_metric, feedback_notes, follow_up_plan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.test_date || new Date().toISOString().slice(0, 10),
        String(b.staff_name).trim(),
        testCode,
        String(b.test_title).trim(),
        b.category || 'Praktik Mesin Pelet',
        b.evaluator_name || req.user?.full_name || 'Dion',
        t,
        p,
        s,
        total,
        grade,
        b.pass_status || passStatus,
        b.target_metric || '',
        b.actual_metric || '',
        b.feedback_notes || '',
        b.follow_up_plan || ''
      );

    // Optional: auto-sync TDU score to matching competency skill on hr_profiles
    if (b.sync_to_profile) {
      const cat = String(b.category || '').toLowerCase();
      const col = cat.includes('formulasi') || cat.includes('nutrisi')
        ? 'skill_formulasi'
        : cat.includes('air panas') || cat.includes('sop')
        ? 'skill_sop_air_panas'
        : cat.includes('mesin')
        ? 'skill_mesin'
        : cat.includes('k3') || cat.includes('listrik')
        ? 'skill_k3_listrik'
        : cat.includes('qc') || cat.includes('kadar air')
        ? 'skill_qc_yield'
        : 'skill_manajemen';
      db.prepare(`UPDATE hr_profiles SET ${col} = ?, updated_at = CURRENT_TIMESTAMP WHERE LOWER(full_name) = LOWER(?)`).run(
        Math.round(total),
        String(b.staff_name).trim()
      );
    }

    const created = db.prepare('SELECT * FROM hr_tdu_assessments WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_TDU',
      entity: 'hr_tdu_assessments',
      entity_id: created.test_code,
      details: `TDU ${created.test_code} (${created.staff_name}): skor ${created.total_score} (${created.grade}, ${created.pass_status}).`,
    });
    res.status(201).json({ assessment: created });
  });

  router.patch('/hr/tdu/:id', requireCapability('manage_hr_tdu'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM hr_tdu_assessments WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Data TDU tidak ditemukan.' });
    const b = req.body || {};
    const { t, p, s, total, grade, passStatus } = computeTduGrade(
      b.score_teori ?? existing.score_teori,
      b.score_praktik ?? existing.score_praktik,
      b.score_sikap ?? existing.score_sikap
    );
    db.prepare(`
      UPDATE hr_tdu_assessments
      SET test_date = ?, staff_name = ?, test_title = ?, category = ?, evaluator_name = ?,
          score_teori = ?, score_praktik = ?, score_sikap = ?, total_score = ?, grade = ?, pass_status = ?,
          target_metric = ?, actual_metric = ?, feedback_notes = ?, follow_up_plan = ?
      WHERE id = ?
    `).run(
      b.test_date ?? existing.test_date,
      b.staff_name ?? existing.staff_name,
      b.test_title ?? existing.test_title,
      b.category ?? existing.category,
      b.evaluator_name ?? existing.evaluator_name,
      t,
      p,
      s,
      total,
      grade,
      b.pass_status ?? passStatus,
      b.target_metric ?? existing.target_metric,
      b.actual_metric ?? existing.actual_metric,
      b.feedback_notes ?? existing.feedback_notes,
      b.follow_up_plan ?? existing.follow_up_plan,
      id
    );
    res.json({ assessment: db.prepare('SELECT * FROM hr_tdu_assessments WHERE id = ?').get(id) });
  });

  router.delete('/hr/tdu/:id', requireCapability('manage_hr_tdu'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM hr_tdu_assessments WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  router.post('/hr/trainings', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.trainee_name || !b.topic) {
      return res.status(400).json({ error: 'Nama peserta dan topik pelatihan wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO hr_training_logs (training_date, trainee_name, topic, skill_domain, trainer_name, duration_hours, score, outcome, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.training_date || new Date().toISOString().slice(0, 10),
        String(b.trainee_name).trim(),
        String(b.topic).trim(),
        b.skill_domain || 'SOP & Teknis',
        b.trainer_name || req.user?.full_name || 'Dion',
        Number(b.duration_hours || 2),
        Number(b.score || 80),
        b.outcome || 'Lulus',
        b.notes || ''
      );
    const created = db.prepare('SELECT * FROM hr_training_logs WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_TRAINING',
      entity: 'hr_training_logs',
      entity_id: created.id,
      details: `Pelatihan SDM: ${created.trainee_name} — ${created.topic} (${created.duration_hours} jam, skor ${created.score}).`,
    });
    res.status(201).json({ training: created });
  });

  router.post('/hr/attendance', requireCapability('manage_hr'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.member_name || !b.status) {
      return res.status(400).json({ error: 'Nama personel dan status kehadiran wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO hr_attendance_notes (log_date, member_name, status, shift, overtime_hours, source, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        b.log_date || new Date().toISOString().slice(0, 10),
        String(b.member_name).trim(),
        String(b.status).trim(),
        b.shift || 'Pagi',
        Number(b.overtime_hours || 0),
        b.source || 'manual',
        b.notes || ''
      );
    const created = db.prepare('SELECT * FROM hr_attendance_notes WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_HR_ATTENDANCE',
      entity: 'hr_attendance_notes',
      entity_id: created.id,
      details: `Kehadiran SDM (${created.log_date}): ${created.member_name} — ${created.status}.`,
    });
    res.status(201).json({ attendance: created });
  });

  // =========================================================================
  // ANALISIS AI FOLDER GOOGLE DRIVE (Organisasi Data & Dampak Proses Pabrik)
  // =========================================================================
  router.post('/ai/gdrive-analyze', requireCapability('manage_dynamic_schemas'), async (req, res) => {
    try {
      const db = getDb();
      const body = req.body || {};
      const report = await analyzeGoogleDriveFolder(db, {
        apiKey: body.api_key || '',
        provider: body.provider || 'gemini',
      });
      recordAudit(db, req, {
        action: 'AI_GDRIVE_ANALYZE',
        entity: 'gdrive_files',
        entity_id: String(report.total_files),
        details: `Analisis AI Folder GDrive: ${report.total_files} file diorganisasi ke ${report.taxonomy.length} klaster (${report.version_sprawl.length} duplikasi versi, ${report.recommendations.length} rekomendasi).`,
      });
      res.json(report);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // =========================================================================
  // DISTRIBUSI & UNDUH APLIKASI ANDROID (.APK) — PUBLIK UNTUK TIM LAPANGAN
  // =========================================================================
  const apkHashCache = new Map();

  function getApkHash(filePath, stat) {
    const cacheKey = `${filePath}:${stat.size}:${stat.mtimeMs}`;
    if (apkHashCache.has(cacheKey)) return apkHashCache.get(cacheKey);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
    apkHashCache.set(cacheKey, hash);
    return hash;
  }

  function resolveAndroidApkCatalog() {
    const releasesDir = path.join(__dirname, '..', '..', 'releases');
    const flutterOutDir = path.join(__dirname, '..', '..', '..', 'android', 'build', 'app', 'outputs', 'flutter-apk');

    const candidates = [
      {
        id: 'arm64',
        label: 'Android Modern 64-bit (Rekomendasi — 99% HP Android)',
        arch: 'arm64-v8a',
        recommended: true,
        downloadName: 'MARTEN-KPG-v1.9.0-arm64.apk',
        paths: [
          path.join(releasesDir, 'MARTEN-KPG-v1.9.0-arm64.apk'),
          path.join(flutterOutDir, 'app-arm64-v8a-release.apk'),
        ],
      },
      {
        id: 'armv7',
        label: 'Android Lama 32-bit (HP Android keluaran lama)',
        arch: 'armeabi-v7a',
        recommended: false,
        downloadName: 'MARTEN-KPG-v1.9.0-armv7.apk',
        paths: [
          path.join(releasesDir, 'MARTEN-KPG-v1.9.0-armv7.apk'),
          path.join(flutterOutDir, 'app-armeabi-v7a-release.apk'),
        ],
      },
      {
        id: 'universal',
        label: 'Android Universal (Semua Prosesor)',
        arch: 'universal',
        recommended: false,
        downloadName: 'MARTEN-KPG-v1.9.0-universal.apk',
        paths: [
          path.join(releasesDir, 'MARTEN-KPG-v1.9.0-universal.apk'),
          path.join(flutterOutDir, 'app-release.apk'),
        ],
      },
    ];

    const available = [];
    for (const c of candidates) {
      const foundPath = c.paths.find((p) => fs.existsSync(p));
      if (!foundPath) continue;
      const stat = fs.statSync(foundPath);
      available.push({
        id: c.id,
        label: c.label,
        arch: c.arch,
        recommended: c.recommended,
        filename: c.downloadName,
        filePath: foundPath,
        size_bytes: stat.size,
        size_mb: Number((stat.size / (1024 * 1024)).toFixed(1)),
        updated_at: stat.mtime.toISOString(),
        sha256: getApkHash(foundPath, stat),
        download_url: `/api/downloads/android-apk?variant=${c.id}`,
      });
    }

    // If arm64 wasn't built yet, mark first available as recommended
    if (available.length > 0 && !available.some((a) => a.recommended)) {
      available[0].recommended = true;
    }
    return available;
  }

  router.get('/downloads/android-info', (_req, res) => {
    const files = resolveAndroidApkCatalog().map(({ filePath, ...pub }) => pub);
    res.json({
      app_name: 'MARTEN KPG — Pabrik Pakan (Android)',
      version: '1.9.0',
      package_id: 'com.kpg.marten_kpg_android',
      min_android: 'Android 6.0 (Marshmallow / API 23+)',
      default_server: process.env.PUBLIC_URL || 'https://kpg.saprapor.com',
      available: files.length > 0,
      files,
    });
  });

  router.get('/downloads/android-apk', (req, res) => {
    const files = resolveAndroidApkCatalog();
    if (!files.length) {
      return res.status(404).json({
        error: 'File APK Android belum tersedia di server. Jalankan flutter build apk --release terlebih dahulu.',
      });
    }
    const requested = String(req.query.variant || '').toLowerCase();
    const chosen =
      files.find((f) => f.id === requested) ||
      files.find((f) => f.recommended) ||
      files[0];

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${chosen.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(chosen.filePath);
  });

  // ---------------------------------------------------------------------------
  // GDRIVE ROOT 23-SUBFOLDER FULL SCAN (Proyek Marten - Pakan Babi KPG)
  // ---------------------------------------------------------------------------
  router.post('/integrations/gdrive/refresh-root', requireCapability('sync_gdrive'), async (req, res) => {
    try {
      const db = getDb();
      const allowLive = req.body?.allow_live !== false;
      const result = await refreshRootDriveFolder(db, { allowLive });
      recordAudit(db, req, {
        action: 'REFRESH_GDRIVE_ROOT',
        entity: 'gdrive_files',
        entity_id: result.root_folder_id,
        details: `Scan 23 subfolder (${result.total_scanned} item via ${result.transport})`,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // KERANGKA SISTEM BISNIS MARTEN (23 SUBFOLDER GDRIVE)
  // ---------------------------------------------------------------------------
  router.get('/framework', requireCapability('view_framework'), (_req, res) => {
    const db = getDb();
    res.json(getBusinessFrameworkSummary(db));
  });

  router.post('/framework/landed-cost', requireCapability('view_framework'), (req, res) => {
    res.json(calculateLandedCost(req.body || {}));
  });

  router.post('/framework/pig-weight', requireCapability('view_framework'), (req, res) => {
    res.json(calculatePigWeightAndFeeding(req.body || {}));
  });

  // QMS NCR & CAPA CRUD (SOP-MTU-05/06/07)
  router.post('/framework/ncr', requireCapability('manage_framework_qms'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    const description = String(b.description || '').trim();
    if (!description) {
      return res.status(400).json({ error: 'Deskripsi ketidaksesuaian (NCR) wajib diisi.' });
    }
    const today = new Date().toISOString().slice(0, 10);
    const ncrNumber =
      String(b.ncr_number || '').trim() ||
      `NCR-${today.replace(/-/g, '')}-${String(Math.floor(Math.random() * 900) + 100)}`;
    const info = db
      .prepare(`
        INSERT INTO qms_ncr_capa (
          ncr_number, report_date, source_type, batch_code, machine_code, severity,
          description, root_cause, disposition, capa_action, pic_name, due_date, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        ncrNumber,
        b.report_date || today,
        b.source_type || 'Produksi',
        b.batch_code || '',
        b.machine_code || '',
        b.severity || 'Sedang',
        description,
        b.root_cause || '',
        b.disposition || 'Rework',
        b.capa_action || '',
        b.pic_name || req.user.full_name,
        b.due_date || addDays(today, 7),
        b.status || 'Terbuka',
        req.user.full_name
      );
    const created = db.prepare('SELECT * FROM qms_ncr_capa WHERE id = ?').get(info.lastInsertRowid);
    recordAudit(db, req, {
      action: 'CREATE_NCR',
      entity: 'qms_ncr_capa',
      entity_id: ncrNumber,
      details: description.slice(0, 140),
    });
    res.status(201).json({ ncr: created });
  });

  router.patch('/framework/ncr/:id', requireCapability('manage_framework_qms'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM qms_ncr_capa WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Tiket NCR tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE qms_ncr_capa
      SET severity = ?, description = ?, root_cause = ?, disposition = ?, capa_action = ?,
          pic_name = ?, due_date = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.severity ?? existing.severity,
      b.description ?? existing.description,
      b.root_cause ?? existing.root_cause,
      b.disposition ?? existing.disposition,
      b.capa_action ?? existing.capa_action,
      b.pic_name ?? existing.pic_name,
      b.due_date ?? existing.due_date,
      b.status ?? existing.status,
      id
    );
    const updated = db.prepare('SELECT * FROM qms_ncr_capa WHERE id = ?').get(id);
    res.json({ ncr: updated });
  });

  router.delete('/framework/ncr/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('DELETE FROM qms_ncr_capa WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  // Farm PoC Trials CRUD (02_TDU_Ternak / PoC_Marten_v7)
  router.post('/framework/poc-trials', requireCapability('manage_framework_strategic'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    const kandang = String(b.kandang_name || '').trim();
    const feedType = String(b.feed_type || '').trim();
    if (!kandang || !feedType) {
      return res.status(400).json({ error: 'Nama kandang dan jenis pakan uji wajib diisi.' });
    }
    const today = new Date().toISOString().slice(0, 10);
    const trialCode =
      String(b.trial_code || '').trim() ||
      `POC-${today.replace(/-/g, '').slice(2)}-${String(Math.floor(Math.random() * 90) + 10)}`;
    const days = Math.max(1, Number(b.observation_days || 10));
    const w0 = Number(b.initial_weight_kg || 0);
    const w1 = Number(b.current_weight_kg || w0);
    const intake = Number(b.intake_g_per_day || 2000);
    const adg =
      b.adg_g_per_day !== undefined && b.adg_g_per_day !== ''
        ? Number(b.adg_g_per_day)
        : Math.round((((w1 - w0) * 1000) / days) * 10) / 10;
    const fcr =
      b.fcr !== undefined && b.fcr !== ''
        ? Number(b.fcr)
        : adg > 0
          ? Math.round((intake / adg) * 100) / 100
          : 0;

    const info = db
      .prepare(`
        INSERT INTO farm_poc_trials (
          trial_code, kandang_name, feed_type, phase, pig_count, start_date, observation_days,
          initial_weight_kg, current_weight_kg, intake_g_per_day, adg_g_per_day, fcr,
          target_adg_g, target_fcr, status, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        trialCode,
        kandang,
        feedType,
        b.phase || 'Grower',
        Number(b.pig_count || 1),
        b.start_date || today,
        days,
        w0,
        w1,
        intake,
        adg,
        fcr,
        Number(b.target_adg_g || 450),
        Number(b.target_fcr || 2.5),
        b.status || 'Berjalan',
        b.notes || '',
        req.user.full_name
      );
    const created = db.prepare('SELECT * FROM farm_poc_trials WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ trial: created });
  });

  router.patch('/framework/poc-trials/:id', requireCapability('manage_framework_strategic'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM farm_poc_trials WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Data PoC kandang tidak ditemukan.' });
    const b = req.body || {};
    const days = Math.max(1, Number(b.observation_days ?? existing.observation_days));
    const w0 = Number(b.initial_weight_kg ?? existing.initial_weight_kg);
    const w1 = Number(b.current_weight_kg ?? existing.current_weight_kg);
    const intake = Number(b.intake_g_per_day ?? existing.intake_g_per_day);
    const adg =
      b.adg_g_per_day !== undefined
        ? Number(b.adg_g_per_day)
        : Math.round((((w1 - w0) * 1000) / days) * 10) / 10;
    const fcr =
      b.fcr !== undefined
        ? Number(b.fcr)
        : adg > 0
          ? Math.round((intake / adg) * 100) / 100
          : existing.fcr;
    db.prepare(`
      UPDATE farm_poc_trials
      SET observation_days = ?, initial_weight_kg = ?, current_weight_kg = ?, intake_g_per_day = ?,
          adg_g_per_day = ?, fcr = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(days, w0, w1, intake, adg, fcr, b.status ?? existing.status, b.notes ?? existing.notes, id);
    const updated = db.prepare('SELECT * FROM farm_poc_trials WHERE id = ?').get(id);
    res.json({ trial: updated });
  });

  router.delete('/framework/poc-trials/:id', requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'), (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM farm_poc_trials WHERE id = ?').run(Number(req.params.id));
    res.json({ deleted: true });
  });

  // Business Risks CRUD (Lampiran_Pakan_Babi_2027_v1)
  router.post('/framework/risks', requireCapability('manage_framework_strategic'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!String(b.title || '').trim() || !String(b.mitigation || '').trim()) {
      return res.status(400).json({ error: 'Judul risiko dan rencana mitigasi wajib diisi.' });
    }
    const maxNo = db.prepare('SELECT COALESCE(MAX(risk_no), 0) AS m FROM business_risks').get().m;
    const likelihood = Math.min(5, Math.max(1, Number(b.likelihood || 3)));
    const impact = Math.min(5, Math.max(1, Number(b.impact || 4)));
    const score = likelihood * impact;
    const info = db
      .prepare(`
        INSERT INTO business_risks (risk_no, title, category, likelihood, impact, score, mitigation, pic_name, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        maxNo + 1,
        String(b.title).trim(),
        b.category || 'Operasional',
        likelihood,
        impact,
        score,
        String(b.mitigation).trim(),
        b.pic_name || req.user.full_name,
        b.status || 'Aktif'
      );
    const created = db.prepare('SELECT * FROM business_risks WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ risk: created });
  });

  router.patch('/framework/risks/:id', requireCapability('manage_framework_strategic'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM business_risks WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Risiko tidak ditemukan.' });
    const b = req.body || {};
    const likelihood = Math.min(5, Math.max(1, Number(b.likelihood ?? existing.likelihood)));
    const impact = Math.min(5, Math.max(1, Number(b.impact ?? existing.impact)));
    const score = likelihood * impact;
    db.prepare(`
      UPDATE business_risks
      SET likelihood = ?, impact = ?, score = ?, mitigation = ?, pic_name = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      likelihood,
      impact,
      score,
      b.mitigation ?? existing.mitigation,
      b.pic_name ?? existing.pic_name,
      b.status ?? existing.status,
      id
    );
    res.json({ risk: db.prepare('SELECT * FROM business_risks WHERE id = ?').get(id) });
  });

  // Strategic Vendors CRUD
  router.post('/framework/vendors', requireCapability('manage_framework_vendors'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!String(b.vendor_name || '').trim()) {
      return res.status(400).json({ error: 'Nama vendor wajib diisi.' });
    }
    const info = db
      .prepare(`
        INSERT INTO strategic_vendors (vendor_name, category, offer_notes, status, next_step, contact_info, source_folder)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(b.vendor_name).trim(),
        b.category || 'Bahan Baku',
        b.offer_notes || '',
        b.status || 'Aktif',
        b.next_step || '',
        b.contact_info || '',
        b.source_folder || '04_Supply_Chain'
      );
    res.status(201).json({ vendor: db.prepare('SELECT * FROM strategic_vendors WHERE id = ?').get(info.lastInsertRowid) });
  });

  router.patch('/framework/vendors/:id', requireCapability('manage_framework_vendors'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM strategic_vendors WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Vendor tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE strategic_vendors
      SET offer_notes = ?, status = ?, next_step = ?, contact_info = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.offer_notes ?? existing.offer_notes,
      b.status ?? existing.status,
      b.next_step ?? existing.next_step,
      b.contact_info ?? existing.contact_info,
      id
    );
    res.json({ vendor: db.prepare('SELECT * FROM strategic_vendors WHERE id = ?').get(id) });
  });

  // Pelepasan Bertahap SDM OAP Mandiri (5 Jan - Mei 2027) Update
  router.patch('/framework/oap-autonomy/:username', requireCapability('manage_framework_strategic'), (req, res) => {
    const db = getDb();
    const uname = String(req.params.username || '').trim();
    const existing = db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname);
    if (!existing) return res.status(404).json({ error: 'Profil SDM tidak ditemukan.' });
    const b = req.body || {};
    db.prepare(`
      UPDATE hr_profiles
      SET autonomy_stage = ?,
          bmk_bahasa = ?,
          bmk_matematika = ?,
          bmk_komputer = ?,
          obs_log_same_day = ?,
          obs_decision_authority = ?,
          obs_proactive_report = ?,
          obs_peer_coaching = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE username = ?
    `).run(
      b.autonomy_stage ?? existing.autonomy_stage,
      Number(b.bmk_bahasa ?? existing.bmk_bahasa),
      Number(b.bmk_matematika ?? existing.bmk_matematika),
      Number(b.bmk_komputer ?? existing.bmk_komputer),
      b.obs_log_same_day !== undefined ? (b.obs_log_same_day ? 1 : 0) : existing.obs_log_same_day,
      b.obs_decision_authority !== undefined ? (b.obs_decision_authority ? 1 : 0) : existing.obs_decision_authority,
      b.obs_proactive_report !== undefined ? (b.obs_proactive_report ? 1 : 0) : existing.obs_proactive_report,
      b.obs_peer_coaching !== undefined ? (b.obs_peer_coaching ? 1 : 0) : existing.obs_peer_coaching,
      uname
    );
    res.json({ profile: db.prepare('SELECT * FROM hr_profiles WHERE username = ?').get(uname) });
  });

  // ---------------------------------------------------------------------------
  // BACKGROUND AUTOMATIONS ENGINE (Dinamis — AUTO-01 s.d. AUTO-N)
  // ---------------------------------------------------------------------------
  router.get('/automations', requireCapability('view_automations'), (_req, res) => {
    const db = getDb();
    res.json(getAutomationsDashboard(db));
  });

  router.post('/automations', requireCapability('manage_automations'), (req, res) => {
    const db = getDb();
    ensureAutomationJobsSeeded(db);
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama otomasi wajib diisi.' });

    const rawSlug = String(b.job_key || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40);
    let jobKey = rawSlug || `custom_auto_${Date.now()}`;
    let suffix = 2;
    while (db.prepare('SELECT job_key FROM automation_jobs WHERE job_key = ?').get(jobKey)) {
      jobKey = `${rawSlug}_${suffix++}`;
    }

    const totalExisting = db.prepare('SELECT COUNT(*) AS cnt FROM automation_jobs').get().cnt;
    const code = String(b.code || `AUTO-${String(totalExisting + 1).padStart(2, '0')}`).trim().toUpperCase();
    const interval = Math.max(5, Math.min(10080, Number(b.interval_minutes || 120)));
    const nextRun = new Date(Date.now() + interval * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO automation_jobs (
        job_key, code, name, description, gdrive_sources, dev_impact,
        interval_minutes, enabled, status, next_run_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'Siap', ?)
    `).run(
      jobKey,
      code,
      name,
      String(b.description || 'Otomasi terjadwal kustom ePabrik MARTEN.').trim(),
      String(b.gdrive_sources || 'Database ePabrik & GDrive 16 Folder Aktif').trim(),
      String(b.dev_impact || 'Memantau operasional pabrik dan memberi sinyal otomatis di belakang layar.').trim(),
      interval,
      nextRun
    );
    const created = db.prepare('SELECT * FROM automation_jobs WHERE job_key = ?').get(jobKey);
    recordAudit(db, req, {
      action: 'CREATE_AUTOMATION',
      entity: 'automation_jobs',
      entity_id: jobKey,
      details: `Menambahkan otomasi baru ${code}: ${name} (interval ${interval} menit).`,
    });
    res.status(201).json({ job: created });
  });

  router.delete('/automations/:jobKey', requireCapability('manage_automations'), (req, res) => {
    const db = getDb();
    const jobKey = String(req.params.jobKey || '').trim();
    const builtInKeys = new Set([
      'gdrive_knowledge_watcher',
      'sheets_drift_sync',
      'smart_reorder_guard',
      'qms_qc_pm_watchdog',
      'sdm_stes_intelligence_pulse',
      'doc_biweekly_sync',
    ]);
    if (builtInKeys.has(jobKey)) {
      return res.status(400).json({ error: 'Otomasi inti bawaan tidak dapat dihapus (gunakan tombol Jeda jika ingin menonaktifkan).' });
    }
    const existing = db.prepare('SELECT * FROM automation_jobs WHERE job_key = ?').get(jobKey);
    if (!existing) return res.status(404).json({ error: `Automation '${jobKey}' tidak ditemukan.` });
    db.prepare('DELETE FROM automation_jobs WHERE job_key = ?').run(jobKey);
    recordAudit(db, req, {
      action: 'DELETE_AUTOMATION',
      entity: 'automation_jobs',
      entity_id: jobKey,
      details: `Menghapus otomasi kustom ${existing.code}: ${existing.name}.`,
    });
    res.json({ deleted: true, job_key: jobKey });
  });

  router.patch('/automations/:jobKey', requireCapability('manage_automations'), (req, res) => {
    const db = getDb();
    ensureAutomationJobsSeeded(db);
    const jobKey = String(req.params.jobKey || '').trim();
    const existing = db.prepare('SELECT * FROM automation_jobs WHERE job_key = ?').get(jobKey);
    if (!existing) return res.status(404).json({ error: `Automation '${jobKey}' tidak ditemukan.` });
    const b = req.body || {};
    const enabled = b.enabled !== undefined ? (b.enabled ? 1 : 0) : existing.enabled;
    const interval = Math.max(5, Math.min(10080, Number(b.interval_minutes ?? existing.interval_minutes)));
    const nextRun = new Date(Date.now() + interval * 60 * 1000).toISOString();
    db.prepare(`
      UPDATE automation_jobs
      SET enabled = ?, interval_minutes = ?, status = ?, next_run_at = ?, updated_at = CURRENT_TIMESTAMP
      WHERE job_key = ?
    `).run(enabled, interval, enabled ? 'Aktif' : 'Dijeda', nextRun, jobKey);
    const updated = db.prepare('SELECT * FROM automation_jobs WHERE job_key = ?').get(jobKey);
    recordAudit(db, req, {
      action: 'UPDATE_AUTOMATION',
      entity: 'automation_jobs',
      entity_id: jobKey,
      details: `enabled=${enabled}, interval=${interval}m`,
    });
    res.json({ job: updated });
  });

  router.post('/automations/run-all', requireCapability('run_automations'), async (req, res) => {
    try {
      const db = getDb();
      const allowLive = Boolean(req.body?.allow_live);
      const summary = await runAllAutomations(db, { triggerType: 'manual', allowLive });
      recordAudit(db, req, {
        action: 'RUN_ALL_AUTOMATIONS',
        entity: 'automation_jobs',
        entity_id: 'ALL',
        details: `${summary.succeeded}/${summary.total_executed} automations selesai`,
      });
      res.json(summary);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/automations/:jobKey/run', requireCapability('run_automations'), async (req, res) => {
    try {
      const db = getDb();
      const jobKey = String(req.params.jobKey || '').trim();
      const allowLive = Boolean(req.body?.allow_live);
      const result = await runAutomationJob(db, jobKey, { triggerType: 'manual', allowLive });
      recordAudit(db, req, {
        action: 'RUN_AUTOMATION',
        entity: 'automation_jobs',
        entity_id: jobKey,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.patch('/automations/alerts/:id', requireCapability('run_automations'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM automation_alerts WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Alert automasi tidak ditemukan.' });
    const status = String(req.body?.status || 'Selesai').trim();
    const resolvedAt = status === 'Selesai' || status === 'Diabaikan' ? new Date().toISOString() : '';
    db.prepare(`
      UPDATE automation_alerts
      SET status = ?, resolved_by = ?, resolved_at = ?
      WHERE id = ?
    `).run(status, req.user.full_name, resolvedAt, id);
    res.json({ alert: db.prepare('SELECT * FROM automation_alerts WHERE id = ?').get(id) });
  });

  // =========================================================================
  // CUSTOM CHART BUILDER DATASETS (7 Matriks Operasional MARTEN)
  // =========================================================================
  router.get('/analytics/custom-datasets', requireAuth, (req, res) => {
    const policy = getRolePolicy(req.user.role);
    if (!policy.dashboard.show_custom_charts || !(policy.custom_datasets || []).length) {
      return res.status(403).json({
        error: `Peran "${req.user.title || req.user.role}" tidak memiliki akses ke Analitik Grafik Kustom.`,
      });
    }
    const db = getDb();
    const config = getConfigMap(db);
    const materialsMap = getMaterialsMap(db);
    const prodStats = computeProductionStats(db);
    const inv = computeInventory(db, 'Starter');
    const sales = computeSalesSummary(db);
    const power = computeMachineAndPowerSummary(db);
    const formulas = solveAllFormulas(materialsMap, {
      ...config,
      actual_yield_ratio: prodStats.valid_yield_pct / 100,
    });

    const productionRows = db
      .prepare('SELECT * FROM production_logs ORDER BY prod_date ASC, id ASC')
      .all()
      .map((r) => ({
        prod_date: r.prod_date,
        batch_code: r.batch_code,
        session: r.session || 'Pagi',
        variant: r.variant || 'Grower',
        operator_name: r.operator_name || '-',
        qc_status: r.qc_status || 'LOLOS QC',
        total_input_kg: Number(r.total_input_kg || 0),
        effective_kg: Number(r.effective_kg || 0),
        output_sak25: Number(r.output_sak25 || 0),
        output_sak50: round(Number(r.output_sak25 || 0) / 2 + Number(r.output_sak50 || 0), 2),
        yield_pct: Number(r.yield_pct || 0),
        moisture_dry_pct: Number(r.moisture_dry_pct || 0),
        moisture_dough_pct: Number(r.moisture_dough_pct || 0),
        jagung_kg: Number(r.jagung_kg || 0),
        dedak_kg: Number(r.dedak_kg || 0),
        tepung_ikan_kg: Number(r.tepung_ikan_kg || 0),
      }));

    const inventoryRows = inv.items.map((i) => ({
      code: i.code,
      name: i.name,
      category: i.category,
      status: i.status,
      current_kg: Number(i.current_kg || 0),
      current_sak50: Number(i.current_sak50 || 0),
      used_kg: Number(i.used_kg || 0),
      avg_daily_use_kg: Number(i.avg_daily_use_kg || 0),
      coverage_days: Number(i.coverage_days || 0),
      reorder_point_kg: Number(i.reorder_point_kg || 0),
      max_feed_sak50: Number(i.max_feed_sak50 || 0),
      stock_value_rp: Number(i.stock_value_rp || 0),
      price_per_kg: Number(i.price_per_kg || 0),
    }));

    const salesRows = db
      .prepare('SELECT * FROM sales_transactions ORDER BY tx_date ASC, id ASC')
      .all()
      .map((r) => ({
        tx_date: r.tx_date,
        customer_name: r.customer_name || '-',
        tx_type: r.tx_type || 'Order',
        variant: r.variant || 'Grower',
        payment_status: r.payment_status || 'Lunas',
        pic_name: r.pic_name || '-',
        debit: Number(r.debit || 0),
        credit: Number(r.credit || 0),
        net_cash: Number(r.debit || 0) - Number(r.credit || 0),
        sak_25kg: Number(r.sak_25kg || 0),
        sak_50kg: Number(r.sak_50kg || 0),
        total_kg: Number(r.sak_25kg || 0) * 25 + Number(r.sak_50kg || 0) * 50,
      }));

    const formulaRows = Object.values(formulas.variants).map((f) => ({
      code: f.code,
      variant: f.name,
      status: f.nutrition_status,
      cp_pct: Number(f.nutrition.cp_pct || 0),
      me_kcal: Number(f.nutrition.me_kcal || 0),
      cf_pct: Number(f.nutrition.cf_pct || 0),
      lys_sid_pct: Number(f.nutrition.lys_sid_pct || 0),
      hpp_bahan_kg: Number(f.economics.hpp_bahan_kg || 0),
      hpp_efektif_kg: Number(f.economics.hpp_efektif_kg || 0),
      sell_price_kg: Number(f.economics.sell_price_kg || 0),
      margin_kg: Number(f.economics.margin_kg || 0),
      gpm_pct: Number(f.economics.gpm_pct || 0),
    }));

    const hrRows = db
      .prepare('SELECT * FROM hr_profiles ORDER BY id ASC')
      .all()
      .map((raw) => {
        const p = enrichHrProfile(raw);
        return {
          full_name: p.full_name,
          department: p.department || 'Produksi & QC',
          autonomy_stage: p.autonomy_stage || 'Dampingi',
          employment_stage: p.employment_stage || 'Aktif',
          skill_formulasi: p.skill_relevance.skill_formulasi ? Number(p.skill_formulasi || 0) : 0,
          skill_sop_air_panas: p.skill_relevance.skill_sop_air_panas ? Number(p.skill_sop_air_panas || 0) : 0,
          skill_mesin: p.skill_relevance.skill_mesin ? Number(p.skill_mesin || 0) : 0,
          skill_k3_listrik: p.skill_relevance.skill_k3_listrik ? Number(p.skill_k3_listrik || 0) : 0,
          skill_qc_yield: p.skill_relevance.skill_qc_yield ? Number(p.skill_qc_yield || 0) : 0,
          skill_manajemen: p.skill_relevance.skill_manajemen ? Number(p.skill_manajemen || 0) : 0,
          avg_competency: p.avg_skill ?? 0,
          bmk_avg: round((Number(p.bmk_bahasa || 0) + Number(p.bmk_matematika || 0) + Number(p.bmk_komputer || 0)) / 3, 1),
        };
      });

    const outageRows = power.outages.map((o) => ({
      outage_date: o.outage_date,
      affected_machines: o.affected_machines || 'Pabrik',
      duration_minutes: Number(o.duration_minutes || 0),
      duration_hours: round(Number(o.duration_minutes || 0) / 60, 2),
    }));

    const taskRows = db
      .prepare('SELECT * FROM tasks_4w1h ORDER BY id ASC')
      .all()
      .map((t) => ({
        phase: t.phase || 'Fase 1',
        pic: t.who || 'Tim KPG',
        status: t.status || 'Belum',
        priority: t.priority || 'Sedang',
        due_date: t.when_due || '',
        count: 1,
      }));

    const allDatasets = {
      production: productionRows,
      inventory: inventoryRows,
      sales: salesRows,
      formulas: formulaRows,
      hr: hrRows,
      outages: outageRows,
      tasks: taskRows,
    };
    res.json({
      generated_at: new Date().toISOString(),
      allowed_datasets: policy.custom_datasets,
      datasets: filterCustomDatasetsForRole(allDatasets, req.user.role),
    });
  });

  // =========================================================================
  // DOKUMEN TEKNIS KONSEP AWAL (URS, ARS, FORMULA ILMIAH & BACKLOG SE)
  // =========================================================================
  const SPECS_DIR = path.resolve(__dirname, '..', '..', '..', 'docs', 'spesifikasi-awal');

  router.get('/docs/spesifikasi-awal', requireCapability('view_stes_specs'), (_req, res) => {
    const db = getDb();
    const manifestPath = path.join(SPECS_DIR, 'gdrive_manifest.json');
    let manifest = {
      folder_id: '1lB3x1-Qbm4OAB4hbJYI5HGZR4YART1ZL',
      folder_name: '22_Aplikasi',
      folder_url: 'https://drive.google.com/drive/folders/1lB3x1-Qbm4OAB4hbJYI5HGZR4YART1ZL',
      files: [],
    };
    if (fs.existsSync(manifestPath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      } catch {
        // ignore parse fallback
      }
    }

    const dbSyncMeta = getSyncMetaFromDb(db);
    const enriched = (manifest.files || []).map((f) => {
      const fullPath = path.join(SPECS_DIR, path.basename(f.filename));
      const exists = fs.existsSync(fullPath);
      const stat = exists ? fs.statSync(fullPath) : null;
      return {
        ...f,
        available_local: exists,
        size_bytes: stat ? stat.size : f.size_bytes || 0,
        updated_at: stat ? stat.mtime.toISOString() : manifest.uploaded_at || null,
        download_url: `/api/docs/spesifikasi-awal/${encodeURIComponent(path.basename(f.filename))}`,
      };
    });

    res.json({
      title: 'Dokumen Teknis Konsep Awal Aplikasi (URS, ARS, Formula Ilmiah Dashboard & Work-Order SE)',
      version: '1.1',
      folder_id: manifest.folder_id,
      folder_name: manifest.folder_name,
      folder_url: manifest.folder_url,
      uploaded_at: manifest.uploaded_at || null,
      last_synced_at: dbSyncMeta?.last_synced_at || manifest.last_synced_at || manifest.uploaded_at || null,
      next_scheduled_sync_at: dbSyncMeta?.next_scheduled_sync_at || manifest.next_scheduled_sync_at || null,
      sync_schedule:
        dbSyncMeta?.sync_schedule ||
        manifest.sync_schedule ||
        `Minimal 2x seminggu (otomatis setiap ${SYNC_INTERVAL_HOURS} jam / 3,5 hari via AUTO-06)`,
      sync_count: dbSyncMeta?.sync_count || manifest.sync_count || 0,
      git_commit: dbSyncMeta?.git_commit || manifest.git_commit || null,
      files: enriched,
    });
  });

  router.post('/docs/spesifikasi-awal/sync', requireCapability('manage_stes_dissertation'), (req, res) => {
    const db = getDb();
    try {
      const result = syncTechnicalAndDissertationDocs(db, {
        triggerSource: 'manual_ui',
        author: req.user?.full_name || 'Admin ePabrik',
      });
      recordAudit(db, req, {
        action: 'SYNC_TECH_AND_DISSERTATION_DOCS',
        entity: 'docs',
        entity_id: 'spesifikasi-awal',
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: `Gagal menyinkronkan dokumen: ${err.message}` });
    }
  });

  router.get('/docs/spesifikasi-awal/:filename', requireCapability('view_stes_specs'), (req, res) => {
    const safeName = path.basename(String(req.params.filename || ''));
    if (!safeName || safeName === 'gdrive_manifest.json' || !/\.(xlsx|pdf|docx|md)$/i.test(safeName)) {
      return res.status(400).json({ error: 'Nama file dokumen tidak valid.' });
    }
    const fullPath = path.join(SPECS_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Berkas dokumen teknis tidak ditemukan di server.' });
    }
    res.download(fullPath, safeName);
  });

  // =========================================================================
  // LIVING DISSERTATION S3 HUB (PBPM · PALM · ASSET+STES=Abad21 · MULTI-AI FEEDBACK)
  // =========================================================================
  router.get('/dissertation', requireCapability('view_dissertation'), (_req, res) => {
    const db = getDb();
    res.json(buildDissertationContext(db));
  });

  router.get('/dissertation/download/:filename', requireCapability('view_dissertation'), (req, res) => {
    const db = getDb();
    const safeName = path.basename(String(req.params.filename || ''));
    if (!safeName || !/\.(docx|md)$/i.test(safeName)) {
      return res.status(400).json({ error: 'Format file disertasi harus .docx atau .md.' });
    }
    let fullPath = path.join(DISSERTATION_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      // Auto-generate on first download if missing
      syncTechnicalAndDissertationDocs(db, { triggerSource: 'on_demand_download', author: 'Sistem ePabrik' });
    }
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Berkas disertasi tidak ditemukan.' });
    }
    res.download(fullPath, safeName);
  });

  router.post('/dissertation/feedback', requireCapability('feedback_dissertation'), (req, res) => {
    const db = getDb();
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const contentMd = String(b.content_md || '').trim();
    if (!title || !contentMd) {
      return res.status(400).json({ error: 'Judul kajian dan isi umpan balik (content_md) wajib diisi.' });
    }
    const sourcePlatform = String(b.source_platform || 'Claude.ai').trim();
    const targetChapter = String(b.target_chapter || 'Bab II — Kerangka Teori (PBPM/PALM/STES)').trim();
    const tags = String(b.tags || '').trim();
    const submittedBy = req.user?.full_name || 'Peneliti Utama';

    const info = db
      .prepare(`
        INSERT INTO research_feedback_logs (
          source_platform, target_chapter, title, content_md, tags, status, submitted_by
        ) VALUES (?, ?, ?, ?, ?, 'Terserap ke Living Doc', ?)
      `)
      .run(sourcePlatform, targetChapter, title, contentMd, tags, submittedBy);

    const created = db.prepare('SELECT * FROM research_feedback_logs WHERE id = ?').get(info.lastInsertRowid);
    let syncResult = null;
    if (b.auto_sync !== false) {
      syncResult = syncTechnicalAndDissertationDocs(db, {
        triggerSource: 'research_feedback',
        author: submittedBy,
      });
    }
    recordAudit(db, req, {
      action: 'ADD_DISSERTATION_FEEDBACK',
      entity: 'research_feedback_logs',
      entity_id: String(created.id),
      details: `Menambahkan umpan balik kajian dari ${sourcePlatform} (${targetChapter}): ${title}`,
    });
    res.status(201).json({ feedback: created, sync: syncResult });
  });

  router.delete('/dissertation/feedback/:id', requireCapability('manage_stes_dissertation'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM research_feedback_logs WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Catatan kajian tidak ditemukan.' });
    db.prepare('DELETE FROM research_feedback_logs WHERE id = ?').run(id);
    recordAudit(db, req, {
      action: 'DELETE_DISSERTATION_FEEDBACK',
      entity: 'research_feedback_logs',
      entity_id: String(id),
      details: `Menghapus catatan kajian disertasi: ${existing.title}`,
    });
    res.json({ deleted: true, id });
  });

  // Register Prioritas 0, 1, & 2 W1 operational routes (TDU Pelet, QC Release/Rework, Lab, FEFO/Recall, Regulasi, Pra-Olah, Kalibrasi/Part/LOTO/ASF, Offline Batch Sync)
  registerW1Routes(router);

  return router;
}

module.exports = { createApiRouter };
