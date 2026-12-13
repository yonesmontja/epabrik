const { getDb } = require('../db/database');
const { requireAuth, requireRoles, requireCapability, requireAnyCapability, recordAudit } = require('../middleware/auth');
const { solveAllFormulas, evaluateProductionBatch, round } = require('../services/formulaEngine');
const {
  getConfigMap,
  getMaterialsMap,
  computeProductionStats,
  computeInventory,
  syncFinishedGoodsLot,
  getFefoLots,
} = require('../services/analyticsService');
const {
  syncTduPelletFromGoogleSheets,
  DEFAULT_GDRIVE_LEGAL_FOLDER_ID,
} = require('../services/googleConnector');
const {
  evaluateSoakTest,
  evaluatePreferenceTest,
  evaluateIntakeLog,
  computeTduPelletSummary,
} = require('../services/tduPelletService');
const {
  buildBatchTraceability,
  formatMockRecallMarkdown,
} = require('../services/traceabilityService');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function evaluateSniCompliance(labRow) {
  const variant = String(labRow.variant || 'Grower');
  const cpMin = variant === 'Starter' ? 18.0 : variant === 'Finisher' ? 14.0 : 16.0;
  const issues = [];
  if (labRow.cp_pct !== null && labRow.cp_pct !== undefined && Number(labRow.cp_pct) < cpMin) {
    issues.push(`PK ${labRow.cp_pct}% < min ${cpMin}%`);
  }
  if (labRow.cf_pct !== null && labRow.cf_pct !== undefined && Number(labRow.cf_pct) > 8.0) {
    issues.push(`Serat Kasar ${labRow.cf_pct}% > maks 8.0%`);
  }
  if (labRow.moisture_pct !== null && labRow.moisture_pct !== undefined && Number(labRow.moisture_pct) > 14.0) {
    issues.push(`Kadar Air ${labRow.moisture_pct}% > maks 14.0%`);
  }
  if (labRow.aflatoxin_ppb !== null && labRow.aflatoxin_ppb !== undefined && Number(labRow.aflatoxin_ppb) > 50.0) {
    issues.push(`Aflatoksin ${labRow.aflatoxin_ppb} ppb > maks 50 ppb`);
  }
  if (labRow.mixer_cv_pct !== null && labRow.mixer_cv_pct !== undefined && Number(labRow.mixer_cv_pct) >= 10.0) {
    issues.push(`CV Mixer ${labRow.mixer_cv_pct}% >= batas 10%`);
  }
  return { sni_compliant: issues.length === 0 ? 1 : 0, issues };
}

function registerW1Routes(router) {
  // =========================================================================
  // PRIORITAS 0: TDU PELET (RENDAM, PILIHAN 3 PALUNG, INTAKE HARIAN)
  // =========================================================================
  router.get('/tdu-pellet', requireCapability('view_framework'), (_req, res) => {
    const db = getDb();
    res.json(computeTduPelletSummary(db));
  });

  router.post(
    '/tdu-pellet/soak',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor', 'staf_uji_coba', 'operator'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const testDate = b.test_date || new Date().toISOString().slice(0, 10);
      const evalRes = evaluateSoakTest(b);
      const info = db
        .prepare(`
          INSERT INTO tdu_soak_tests (
            test_date, batch_code, brand, variant, treatment, pellets_tested,
            water_temp_c, water_vol_ml, intact_5m, intact_10m, intact_15m, intact_30m,
            moisture_pct, soak_stability_minutes, passed, notes, source, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?)
        `)
        .run(
          testDate,
          String(b.batch_code || '').trim(),
          String(b.brand || 'MARTEN').trim(),
          String(b.variant || 'Grower').trim(),
          String(b.treatment || '').trim(),
          evalRes.pellets_tested,
          b.water_temp_c !== undefined && b.water_temp_c !== '' ? Number(b.water_temp_c) : 28.0,
          b.water_vol_ml !== undefined && b.water_vol_ml !== '' ? Number(b.water_vol_ml) : 250.0,
          evalRes.intact_5m,
          evalRes.intact_10m,
          evalRes.intact_15m,
          evalRes.intact_30m,
          b.moisture_pct !== undefined && b.moisture_pct !== '' ? Number(b.moisture_pct) : null,
          evalRes.soak_stability_minutes,
          evalRes.passed,
          String(b.notes || '').trim(),
          req.user?.full_name || 'Dion'
        );
      const created = db.prepare('SELECT * FROM tdu_soak_tests WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'CREATE_TDU_SOAK',
        entity: 'tdu_soak_tests',
        entity_id: created.id,
        details: `TDU Rendam ${created.brand} (${created.treatment || 'Standar'}): tahan ${created.soak_stability_minutes} mnt (${created.passed ? 'LOLOS' : 'GAGAL <5 mnt'}).`,
      });
      res.status(201).json({ test: created, summary: computeTduPelletSummary(db).analytics });
    }
  );

  router.patch(
    '/tdu-pellet/soak/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM tdu_soak_tests WHERE id = ?').get(id);
      if (!existing) return res.status(404).json({ error: 'Data TDU Rendam tidak ditemukan.' });
      const b = { ...existing, ...(req.body || {}) };
      const evalRes = evaluateSoakTest(b);
      db.prepare(`
        UPDATE tdu_soak_tests
        SET test_date = ?, batch_code = ?, brand = ?, variant = ?, treatment = ?,
            pellets_tested = ?, water_temp_c = ?, water_vol_ml = ?,
            intact_5m = ?, intact_10m = ?, intact_15m = ?, intact_30m = ?,
            moisture_pct = ?, soak_stability_minutes = ?, passed = ?, notes = ?
        WHERE id = ?
      `).run(
        b.test_date,
        String(b.batch_code || '').trim(),
        String(b.brand || 'MARTEN').trim(),
        String(b.variant || 'Grower').trim(),
        String(b.treatment || '').trim(),
        evalRes.pellets_tested,
        Number(b.water_temp_c ?? 28.0),
        Number(b.water_vol_ml ?? 250.0),
        evalRes.intact_5m,
        evalRes.intact_10m,
        evalRes.intact_15m,
        evalRes.intact_30m,
        b.moisture_pct !== undefined && b.moisture_pct !== '' && b.moisture_pct !== null ? Number(b.moisture_pct) : null,
        evalRes.soak_stability_minutes,
        evalRes.passed,
        String(b.notes || '').trim(),
        id
      );
      const updated = db.prepare('SELECT * FROM tdu_soak_tests WHERE id = ?').get(id);
      recordAudit(db, req, { action: 'UPDATE_TDU_SOAK', entity: 'tdu_soak_tests', entity_id: id, details: `Update TDU Rendam #${id}` });
      res.json({ test: updated });
    }
  );

  router.delete(
    '/tdu-pellet/soak/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM tdu_soak_tests WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Data TDU Rendam tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_TDU_SOAK', entity: 'tdu_soak_tests', entity_id: id, details: `Hapus TDU Rendam #${id}` });
      res.json({ deleted: true });
    }
  );

  router.post(
    '/tdu-pellet/preference',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor', 'staf_uji_coba', 'operator'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const testDate = b.test_date || new Date().toISOString().slice(0, 10);
      const penCode = String(b.pen_code || '').trim();
      if (!penCode) return res.status(400).json({ error: 'Kode kandang (pen_code) wajib diisi.' });
      const evalRes = evaluatePreferenceTest(b);
      const info = db
        .prepare(`
          INSERT INTO tdu_preference_tests (
            test_date, pen_code, pig_count, previous_feed, variant,
            trough_a_label, trough_b_label, trough_c_label,
            offered_kg_each, leftover_a_kg, leftover_b_kg, leftover_c_kg,
            consumed_a_kg, consumed_b_kg, consumed_c_kg, pct_a, pct_b, pct_c,
            winner_trough, notes, source, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?)
        `)
        .run(
          testDate,
          penCode,
          Math.max(1, Math.round(Number(b.pig_count || 1))),
          String(b.previous_feed || '').trim(),
          String(b.variant || 'Grower').trim(),
          String(b.trough_a_label || 'MARTEN Kontrol').trim(),
          String(b.trough_b_label || 'Kompetitor (CP Grower)').trim(),
          String(b.trough_c_label || 'MARTEN Perbaikan').trim(),
          evalRes.offered_kg_each,
          evalRes.leftover_a_kg,
          evalRes.leftover_b_kg,
          evalRes.leftover_c_kg,
          evalRes.consumed_a_kg,
          evalRes.consumed_b_kg,
          evalRes.consumed_c_kg,
          evalRes.pct_a,
          evalRes.pct_b,
          evalRes.pct_c,
          evalRes.winner_trough,
          String(b.notes || '').trim(),
          req.user?.full_name || 'Dion'
        );
      const created = db.prepare('SELECT * FROM tdu_preference_tests WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'CREATE_TDU_PREFERENCE',
        entity: 'tdu_preference_tests',
        entity_id: created.id,
        details: `TDU Pilihan Kandang ${created.pen_code}: Pemenang Palung ${created.winner_trough} (A=${created.pct_a}%, B=${created.pct_b}%, C=${created.pct_c}%).`,
      });
      res.status(201).json({ test: created, summary: computeTduPelletSummary(db).analytics });
    }
  );

  router.delete(
    '/tdu-pellet/preference/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM tdu_preference_tests WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Data TDU Pilihan tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_TDU_PREFERENCE', entity: 'tdu_preference_tests', entity_id: id, details: `Hapus TDU Pilihan #${id}` });
      res.json({ deleted: true });
    }
  );

  router.post(
    '/tdu-pellet/intake',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor', 'staf_uji_coba', 'operator'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const recordDate = b.record_date || new Date().toISOString().slice(0, 10);
      const batchCode = String(b.batch_code || '').trim();
      const penOrCrate = String(b.pen_or_crate || '').trim();
      if (!batchCode || !penOrCrate) {
        return res.status(400).json({ error: 'Kode batch dan kode kandang/crate wajib diisi.' });
      }
      const evalRes = evaluateIntakeLog(b);
      const info = db
        .prepare(`
          INSERT INTO tdu_intake_logs (
            record_date, batch_code, treatment, variant, pen_or_crate,
            pig_count, avg_weight_kg, offered_kg, leftover_kg,
            net_intake_kg, intake_per_pig_kg, pct_body_weight, day_number,
            eating_behavior, pellet_condition, notes, source, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?)
        `)
        .run(
          recordDate,
          batchCode,
          String(b.treatment || '').trim(),
          String(b.variant || 'Grower').trim(),
          penOrCrate,
          evalRes.pig_count,
          evalRes.avg_weight_kg,
          evalRes.offered_kg,
          evalRes.leftover_kg,
          evalRes.net_intake_kg,
          evalRes.intake_per_pig_kg,
          evalRes.pct_body_weight,
          Math.max(1, Math.round(Number(b.day_number || 1))),
          String(b.eating_behavior || 'makan normal').trim(),
          String(b.pellet_condition || 'pelet utuh').trim(),
          String(b.notes || '').trim(),
          req.user?.full_name || 'Dion'
        );
      const created = db.prepare('SELECT * FROM tdu_intake_logs WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'CREATE_TDU_INTAKE',
        entity: 'tdu_intake_logs',
        entity_id: created.id,
        details: `TDU Intake ${created.batch_code} (${created.pen_or_crate}): netto ${created.net_intake_kg} kg (${created.pct_body_weight}% BB).`,
      });
      res.status(201).json({ log: created, summary: computeTduPelletSummary(db).analytics });
    }
  );

  router.delete(
    '/tdu-pellet/intake/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM tdu_intake_logs WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Data TDU Intake tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_TDU_INTAKE', entity: 'tdu_intake_logs', entity_id: id, details: `Hapus TDU Intake #${id}` });
      res.json({ deleted: true });
    }
  );

  router.post(
    '/tdu-pellet/sync-sheets',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'),
    async (req, res) => {
      const db = getDb();
      try {
        const result = await syncTduPelletFromGoogleSheets(db);
        recordAudit(db, req, { action: 'SYNC_TDU_SHEETS', entity: 'tdu_pellet', entity_id: 'kalkulator_v3', details: result.summary });
        res.json(result);
      } catch (err) {
        res.status(502).json({ error: err.message });
      }
    }
  );

  // =========================================================================
  // PRIORITAS 1 (WO-08): QC RELEASE / HOLD / REWORK & LAB PROKSIMAT EKSTERNAL
  // =========================================================================
  router.patch(
    '/production/:id/release',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(id);
      if (!existing) return res.status(404).json({ error: 'Batch produksi tidak ditemukan.' });
      const b = req.body || {};
      const allowed = new Set(['RELEASED', 'HOLD', 'REWORK', 'REJECTED']);
      const nextStatus = b.qc_release_status ? String(b.qc_release_status).toUpperCase() : existing.qc_release_status || 'RELEASED';
      if (!allowed.has(nextStatus)) {
        return res.status(400).json({ error: 'Status rilis QC harus RELEASED, HOLD, REWORK, atau REJECTED.' });
      }
      const finesPct = b.fines_pct !== undefined && b.fines_pct !== '' ? Number(b.fines_pct) : existing.fines_pct;
      const pdiPct = b.pdi_pct !== undefined && b.pdi_pct !== '' ? Number(b.pdi_pct) : existing.pdi_pct;
      const retainedLoc = b.retained_sample_location !== undefined ? String(b.retained_sample_location).trim() : existing.retained_sample_location || '';
      const retainedUntil = b.retained_until_date || existing.retained_until_date || addDays(existing.prod_date, 90);
      const notes = b.notes !== undefined ? String(b.notes) : existing.notes;

      db.prepare(`
        UPDATE production_logs
        SET qc_release_status = ?, fines_pct = ?, pdi_pct = ?,
            retained_sample_location = ?, retained_until_date = ?, notes = ?
        WHERE id = ?
      `).run(nextStatus, finesPct, pdiPct, retainedLoc, retainedUntil, notes, id);

      const updated = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(id);
      const lot = syncFinishedGoodsLot(db, updated);
      recordAudit(db, req, {
        action: 'UPDATE_QC_RELEASE',
        entity: 'production_logs',
        entity_id: updated.batch_code,
        details: `Status rilis ${updated.batch_code} → ${nextStatus} (Fines ${finesPct ?? '—'}%, PDI ${pdiPct ?? '—'}%).`,
      });
      res.json({ log: updated, finished_lot: lot });
    }
  );

  router.post(
    '/production/:id/rework',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const parentId = Number(req.params.id);
      const parent = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(parentId);
      if (!parent) return res.status(404).json({ error: 'Batch induk tidak ditemukan.' });
      const b = req.body || {};
      const prodDate = b.prod_date || new Date().toISOString().slice(0, 10);
      const expiryDate = addDays(prodDate, 90);
      const childBatchCode = b.batch_code || `${parent.batch_code}-RW${String(Date.now()).slice(-3)}`;

      const out25 = b.output_sak25 !== undefined ? Number(b.output_sak25) : Number(parent.output_sak25 || 0);
      const out50 = b.output_sak50 !== undefined ? Number(b.output_sak50) : Number(parent.output_sak50 || 0);
      const weighedKg = b.weighed_kg !== undefined && b.weighed_kg !== '' ? Number(b.weighed_kg) : parent.effective_kg;
      const effectiveKg = weighedKg || round(out25 * 25 + out50 * 50, 2);
      const inputKg = Number(b.total_input_kg || parent.effective_kg || parent.total_input_kg || 0);
      const yieldPct = inputKg > 0 ? round((effectiveKg / inputKg) * 100, 1) : 100;
      const nextRelease = b.qc_release_status ? String(b.qc_release_status).toUpperCase() : 'RELEASED';

      db.exec('BEGIN TRANSACTION');
      let childId;
      try {
        db.prepare("UPDATE production_logs SET qc_release_status = 'REWORK' WHERE id = ?").run(parentId);
        const updatedParent = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(parentId);
        syncFinishedGoodsLot(db, updatedParent);

        const info = db
          .prepare(`
            INSERT INTO production_logs (
              batch_code, prod_date, expiry_date, session, variant,
              jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
              total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
              moisture_dry_pct, qc_status, formula_max_diff, formula_compliant, flag, valid_batch,
              operator_name, notes, parent_batch_id, qc_release_status, fines_pct, pdi_pct,
              retained_sample_location, retained_until_date, raw_lot_codes_json
            ) VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, ?, ?, ?, ?, ?, ?, ?, 'LOLOS (≤12%)', 0, 1, '', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            childBatchCode,
            prodDate,
            expiryDate,
            b.session || parent.session || 'Siang',
            parent.variant,
            inputKg,
            out25,
            out50,
            weighedKg,
            effectiveKg,
            yieldPct,
            b.moisture_dry_pct !== undefined && b.moisture_dry_pct !== '' ? Number(b.moisture_dry_pct) : 10.8,
            b.operator_name || req.user?.full_name || 'Gabriel',
            b.notes || `Rework/re-pelet dari batch induk ${parent.batch_code}`,
            parentId,
            nextRelease,
            b.fines_pct !== undefined && b.fines_pct !== '' ? Number(b.fines_pct) : null,
            b.pdi_pct !== undefined && b.pdi_pct !== '' ? Number(b.pdi_pct) : null,
            b.retained_sample_location || parent.retained_sample_location || '',
            expiryDate,
            parent.raw_lot_codes_json || '[]'
          );
        childId = info.lastInsertRowid;
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const child = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(childId);
      const childLot = syncFinishedGoodsLot(db, child);
      recordAudit(db, req, {
        action: 'CREATE_REWORK_BATCH',
        entity: 'production_logs',
        entity_id: child.batch_code,
        details: `Batch rework ${child.batch_code} dibuat dari induk ${parent.batch_code} (${effectiveKg} kg, status ${nextRelease}).`,
      });
      res.status(201).json({ rework_batch: child, parent_batch_code: parent.batch_code, finished_lot: childLot });
    }
  );

  // External Lab Test Results (WO-08)
  router.get('/lab-tests', requireCapability('view_production'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM lab_test_results ORDER BY test_date DESC, id DESC LIMIT 100').all();
    const sniTargets = {
      Starter: { cp_min: 18.0, cf_max: 8.0, moisture_max: 14.0, aflatoxin_max_ppb: 50, mixer_cv_max: 10 },
      Grower: { cp_min: 16.0, cf_max: 8.0, moisture_max: 14.0, aflatoxin_max_ppb: 50, mixer_cv_max: 10 },
      Finisher: { cp_min: 14.0, cf_max: 8.0, moisture_max: 14.0, aflatoxin_max_ppb: 50, mixer_cv_max: 10 },
    };
    const compliantCount = rows.filter((r) => r.sni_compliant === 1).length;
    res.json({
      results: rows,
      sni_targets: sniTargets,
      summary: {
        total: rows.length,
        compliant: compliantCount,
        non_compliant: rows.length - compliantCount,
        compliance_rate_pct: rows.length > 0 ? round((compliantCount / rows.length) * 100, 1) : 100,
      },
    });
  });

  router.post(
    '/lab-tests',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const testDate = b.test_date || new Date().toISOString().slice(0, 10);
      const numOrNull = (v) => (v !== undefined && v !== '' && v !== null ? Number(v) : null);
      const rowData = {
        variant: String(b.variant || 'Grower').trim(),
        cp_pct: numOrNull(b.cp_pct),
        fat_pct: numOrNull(b.fat_pct),
        cf_pct: numOrNull(b.cf_pct),
        ash_pct: numOrNull(b.ash_pct),
        moisture_pct: numOrNull(b.moisture_pct),
        aflatoxin_ppb: numOrNull(b.aflatoxin_ppb),
        mixer_cv_pct: numOrNull(b.mixer_cv_pct),
        pdi_pct: numOrNull(b.pdi_pct),
      };
      const evalSni = evaluateSniCompliance(rowData);
      const info = db
        .prepare(`
          INSERT INTO lab_test_results (
            test_date, batch_code, lab_name, sample_code, variant,
            cp_pct, fat_pct, cf_pct, ash_pct, moisture_pct,
            aflatoxin_ppb, mixer_cv_pct, pdi_pct, sni_compliant,
            certificate_url, notes, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          testDate,
          String(b.batch_code || '').trim(),
          String(b.lab_name || 'Lab Penguji Pakan Eksternal').trim(),
          String(b.sample_code || '').trim(),
          rowData.variant,
          rowData.cp_pct,
          rowData.fat_pct,
          rowData.cf_pct,
          rowData.ash_pct,
          rowData.moisture_pct,
          rowData.aflatoxin_ppb,
          rowData.mixer_cv_pct,
          rowData.pdi_pct,
          evalSni.sni_compliant,
          String(b.certificate_url || '').trim(),
          String(b.notes || '').trim(),
          req.user?.full_name || 'Dion'
        );
      const created = db.prepare('SELECT * FROM lab_test_results WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'CREATE_LAB_TEST',
        entity: 'lab_test_results',
        entity_id: created.id,
        details: `Hasil lab ${created.batch_code || created.sample_code} (${created.variant}): ${evalSni.sni_compliant ? 'PATUH SNI' : `DEVIASI (${evalSni.issues.join(', ')})`}.`,
      });
      res.status(201).json({ result: created, evaluation: evalSni });
    }
  );

  router.delete(
    '/lab-tests/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM lab_test_results WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Hasil lab tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_LAB_TEST', entity: 'lab_test_results', entity_id: id, details: `Hapus hasil lab #${id}` });
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // PRIORITAS 1 (WO-12): FEFO FINISHED GOODS LOTS & TRACEABILITY / MOCK RECALL
  // =========================================================================
  router.get('/finished-goods/lots', requireAnyCapability('view_inventory', 'view_sales', 'view_production'), (req, res) => {
    const db = getDb();
    const lots = getFefoLots(db, {
      status: req.query.status ? String(req.query.status).toUpperCase() : '',
      onlyAvailable: req.query.onlyAvailable === '1' || req.query.onlyAvailable === 'true',
      variant: req.query.variant ? String(req.query.variant) : '',
    });
    const totalAvailableSak25 = round(
      lots.filter((l) => l.qc_release_status === 'RELEASED').reduce((acc, l) => acc + Number(l.remaining_sak25 || 0), 0),
      2
    );
    const totalHeldSak25 = round(
      lots.filter((l) => l.qc_release_status !== 'RELEASED').reduce((acc, l) => acc + Number(l.remaining_sak25 || 0), 0),
      2
    );
    res.json({
      lots,
      summary: {
        total_lots: lots.length,
        available_released_sak25: totalAvailableSak25,
        held_or_rework_sak25: totalHeldSak25,
        oldest_released_lot: lots.find((l) => l.qc_release_status === 'RELEASED' && l.remaining_sak25 > 0) || null,
      },
    });
  });

  router.get('/traceability/:batchCode', requireCapability('view_traceability'), (req, res) => {
    const db = getDb();
    const trace = buildBatchTraceability(db, req.params.batchCode);
    if (!trace) return res.status(404).json({ error: `Batch "${req.params.batchCode}" tidak ditemukan.` });
    res.json(trace);
  });

  router.get('/traceability/:batchCode/recall-report', requireCapability('view_traceability'), (req, res) => {
    const db = getDb();
    const trace = buildBatchTraceability(db, req.params.batchCode);
    if (!trace) return res.status(404).json({ error: `Batch "${req.params.batchCode}" tidak ditemukan.` });
    const md = formatMockRecallMarkdown(trace);
    if (String(req.query.format || 'md').toLowerCase() === 'json') {
      return res.json({ batch_code: trace.batch.batch_code, markdown: md, trace });
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Mock_Recall_${trace.batch.batch_code.replace(/[^A-Za-z0-9_-]/g, '_')}.md"`);
    res.send(md);
  });

  // =========================================================================
  // PRIORITAS 1 (WO-13): TRACKER REGULASI & SERTIFIKASI
  // =========================================================================
  router.get('/regulatory', requireCapability('view_framework'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM regulatory_compliance ORDER BY id ASC').all();
    const nowMs = Date.now();
    const enriched = rows.map((r) => {
      let daysToExpiry = null;
      if (r.expiry_date) {
        const expMs = Date.parse(`${r.expiry_date}T00:00:00Z`);
        if (!Number.isNaN(expMs)) {
          daysToExpiry = Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000));
        }
      }
      return {
        ...r,
        days_to_expiry: daysToExpiry,
        expiry_alert: daysToExpiry !== null && daysToExpiry <= 60,
      };
    });
    res.json({
      items: enriched,
      legal_folder_id: DEFAULT_GDRIVE_LEGAL_FOLDER_ID,
      legal_folder_url: `https://drive.google.com/drive/folders/${DEFAULT_GDRIVE_LEGAL_FOLDER_ID}`,
      summary: {
        total: enriched.length,
        active: enriched.filter((x) => x.status === 'Aktif').length,
        expiring_60d: enriched.filter((x) => x.expiry_alert).length,
      },
    });
  });

  router.post(
    '/regulatory',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const regCode = String(b.reg_code || '').trim().toUpperCase();
      const title = String(b.title || '').trim();
      if (!regCode || !title) return res.status(400).json({ error: 'Kode regulasi dan judul wajib diisi.' });
      const info = db
        .prepare(`
          INSERT INTO regulatory_compliance (
            reg_code, title, authority, status, registration_no, issued_date,
            expiry_date, pic_name, gdrive_file_url, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          regCode,
          title,
          String(b.authority || 'Instansi Terkait').trim(),
          String(b.status || 'Persiapan').trim(),
          String(b.registration_no || '').trim(),
          String(b.issued_date || '').trim(),
          String(b.expiry_date || '').trim(),
          String(b.pic_name || req.user?.full_name || 'Dion').trim(),
          String(b.gdrive_file_url || `https://drive.google.com/drive/folders/${DEFAULT_GDRIVE_LEGAL_FOLDER_ID}`).trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM regulatory_compliance WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, { action: 'CREATE_REGULATORY', entity: 'regulatory_compliance', entity_id: created.reg_code, details: `Tambah izin ${created.reg_code}: ${created.title}` });
      res.status(201).json({ item: created });
    }
  );

  router.patch(
    '/regulatory/:id',
    requireRoles('manajer_proyek', 'pj_pabrik', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM regulatory_compliance WHERE id = ?').get(id);
      if (!existing) return res.status(404).json({ error: 'Item regulasi tidak ditemukan.' });
      const b = req.body || {};
      db.prepare(`
        UPDATE regulatory_compliance
        SET title = ?, authority = ?, status = ?, registration_no = ?, issued_date = ?,
            expiry_date = ?, pic_name = ?, gdrive_file_url = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        b.title ?? existing.title,
        b.authority ?? existing.authority,
        b.status ?? existing.status,
        b.registration_no ?? existing.registration_no,
        b.issued_date ?? existing.issued_date,
        b.expiry_date ?? existing.expiry_date,
        b.pic_name ?? existing.pic_name,
        b.gdrive_file_url ?? existing.gdrive_file_url,
        b.notes ?? existing.notes,
        id
      );
      const updated = db.prepare('SELECT * FROM regulatory_compliance WHERE id = ?').get(id);
      recordAudit(db, req, { action: 'UPDATE_REGULATORY', entity: 'regulatory_compliance', entity_id: updated.reg_code, details: `Update ${updated.reg_code} → status ${updated.status}, exp ${updated.expiry_date || '—'}` });
      res.json({ item: updated });
    }
  );

  router.delete(
    '/regulatory/:id',
    requireRoles('manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM regulatory_compliance WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Item regulasi tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_REGULATORY', entity: 'regulatory_compliance', entity_id: id, details: `Hapus item regulasi #${id}` });
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // PRIORITAS 2 (WO-07): LOG PRA-OLAH BAHAN (PENGERINGAN JAGUNG & EM4)
  // =========================================================================
  router.get('/preprocess', requireCapability('view_production'), (_req, res) => {
    const db = getDb();
    const logs = db.prepare('SELECT * FROM preprocess_logs ORDER BY log_date DESC, id DESC LIMIT 120').all();
    res.json({
      logs,
      summary: {
        total: logs.length,
        alarms: logs.filter((l) => l.alarm_flag === 1).length,
      },
    });
  });

  router.post(
    '/preprocess',
    requireCapability('input_preprocess'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const logDate = b.log_date || new Date().toISOString().slice(0, 10);
      const processType = String(b.process_type || 'Pengeringan Jagung').trim();
      const mStart = b.moisture_start_pct !== undefined && b.moisture_start_pct !== '' ? Number(b.moisture_start_pct) : null;
      const mEnd = b.moisture_end_pct !== undefined && b.moisture_end_pct !== '' ? Number(b.moisture_end_pct) : null;
      const phVal = b.ph_value !== undefined && b.ph_value !== '' ? Number(b.ph_value) : null;
      const tempC = b.temp_c !== undefined && b.temp_c !== '' ? Number(b.temp_c) : null;
      const alarmFlag =
        (/pengeringan/i.test(processType) && mEnd !== null && mEnd > 14.0) ||
        (/fermentasi|em4/i.test(processType) && phVal !== null && (phVal < 3.5 || phVal > 5.0))
          ? 1
          : 0;

      const info = db
        .prepare(`
          INSERT INTO preprocess_logs (
            log_date, process_type, batch_code, material_code, wet_weight_kg, dry_weight_kg,
            moisture_start_pct, moisture_end_pct, ph_value, temp_c, duration_hours,
            alarm_flag, operator_name, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          logDate,
          processType,
          String(b.batch_code || '').trim(),
          String(b.material_code || 'JAGUNG').toUpperCase(),
          Number(b.wet_weight_kg || 0),
          Number(b.dry_weight_kg || 0),
          mStart,
          mEnd,
          phVal,
          tempC,
          Number(b.duration_hours || 0),
          alarmFlag,
          String(b.operator_name || req.user?.full_name || 'Gabriel').trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM preprocess_logs WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, {
        action: 'CREATE_PREPROCESS',
        entity: 'preprocess_logs',
        entity_id: created.id,
        details: `${created.process_type} (${created.material_code}): KA ${mStart ?? '—'}% → ${mEnd ?? '—'}%${alarmFlag ? ' [ALARM]' : ''}.`,
      });
      res.status(201).json({ log: created });
    }
  );

  router.delete(
    '/preprocess/:id',
    requireRoles('supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM preprocess_logs WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Log pra-olah tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_PREPROCESS', entity: 'preprocess_logs', entity_id: id, details: `Hapus log pra-olah #${id}` });
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // PRIORITAS 2 (WO-10): KALIBRASI, SUKU CADANG KRITIS, LOTO & BIOSECURITY ASF
  // =========================================================================
  router.get('/calibrations', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM equipment_calibrations ORDER BY next_due_date ASC, id ASC').all();
    const todayStr = new Date().toISOString().slice(0, 10);
    const enriched = rows.map((r) => ({
      ...r,
      overdue: Boolean(r.next_due_date && r.next_due_date < todayStr),
    }));
    res.json({ items: enriched, overdue_count: enriched.filter((x) => x.overdue).length });
  });

  router.post(
    '/calibrations',
    requireRoles('supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const code = String(b.equipment_code || `CAL-${Date.now().toString().slice(-4)}`).trim().toUpperCase();
      const name = String(b.equipment_name || '').trim();
      if (!name) return res.status(400).json({ error: 'Nama alat ukur wajib diisi.' });
      const info = db
        .prepare(`
          INSERT INTO equipment_calibrations (
            equipment_code, equipment_name, equipment_type, last_calibrated_date, next_due_date,
            tolerance_spec, measured_error, status, calibrated_by, certificate_ref, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          code,
          name,
          String(b.equipment_type || 'Timbangan').trim(),
          String(b.last_calibrated_date || new Date().toISOString().slice(0, 10)).trim(),
          String(b.next_due_date || addDays(new Date().toISOString().slice(0, 10), 90)).trim(),
          String(b.tolerance_spec || '±0.2%').trim(),
          String(b.measured_error || '0.0%').trim(),
          String(b.status || 'Valid').trim(),
          String(b.calibrated_by || req.user?.full_name || 'Gabriel').trim(),
          String(b.certificate_ref || '').trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM equipment_calibrations WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, { action: 'CREATE_CALIBRATION', entity: 'equipment_calibrations', entity_id: created.equipment_code, details: `Kalibrasi ${created.equipment_name} (${created.status})` });
      res.status(201).json({ item: created });
    }
  );

  router.patch(
    '/calibrations/:id',
    requireRoles('supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM equipment_calibrations WHERE id = ?').get(id);
      if (!existing) return res.status(404).json({ error: 'Data kalibrasi tidak ditemukan.' });
      const b = req.body || {};
      db.prepare(`
        UPDATE equipment_calibrations
        SET equipment_name = ?, equipment_type = ?, last_calibrated_date = ?, next_due_date = ?,
            tolerance_spec = ?, measured_error = ?, status = ?, calibrated_by = ?, certificate_ref = ?,
            notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        b.equipment_name ?? existing.equipment_name,
        b.equipment_type ?? existing.equipment_type,
        b.last_calibrated_date ?? existing.last_calibrated_date,
        b.next_due_date ?? existing.next_due_date,
        b.tolerance_spec ?? existing.tolerance_spec,
        b.measured_error ?? existing.measured_error,
        b.status ?? existing.status,
        b.calibrated_by ?? existing.calibrated_by,
        b.certificate_ref ?? existing.certificate_ref,
        b.notes ?? existing.notes,
        id
      );
      const updated = db.prepare('SELECT * FROM equipment_calibrations WHERE id = ?').get(id);
      recordAudit(db, req, { action: 'UPDATE_CALIBRATION', entity: 'equipment_calibrations', entity_id: updated.equipment_code, details: `Update kalibrasi ${updated.equipment_code} → ${updated.status}` });
      res.json({ item: updated });
    }
  );

  router.delete(
    '/calibrations/:id',
    requireRoles('pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM equipment_calibrations WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Data kalibrasi tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_CALIBRATION', entity: 'equipment_calibrations', entity_id: id, details: `Hapus kalibrasi #${id}` });
      res.json({ deleted: true });
    }
  );

  router.get('/spareparts', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM critical_spareparts ORDER BY (current_qty <= min_stock_qty) DESC, id ASC').all();
    const enriched = rows.map((r) => ({
      ...r,
      needs_reorder: Number(r.current_qty || 0) <= Number(r.min_stock_qty || 0),
      stock_status:
        Number(r.current_qty || 0) <= 0
          ? 'Habis'
          : Number(r.current_qty || 0) <= Number(r.min_stock_qty || 0)
          ? 'Pesan Ulang'
          : 'Aman',
    }));
    res.json({ items: enriched, low_stock_count: enriched.filter((x) => x.needs_reorder).length });
  });

  router.post(
    '/spareparts',
    requireRoles('supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur', 'keuangan'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const code = String(b.part_code || `PART-${Date.now().toString().slice(-4)}`).trim().toUpperCase();
      const name = String(b.part_name || '').trim();
      if (!name) return res.status(400).json({ error: 'Nama suku cadang wajib diisi.' });
      const info = db
        .prepare(`
          INSERT INTO critical_spareparts (
            part_code, part_name, machine_code, category, current_qty, min_stock_qty,
            unit, unit_price_rp, supplier, last_restock_date, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          code,
          name,
          String(b.machine_code || '').trim(),
          String(b.category || 'Aus Cepat').trim(),
          Math.max(0, Math.round(Number(b.current_qty || 0))),
          Math.max(0, Math.round(Number(b.min_stock_qty ?? 2))),
          String(b.unit || 'pcs').trim(),
          Number(b.unit_price_rp || 0),
          String(b.supplier || 'Maksindo Cakung').trim(),
          String(b.last_restock_date || new Date().toISOString().slice(0, 10)).trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM critical_spareparts WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, { action: 'CREATE_SPAREPART', entity: 'critical_spareparts', entity_id: created.part_code, details: `Tambah suku cadang ${created.part_name} (stok ${created.current_qty})` });
      res.status(201).json({
        item: {
          ...created,
          needs_reorder: created.current_qty <= created.min_stock_qty,
          stock_status: created.current_qty <= 0 ? 'Habis' : created.current_qty <= created.min_stock_qty ? 'Pesan Ulang' : 'Aman',
        },
      });
    }
  );

  router.patch(
    '/spareparts/:id',
    requireRoles('supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur', 'keuangan'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM critical_spareparts WHERE id = ?').get(id);
      if (!existing) return res.status(404).json({ error: 'Suku cadang tidak ditemukan.' });
      const b = req.body || {};
      const nextQty = b.current_qty !== undefined ? Math.max(0, Math.round(Number(b.current_qty))) : existing.current_qty;
      const minQty = b.min_stock_qty !== undefined ? Math.max(0, Math.round(Number(b.min_stock_qty))) : existing.min_stock_qty;
      db.prepare(`
        UPDATE critical_spareparts
        SET part_name = ?, machine_code = ?, category = ?, current_qty = ?, min_stock_qty = ?,
            unit = ?, unit_price_rp = ?, supplier = ?, last_restock_date = ?, notes = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        b.part_name ?? existing.part_name,
        b.machine_code ?? existing.machine_code,
        b.category ?? existing.category,
        nextQty,
        minQty,
        b.unit ?? existing.unit,
        b.unit_price_rp !== undefined ? Number(b.unit_price_rp) : existing.unit_price_rp,
        b.supplier ?? existing.supplier,
        b.last_restock_date ?? existing.last_restock_date,
        b.notes ?? existing.notes,
        id
      );
      const updated = db.prepare('SELECT * FROM critical_spareparts WHERE id = ?').get(id);
      recordAudit(db, req, { action: 'UPDATE_SPAREPART', entity: 'critical_spareparts', entity_id: updated.part_code, details: `Update stok ${updated.part_code}: ${updated.current_qty}/${updated.min_stock_qty}` });
      res.json({
        item: {
          ...updated,
          needs_reorder: updated.current_qty <= updated.min_stock_qty,
          stock_status: updated.current_qty <= 0 ? 'Habis' : updated.current_qty <= updated.min_stock_qty ? 'Pesan Ulang' : 'Aman',
        },
      });
    }
  );

  router.delete(
    '/spareparts/:id',
    requireRoles('pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const id = Number(req.params.id);
      const info = db.prepare('DELETE FROM critical_spareparts WHERE id = ?').run(id);
      if (!info.changes) return res.status(404).json({ error: 'Suku cadang tidak ditemukan.' });
      recordAudit(db, req, { action: 'DELETE_SPAREPART', entity: 'critical_spareparts', entity_id: id, details: `Hapus suku cadang #${id}` });
      res.json({ deleted: true });
    }
  );

  router.get('/safety-checklists', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM shift_safety_checklists ORDER BY check_date DESC, id DESC LIMIT 100').all();
    res.json({ items: rows });
  });

  router.post(
    '/safety-checklists',
    requireRoles('operator', 'supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const machineCode = String(b.machine_code || 'AGR-LET180B').trim();
      const loto = b.loto_verified === false || b.loto_verified === 0 ? 0 : 1;
      const magnet = b.magnet_cleaned === false || b.magnet_cleaned === 0 ? 0 : 1;
      const screen = b.screen_intact === false || b.screen_intact === 0 ? 0 : 1;
      const apd = b.apd_complete === false || b.apd_complete === 0 ? 0 : 1;
      const singleRule = b.single_pellet_rule_ok === false || b.single_pellet_rule_ok === 0 ? 0 : 1;
      const eStop = b.emergency_stop_tested === false || b.emergency_stop_tested === 0 ? 0 : 1;
      const allOk = loto && magnet && screen && apd && singleRule && eStop;
      const overallStatus = b.overall_status || (allOk ? 'AMAN' : !loto || !singleRule ? 'STOP' : 'PERLU_TINDAKAN');

      const info = db
        .prepare(`
          INSERT INTO shift_safety_checklists (
            check_date, shift, machine_code, loto_verified, magnet_cleaned, screen_intact,
            apd_complete, single_pellet_rule_ok, emergency_stop_tested, overall_status,
            checked_by, supervisor_signoff, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          b.check_date || new Date().toISOString().slice(0, 10),
          String(b.shift || 'Shift 1').trim(),
          machineCode,
          loto,
          magnet,
          screen,
          apd,
          singleRule,
          eStop,
          overallStatus,
          String(b.checked_by || req.user?.full_name || 'Gabriel').trim(),
          String(b.supervisor_signoff || '').trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM shift_safety_checklists WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, { action: 'CREATE_LOTO_CHECKLIST', entity: 'shift_safety_checklists', entity_id: created.id, details: `Checklist LOTO ${created.shift} (${created.machine_code}): ${created.overall_status}` });
      res.status(201).json({ item: created });
    }
  );

  router.get('/biosecurity', requireCapability('view_machines'), (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM vehicle_biosecurity_logs ORDER BY visit_date DESC, id DESC LIMIT 100').all();
    res.json({ items: rows });
  });

  router.post(
    '/biosecurity',
    requireRoles('operator', 'supervisor', 'pj_pabrik', 'manajer_proyek', 'direktur'),
    (req, res) => {
      const db = getDb();
      const b = req.body || {};
      const plate = String(b.vehicle_plate || '').trim().toUpperCase();
      if (!plate) return res.status(400).json({ error: 'Nomor polisi / identitas kendaraan wajib diisi.' });
      const sprayed = b.disinfectant_sprayed === false || b.disinfectant_sprayed === 0 ? 0 : 1;
      const footbath = b.footbath_used === false || b.footbath_used === 0 ? 0 : 1;
      const risk = String(b.asf_risk_level || (sprayed && footbath ? 'Rendah' : 'Tinggi')).trim();
      const cleared = b.cleared_to_enter !== undefined ? (b.cleared_to_enter ? 1 : 0) : sprayed && risk !== 'Tinggi' ? 1 : 0;

      const info = db
        .prepare(`
          INSERT INTO vehicle_biosecurity_logs (
            visit_date, visit_time, vehicle_plate, driver_name, origin_location, purpose,
            disinfectant_sprayed, footbath_used, asf_risk_level, cleared_to_enter, checked_by, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          b.visit_date || new Date().toISOString().slice(0, 10),
          String(b.visit_time || new Date().toTimeString().slice(0, 5)).trim(),
          plate,
          String(b.driver_name || '').trim(),
          String(b.origin_location || '').trim(),
          String(b.purpose || 'Pengiriman Bahan Baku').trim(),
          sprayed,
          footbath,
          risk,
          cleared,
          String(b.checked_by || req.user?.full_name || 'Gabriel').trim(),
          String(b.notes || '').trim()
        );
      const created = db.prepare('SELECT * FROM vehicle_biosecurity_logs WHERE id = ?').get(info.lastInsertRowid);
      recordAudit(db, req, { action: 'CREATE_BIOSECURITY', entity: 'vehicle_biosecurity_logs', entity_id: created.id, details: `Biosecurity ASF ${created.vehicle_plate} (${created.asf_risk_level}, ${created.cleared_to_enter ? 'IZIN MASUK' : 'DITOLAK'})` });
      res.status(201).json({ item: created });
    }
  );

  // =========================================================================
  // PRIORITAS 2 (WO-16): IDEMPOTENT OFFLINE BATCH SYNC (FLUTTER ANDROID)
  // =========================================================================
  router.post('/sync/offline-batch', requireAuth, (req, res) => {
    const db = getDb();
    const ops = Array.isArray(req.body?.operations) ? req.body.operations : [];
    if (!ops.length) {
      return res.status(400).json({ error: 'Daftar operasi offline (operations) tidak boleh kosong.' });
    }

    const config = getConfigMap(db);
    const emergencyStop = config.emergency_stop === '1';
    const results = [];
    let appliedCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;

    for (const op of ops) {
      const clientOpId = String(op.client_op_id || '').trim();
      const opType = String(op.type || '').trim();
      const b = op.payload || {};

      try {
        if (opType === 'production') {
          if (emergencyStop) {
            errorCount += 1;
            results.push({ client_op_id: clientOpId, type: opType, status: 'error', error: 'EMERGENCY STOP K3 AKTIF — produksi diblokir.' });
            continue;
          }
          if (clientOpId) {
            const dup = db.prepare('SELECT id, batch_code FROM production_logs WHERE client_op_id = ? LIMIT 1').get(clientOpId);
            if (dup) {
              duplicateCount += 1;
              results.push({ client_op_id: clientOpId, type: opType, status: 'duplicate_skipped', id: dup.id, batch_code: dup.batch_code });
              continue;
            }
          }
          const prodDate = b.prod_date || new Date().toISOString().slice(0, 10);
          const expiryDate = b.expiry_date || addDays(prodDate, 90);
          const materialsMap = getMaterialsMap(db);
          const prodStats = computeProductionStats(db);
          const formulaResult = solveAllFormulas(materialsMap, { ...config, actual_yield_ratio: prodStats.valid_yield_pct / 100 });
          const evalRes = evaluateProductionBatch(b, formulaResult, config);
          const countOnDate = db.prepare('SELECT COUNT(*) AS cnt FROM production_logs WHERE prod_date = ?').get(prodDate).cnt;
          const batchCode = b.batch_code || `MRT-${prodDate.replace(/-/g, '')}-${String(countOnDate + 1).padStart(2, '0')}`;
          const info = db
            .prepare(`
              INSERT INTO production_logs (
                batch_code, prod_date, expiry_date, session, variant,
                jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
                total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
                moisture_dough_pct, moisture_dry_pct, qc_status, formula_max_diff, formula_compliant,
                flag, valid_batch, operator_name, notes, weight_variance_pct, client_op_id
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              batchCode,
              prodDate,
              expiryDate,
              b.session || 'Pagi',
              b.variant || 'Grower',
              Number(b.jagung_kg || 0),
              Number(b.dedak_kg || 0),
              Number(b.tepung_ikan_kg || 0),
              Number(b.mineral10_kg || 0),
              Number(b.pigmix_kg || 0),
              Number(b.lignobond_kg || 0),
              evalRes.total_input_kg,
              Number(b.output_sak25 || 0),
              Number(b.output_sak50 || 0),
              b.weighed_kg !== undefined && b.weighed_kg !== '' ? Number(b.weighed_kg) : null,
              evalRes.effective_kg,
              evalRes.yield_pct,
              b.moisture_dough_pct !== undefined && b.moisture_dough_pct !== '' ? Number(b.moisture_dough_pct) : null,
              b.moisture_dry_pct !== undefined && b.moisture_dry_pct !== '' ? Number(b.moisture_dry_pct) : null,
              evalRes.qc_status,
              evalRes.formula_max_diff,
              evalRes.formula_compliant,
              evalRes.flag,
              evalRes.valid_batch,
              b.operator_name || req.user?.full_name || 'Gabriel',
              b.notes || '',
              evalRes.weight_variance_pct,
              clientOpId
            );
          const created = db.prepare('SELECT * FROM production_logs WHERE id = ?').get(info.lastInsertRowid);
          syncFinishedGoodsLot(db, created);
          appliedCount += 1;
          results.push({ client_op_id: clientOpId, type: opType, status: 'applied', id: created.id, batch_code: created.batch_code });
        } else if (opType === 'receipt') {
          if (clientOpId) {
            const dup = db.prepare('SELECT id, doc_number FROM stock_receipts WHERE client_op_id = ? LIMIT 1').get(clientOpId);
            if (dup) {
              duplicateCount += 1;
              results.push({ client_op_id: clientOpId, type: opType, status: 'duplicate_skipped', id: dup.id });
              continue;
            }
          }
          const materialCode = String(b.material_code || '').toUpperCase();
          const weightKg = Number(b.weight_kg || 0);
          if (!materialCode || weightKg <= 0) throw new Error('material_code & weight_kg > 0 wajib.');
          const receiptDate = b.receipt_date || new Date().toISOString().slice(0, 10);
          const gateStatus = ['LULUS', 'KARANTINA', 'TOLAK_RETUR'].includes(String(b.qc_gate_status || 'LULUS').toUpperCase())
            ? String(b.qc_gate_status || 'LULUS').toUpperCase()
            : 'LULUS';
          const info = db
            .prepare(`
              INSERT INTO stock_receipts (
                receipt_date, material_code, sacks_50kg, weight_kg, price_per_kg, supplier,
                doc_number, notes, created_by, lot_code, moisture_pct, qc_gate_status, inspected_by, client_op_id
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              receiptDate,
              materialCode,
              round(weightKg / 50, 2),
              weightKg,
              Number(b.price_per_kg || 0),
              String(b.supplier || '').trim(),
              String(b.doc_number || `RCV-${receiptDate.replace(/-/g, '')}`).trim(),
              String(b.notes || '').trim(),
              req.user?.full_name || 'Gabriel',
              String(b.lot_code || `LOT-${materialCode.slice(0, 3)}-${receiptDate.replace(/-/g, '')}`).trim(),
              b.moisture_pct !== undefined && b.moisture_pct !== '' ? Number(b.moisture_pct) : null,
              gateStatus,
              req.user?.full_name || 'Gabriel',
              clientOpId
            );
          appliedCount += 1;
          results.push({ client_op_id: clientOpId, type: opType, status: 'applied', id: info.lastInsertRowid });
        } else if (opType === 'preprocess') {
          const mEnd = b.moisture_end_pct !== undefined && b.moisture_end_pct !== '' ? Number(b.moisture_end_pct) : null;
          const alarmFlag = mEnd !== null && mEnd > 14.0 ? 1 : 0;
          const info = db
            .prepare(`
              INSERT INTO preprocess_logs (
                log_date, process_type, batch_code, material_code, wet_weight_kg, dry_weight_kg,
                moisture_start_pct, moisture_end_pct, alarm_flag, operator_name, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              b.log_date || new Date().toISOString().slice(0, 10),
              b.process_type || 'Pengeringan Jagung',
              b.batch_code || '',
              String(b.material_code || 'JAGUNG').toUpperCase(),
              Number(b.wet_weight_kg || 0),
              Number(b.dry_weight_kg || 0),
              b.moisture_start_pct !== undefined ? Number(b.moisture_start_pct) : null,
              mEnd,
              alarmFlag,
              req.user?.full_name || 'Gabriel',
              b.notes || ''
            );
          appliedCount += 1;
          results.push({ client_op_id: clientOpId, type: opType, status: 'applied', id: info.lastInsertRowid });
        } else if (opType === 'loto') {
          const info = db
            .prepare(`
              INSERT INTO shift_safety_checklists (
                check_date, shift, machine_code, loto_verified, magnet_cleaned, screen_intact,
                apd_complete, single_pellet_rule_ok, emergency_stop_tested, overall_status, checked_by, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              b.check_date || new Date().toISOString().slice(0, 10),
              b.shift || 'Shift 1',
              b.machine_code || 'AGR-LET180B',
              b.loto_verified === false ? 0 : 1,
              b.magnet_cleaned === false ? 0 : 1,
              b.screen_intact === false ? 0 : 1,
              b.apd_complete === false ? 0 : 1,
              b.single_pellet_rule_ok === false ? 0 : 1,
              b.emergency_stop_tested === false ? 0 : 1,
              b.overall_status || 'AMAN',
              req.user?.full_name || 'Gabriel',
              b.notes || ''
            );
          appliedCount += 1;
          results.push({ client_op_id: clientOpId, type: opType, status: 'applied', id: info.lastInsertRowid });
        } else {
          errorCount += 1;
          results.push({ client_op_id: clientOpId, type: opType, status: 'error', error: `Tipe operasi offline tidak dikenal: ${opType}` });
        }
      } catch (err) {
        errorCount += 1;
        results.push({ client_op_id: clientOpId, type: opType, status: 'error', error: err.message });
      }
    }

    recordAudit(db, req, {
      action: 'OFFLINE_BATCH_SYNC',
      entity: 'sync',
      entity_id: `ops_${ops.length}`,
      details: `Offline batch sync: ${appliedCount} diterapkan, ${duplicateCount} duplikat dilewati, ${errorCount} gagal.`,
    });

    res.json({
      applied: appliedCount,
      duplicate_skipped: duplicateCount,
      errors: errorCount,
      results,
      inventory: computeInventory(db),
    });
  });
}

module.exports = {
  registerW1Routes,
  evaluateSniCompliance,
};
