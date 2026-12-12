const { computeDashboard, computeInventory, getConfigMap } = require('./analyticsService');
const {
  refreshRootDriveFolder,
  syncFromGoogleSheets,
  DEFAULT_GDRIVE_ROOT_FOLDER_ID,
} = require('./googleConnector');
const { analyzeGoogleDriveFolder } = require('./gdriveAiAnalyzer');
const { CRITICAL_DATA_GAPS, calculateLandedCost } = require('./businessFrameworkService');
const { syncTechnicalAndDissertationDocs } = require('./docSyncService');

const DEFAULT_AUTOMATION_JOBS = [
  {
    job_key: 'gdrive_knowledge_watcher',
    code: 'AUTO-01',
    name: 'GDrive 16-Folder Knowledge Watcher & Version Auditor',
    description:
      'Memindai seluruh 16 folder aktif GDrive Proyek Marten (1.300+ dokumen) sambil mengecualikan _Arsip & 99_Arsip_Non_ePabrik dari false positive version sprawl, lalu menyusun backlog pengembangan aplikasi otomatis.',
    gdrive_sources: '01_Formulasi, 03_Pabrik_Pakan, 08_SDM_SOP, 22_Aplikasi, 23_Konsultasi (+11 folder aktif lainnya)',
    dev_impact:
      'Memastikan perubahan SOP, formulasi, roadmap ERP, dan riset internal di GDrive langsung terdeteksi sebagai sinyal pengembangan & update fitur ePabrik.',
    interval_minutes: 60,
    enabled: 1,
  },
  {
    job_key: 'sheets_drift_sync',
    code: 'AUTO-02',
    name: 'Multi-Sheet Operational Sync & Data Drift Guard',
    description:
      'Membandingkan angka operasional database ePabrik dengan spreadsheet sumber kebenaran di GDrive (Kalkulator_Bahan_Pakan_KPG_v3, kapasitas_bahan_kalkulator_1226v3, DB_Harga_Pakan_v2, PoC_Marten_v7) dan mendeteksi selisih data (drift).',
    gdrive_sources: '03_Pabrik_Pakan, 02_TDU_Ternak, 04_Supply_Chain, 21_Nota Belanja',
    dev_impact:
      'Menjaga Single Source of Truth antara spreadsheet lapangan tim KPG dan database SQLite aplikasi tanpa sinkronisasi manual berulang.',
    interval_minutes: 30,
    enabled: 1,
  },
  {
    job_key: 'smart_reorder_guard',
    code: 'AUTO-03',
    name: 'Smart Procurement Reorder & Landed Cost Guard (32 Hari)',
    description:
      'Mengevaluasi hari cakupan seluruh bahan baku terhadap ambang Lead Time 25 hari + Safety Stock 7 hari (32 hari), mengecek opsi Landed Cost (Nabire vs Malang/Supiori), dan otomatis membuat draf FORM_PR tanpa duplikasi.',
    gdrive_sources: '03_Pabrik_Pakan/kapasitas_bahan_kalkulator_1226v3, 04_Supply_Chain, 06_PR_KPG',
    dev_impact:
      'Mengubah data stok & rumus reorder GDrive menjadi aksi pengadaan proaktif (Draft FORM_PR + routing wewenang Theo/Pak Eng Go).',
    interval_minutes: 120,
    enabled: 1,
  },
  {
    job_key: 'qms_qc_pm_watchdog',
    code: 'AUTO-04',
    name: 'QMS Yield/QC Anomaly Detector, Auto-NCR & PM Watchdog',
    description:
      'Mengaudit log produksi terbaru terhadap standar SOP v1.4 (Yield <98%, Kadar Air >14%, deviasi formula >1,5 poin) dan jam kerja mesin untuk otomatis menerbitkan tiket NCR/CAPA & eskalasi roller Level 1→2→3.',
    gdrive_sources: '08_SDM_SOP/SOP_MARTEN_Prosedur_Rinci_v1.4_Terkendali, 03_Pabrik_Pakan/Skenario_3_Shift',
    dev_impact:
      'Menjalankan kepatuhan QMS SOP v1.4 secara otomatis di belakang layar sehingga temuan mutu dan perawatan mesin tidak terlewat.',
    interval_minutes: 15,
    enabled: 1,
  },
  {
    job_key: 'sdm_stes_intelligence_pulse',
    code: 'AUTO-05',
    name: 'SDM OAP Autonomy & STES Development Readiness Pulse',
    description:
      'Mengevaluasi 4 ukuran perilaku teramati Pelepasan Bertahap SDM OAP Mandiri (5 Jan–Mei 2027), mengaudit 8 Isian Kosong Kritis pengembangan aplikasi, dan menjaga metrik Living Document STES tetap mutakhir.',
    gdrive_sources: '23_Konsultasi/KPG_Lessons_Learned_SDM_OAP_Mandiri_v2, 05_Evaluasi_Bulanan, 22_Aplikasi',
    dev_impact:
      'Memperkuat arah pengembangan fitur aplikasi & pembinaan SDM OAP berbasis data aktual (tanpa asumsi) untuk publikasi STES & transisi mandiri.',
    interval_minutes: 240,
    enabled: 1,
  },
  {
    job_key: 'doc_biweekly_sync',
    code: 'AUTO-06',
    name: 'Living Documentation & Disertasi S3 Bi-Weekly Sync (2×/Minggu)',
    description:
      'Secara otomatis memperbarui & menyinkronkan seluruh Dokumen Teknis (URS/ARS .md/.docx/.xlsx) dan Naskah Disertasi S3 (PBPM · PALM · ASSET+STES=Abad21 .docx & AI-Handoff .md) dengan kondisi aplikasi terkini minimal 2× seminggu (setiap 84 jam).',
    gdrive_sources: '22_Aplikasi, docs/spesifikasi-awal, docs/disertasi',
    dev_impact:
      'Menjamin dokumentasi teknis, backlog SE, dan naskah disertasi ilmiah selalu selaras dengan perubahan terbaru fitur & database ePabrik.',
    interval_minutes: 5040,
    enabled: 1,
  },
];

let schedulerTimer = null;
let schedulerStartedAt = null;
let isTickRunning = false;

function addMinutesIso(dateObj, minutes) {
  return new Date(dateObj.getTime() + Math.max(1, Number(minutes || 60)) * 60 * 1000).toISOString();
}

function ensureAutomationJobsSeeded(db) {
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO automation_jobs (
      job_key, code, name, description, gdrive_sources, dev_impact,
      interval_minutes, enabled, status, next_run_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Siap', ?)
  `);
  const updateMetaStmt = db.prepare(`
    UPDATE automation_jobs
    SET code = ?, name = ?, description = ?, gdrive_sources = ?, dev_impact = ?, updated_at = CURRENT_TIMESTAMP
    WHERE job_key = ? AND (name != ? OR description != ? OR gdrive_sources != ?)
  `);
  const now = new Date();
  for (const job of DEFAULT_AUTOMATION_JOBS) {
    insertStmt.run(
      job.job_key,
      job.code,
      job.name,
      job.description,
      job.gdrive_sources,
      job.dev_impact,
      job.interval_minutes,
      job.enabled,
      addMinutesIso(now, job.interval_minutes)
    );
    updateMetaStmt.run(
      job.code,
      job.name,
      job.description,
      job.gdrive_sources,
      job.dev_impact,
      job.job_key,
      job.name,
      job.description,
      job.gdrive_sources
    );
  }
}

/**
 * Inserts an automation alert idempotently (skips if an open/active alert with the same fingerprint exists).
 */
function upsertAutomationAlert(
  db,
  {
    job_key,
    fingerprint,
    severity = 'Sedang',
    category = 'Pengembangan',
    title,
    message,
    source_folder = '',
    target_module = 'kerangka',
    action_payload = {},
  }
) {
  if (fingerprint) {
    const existing = db
      .prepare(
        "SELECT id FROM automation_alerts WHERE alert_fingerprint = ? AND status IN ('Baru', 'Ditindaklanjuti') LIMIT 1"
      )
      .get(fingerprint);
    if (existing) return false;
  }
  db.prepare(`
    INSERT INTO automation_alerts (
      job_key, alert_fingerprint, severity, category, title, message,
      source_folder, target_module, action_payload_json, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Baru')
  `).run(
    job_key,
    fingerprint || '',
    severity,
    category,
    title,
    message,
    source_folder,
    target_module,
    JSON.stringify(action_payload || {})
  );
  return true;
}

async function runGdriveKnowledgeWatcher(db, { allowLive = false } = {}) {
  const scan = await refreshRootDriveFolder(db, { allowLive });
  const analysis = await analyzeGoogleDriveFolder(db);
  let alertsCreated = 0;

  if (scan.new_files > 0 || scan.updated_files > 0) {
    const sampleNames = (scan.newly_changed_sample || [])
      .slice(0, 4)
      .map((x) => `${x.subfolder_code}/${x.name}`)
      .join(', ');
    if (
      upsertAutomationAlert(db, {
        job_key: 'gdrive_knowledge_watcher',
        fingerprint: `gdrive-delta-${scan.total_scanned}-${scan.new_files}-${scan.updated_files}`,
        severity: 'Info',
        category: 'Pengembangan',
        title: `Pembaruan Dokumen Internal GDrive Terdeteksi (${scan.new_files} Baru, ${scan.updated_files} Diubah)`,
        message: `Crawler 16 folder aktif (${DEFAULT_GDRIVE_ROOT_FOLDER_ID}) memindai ${scan.total_scanned} item via ${scan.transport}. Contoh: ${sampleNames || 'Indeks diperbarui'}.`,
        source_folder: 'Proyek Marten - Pakan Babi KPG',
        target_module: 'gdrive',
        action_payload: { new_files: scan.new_files, updated_files: scan.updated_files },
      })
    ) {
      alertsCreated += 1;
    }
  }

  const sprawlCount = (analysis.version_sprawl || []).length;
  if (sprawlCount > 0) {
    const topGroup = analysis.version_sprawl[0];
    if (
      upsertAutomationAlert(db, {
        job_key: 'gdrive_knowledge_watcher',
        fingerprint: `gdrive-sprawl-${sprawlCount}`,
        severity: 'Sedang',
        category: 'Tata Kelola Data',
        title: `${sprawlCount} Kelompok File Multi-Versi Terdeteksi di 16 Folder Aktif GDrive`,
        message: `Kelompok terbesar: "${topGroup.canonical_file?.name}" (${topGroup.total_versions} versi; file di _Arsip & 99_Arsip_Non_ePabrik sudah dikecualikan). Tetapkan file kanonik tunggal.`,
        source_folder: '01_Formulasi / 03_Pabrik_Pakan / 08_SDM_SOP',
        target_module: 'ai_wa',
        action_payload: { sprawl_groups: sprawlCount, top_canonical: topGroup.canonical_file?.name },
      })
    ) {
      alertsCreated += 1;
    }
  }

  // Detect recent app roadmap / consultation docs to feed dev backlog
  const devFiles = db
    .prepare(
      "SELECT name, subfolder_code, modified_time FROM gdrive_files WHERE subfolder_code IN ('22_Aplikasi', '23_Konsultasi', '08_SDM_SOP') AND mime_type != 'application/vnd.google-apps.folder' ORDER BY modified_time DESC LIMIT 5"
    )
    .all();

  if (devFiles.length > 0) {
    if (
      upsertAutomationAlert(db, {
        job_key: 'gdrive_knowledge_watcher',
        fingerprint: `gdrive-dev-signals-${devFiles[0].name}`,
        severity: 'Info',
        category: 'Pengembangan',
        title: `Sinyal Pengembangan Aplikasi dari Folder 22_Aplikasi, 23_Konsultasi & 08_SDM_SOP`,
        message: `Dokumen acuan terbaru: ${devFiles.map((d) => `${d.subfolder_code}/${d.name}`).join(' · ')}. Pastikan fitur ERP, SOP v1.4, dan Pelepasan Bertahap SDM OAP tetap selaras.`,
        source_folder: '22_Aplikasi & 23_Konsultasi',
        target_module: 'kerangka',
        action_payload: { latest_dev_docs: devFiles },
      })
    ) {
      alertsCreated += 1;
    }
  }

  return {
    items_scanned: scan.total_scanned,
    actions_taken: 1 + (scan.new_files > 0 ? 1 : 0),
    alerts_created: alertsCreated,
    summary: `Pindai ${scan.subfolders_scanned} subfolder (${scan.total_scanned} file via ${scan.transport}); terdeteksi ${sprawlCount} kelompok multi-versi & ${alertsCreated} temuan baru.`,
    details: {
      transport: scan.transport,
      subfolders_scanned: scan.subfolders_scanned,
      new_files: scan.new_files,
      updated_files: scan.updated_files,
      sprawl_groups: sprawlCount,
    },
  };
}

async function runSheetsDriftSync(db, { allowLive = false } = {}) {
  const prodCountBefore = db.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt;
  const salesCount = db.prepare('SELECT COUNT(*) AS cnt FROM sales_transactions').get().cnt;
  const pocCount = db.prepare('SELECT COUNT(*) AS cnt FROM farm_poc_trials').get().cnt;
  const compCount = db.prepare('SELECT COUNT(*) AS cnt FROM competitor_benchmarks').get().cnt;

  let liveSynced = false;
  let syncMode = 'audit_lokal';
  let actionsTaken = 0;
  let alertsCreated = 0;

  if (allowLive) {
    try {
      await syncFromGoogleSheets(db);
      liveSynced = true;
      syncMode = 'live_gsheets_pull';
      actionsTaken += 1;
    } catch {
      syncMode = 'audit_lokal_fallback';
    }
  }

  const prodCountAfter = db.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt;
  const latestBatch = db.prepare('SELECT prod_date, batch_code FROM production_logs ORDER BY prod_date DESC, id DESC LIMIT 1').get();
  const latestDriveCalc = db
    .prepare(
      "SELECT name, modified_time FROM gdrive_files WHERE name LIKE '%kapasitas_bahan_kalkulator%' OR name LIKE '%Kalkulator_Bahan_Pakan%' ORDER BY modified_time DESC LIMIT 1"
    )
    .get();

  // Check if GDrive calculator sheet is newer than latest production log date
  const driveDate = (latestDriveCalc?.modified_time || '').slice(0, 10);
  const prodDate = (latestBatch?.prod_date || '').slice(0, 10);
  if (driveDate && prodDate && driveDate > prodDate) {
    if (
      upsertAutomationAlert(db, {
        job_key: 'sheets_drift_sync',
        fingerprint: `sheet-drift-${driveDate}-${prodDate}`,
        severity: 'Tinggi',
        category: 'Sinkronisasi Data',
        title: `Data Drift Terdeteksi: Spreadsheet GDrive (${driveDate}) Lebih Baru dari Log Aplikasi (${prodDate})`,
        message: `File "${latestDriveCalc.name}" diperbarui pada ${driveDate}, sedangkan batch terakhir di ePabrik tercatat ${prodDate} (${latestBatch?.batch_code || '-'}). Jalankan sinkronisasi Google Sheets agar stok & kapasitas tetap sinkron.`,
        source_folder: '03_Pabrik_Pakan',
        target_module: 'gdrive',
        action_payload: { drive_file: latestDriveCalc.name, drive_date: driveDate, local_date: prodDate },
      })
    ) {
      alertsCreated += 1;
    }
  }

  // Audit competitor & PoC freshness
  const kpgBench = db.prepare("SELECT price_nabire_kg FROM competitor_benchmarks WHERE brand LIKE '%KPG%' LIMIT 1").get();
  const cp552 = db.prepare("SELECT price_nabire_kg FROM competitor_benchmarks WHERE product_name LIKE '%552%' LIMIT 1").get();
  if (kpgBench && cp552 && cp552.price_nabire_kg > 0) {
    const savingPct = Math.round(((cp552.price_nabire_kg - kpgBench.price_nabire_kg) / cp552.price_nabire_kg) * 1000) / 10;
    actionsTaken += 1;
    if (savingPct < 20) {
      if (
        upsertAutomationAlert(db, {
          job_key: 'sheets_drift_sync',
          fingerprint: `comp-margin-narrow-${savingPct}`,
          severity: 'Sedang',
          category: 'Komersial',
          title: `Selisih Harga MARTEN vs CP 552 Menyempit (${savingPct}%)`,
          message: `Keunggulan harga MARTEN terhadap CP Hi-Gro 552 turun di bawah 20%. Tinjau kembali HPP & DB_Harga_Pakan_v2 di folder 04_Supply_Chain.`,
          source_folder: '04_Supply_Chain',
          target_module: 'kerangka',
        })
      ) {
        alertsCreated += 1;
      }
    }
  }

  const totalScanned = prodCountAfter + salesCount + pocCount + compCount;
  return {
    items_scanned: totalScanned,
    actions_taken: actionsTaken + 1,
    alerts_created: alertsCreated,
    summary: `Audit konsistensi (${syncMode}): ${prodCountAfter} batch (${prodCountAfter - prodCountBefore >= 0 ? '+' : ''}${prodCountAfter - prodCountBefore}), ${salesCount} transaksi kas, ${pocCount} PoC ternak, ${compCount} benchmark kompetitor. ${alertsCreated} drift/alert baru.`,
    details: {
      live_synced: liveSynced,
      sync_mode: syncMode,
      latest_batch_date: prodDate,
      latest_drive_calc_date: driveDate,
    },
  };
}

async function runSmartReorderGuard(db) {
  const inventory = computeInventory(db, 'Grower');
  const cfg = getConfigMap(db);
  const theoLimit = Number(cfg.theo_budget_limit_rp || 2500000);
  const landedJagung = calculateLandedCost({ mode: 'jagung_kontainer' });

  let actionsTaken = 0;
  let alertsCreated = 0;
  const criticalItems = [];

  for (const item of inventory.items || []) {
    const covDays = Number(item.coverage_days ?? 999);
    const curKg = Number(item.current_kg ?? 0);
    const reorderPt = Number(item.reorder_point_kg ?? 0);
    const isCritical =
      item.status === 'Kritis' ||
      item.status === 'Pesan Ulang' ||
      covDays < Number(inventory.reorder_window_days || 32);
    if (!isCritical) continue;

    const deficitKg = Math.max(0, reorderPt - curKg);
    const orderKg = Math.max(250, Math.ceil(Math.max(deficitKg, reorderPt * 0.5, 250) / 50) * 50);

    criticalItems.push({
      code: item.code,
      name: item.name,
      coverage_days: covDays,
      current_kg: curKg,
      reorder_point_kg: reorderPt,
      recommended_order_kg: orderKg,
    });

    // Check if there is already an open/draft PR for this material
    const existingPr = db
      .prepare(
        "SELECT id, pr_number FROM purchase_requests WHERE LOWER(item_name) LIKE ? AND status IN ('Draft Otomatis', 'Diajukan', 'Disetujui') LIMIT 1"
      )
      .get(`%${item.name.toLowerCase().split(' ')[0]}%`);

    const estCost = Math.round(orderKg * Number(item.price_per_kg || 6000));
    const approvalTier = estCost > theoLimit ? 'Pak Eng Go (> Rp 2,5 jt)' : 'Theo (≤ Rp 2,5 jt)';

    if (!existingPr && orderKg > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const prCode = `PR-AUTO-${today.replace(/-/g, '')}-${item.code.slice(0, 5)}`;
      const existsCode = db.prepare('SELECT id FROM purchase_requests WHERE pr_number = ?').get(prCode);
      if (!existsCode) {
        const landedNote =
          item.code === 'JAGUNG'
            ? ` | Opsi Malang Pipil: Rp ${landedJagung.scenario_b_pipil.landed_cost_per_kg}/kg (${landedJagung.scenario_b_pipil.verdict})`
            : item.code === 'TEPUNG_IKAN'
              ? ' | Waspada musiman Ikan Wadio/Supiori — kontrak bulanan Makassar disarankan'
              : '';
        db.prepare(`
          INSERT INTO purchase_requests (
            pr_number, req_date, item_name, category, quantity, unit, estimated_cost,
            supplier, approval_tier, status, requested_by, notes
          ) VALUES (?, ?, ?, 'Bahan Baku', ?, 'kg', ?, ?, ?, 'Draft Otomatis', 'AUTO-03 Reorder Guard', ?)
        `).run(
          prCode,
          today,
          `${item.name} (Reorder 32 Hari)`,
          orderKg,
          estCost,
          item.code === 'TEPUNG_IKAN' ? 'Pemasok Makassar / Pak Ernes Wadio' : 'Mitra Lokal Nabire / Malang',
          approvalTier,
          `Dibuat otomatis oleh AUTO-03: sisa stok ${Math.round(curKg)} kg (${covDays} hari cakupan < 32 hari)${landedNote}`
        );
        actionsTaken += 1;
      }
    }

    if (
      upsertAutomationAlert(db, {
        job_key: 'smart_reorder_guard',
        fingerprint: `reorder-${item.code}-${item.status}`,
        severity: covDays <= 14 ? 'Kritis' : 'Tinggi',
        category: 'Pengadaan & Stok',
        title: `Bahan Baku ${item.name}: Cakupan ${covDays} Hari (< Ambang 32 Hari)`,
        message: `Sisa stok ${Math.round(curKg).toLocaleString('id-ID')} kg (titik pesan ulang ${Math.round(reorderPt).toLocaleString('id-ID')} kg). Rekomendasi pesan ulang ${orderKg.toLocaleString('id-ID')} kg (estimasi Rp ${estCost.toLocaleString('id-ID')} → wewenang ${approvalTier}).${existingPr ? ` Sudah terhubung ke ${existingPr.pr_number}.` : ' Draf FORM_PR otomatis telah dibuat.'}`,
        source_folder: '03_Pabrik_Pakan & 04_Supply_Chain',
        target_module: 'stok',
        action_payload: { material_code: item.code, order_kg: orderKg, estimated_cost: estCost, approval_tier: approvalTier },
      })
    ) {
      alertsCreated += 1;
    }
  }

  // Also evaluate 3-shift ramp-up readiness (798 kg/hari dry output from kapasitas_bahan_kalkulator_1226v3)
  const jagungItem = (inventory.items || []).find((i) => i.code === 'JAGUNG');
  if (jagungItem) {
    const jagung3ShiftDailyKg = 798 * 0.56; // ~447 kg/hari Jagung pada skenario 3 shift
    const cov3ShiftDays = Math.round((Number(jagungItem.current_kg || 0) / jagung3ShiftDailyKg) * 10) / 10;
    if (cov3ShiftDays < 32) {
      const needKg3Shift = Math.ceil((32 * jagung3ShiftDailyKg - Number(jagungItem.current_kg || 0)) / 50) * 50;
      if (
        upsertAutomationAlert(db, {
          job_key: 'smart_reorder_guard',
          fingerprint: `reorder-3shift-JAGUNG-${Math.floor(cov3ShiftDays)}`,
          severity: 'Tinggi',
          category: 'Pengadaan & Stok',
          title: `Simulasi 3-Shift (kapasitas_bahan_kalkulator_1226v3): Stok Jagung Hanya Cukup ${cov3ShiftDays} Hari`,
          message: `Pada laju saat ini Jagung cukup ${jagungItem.coverage_days} hari, namun jika naik ke Skenario 3-Shift (798 kg/hari), sisa ${Math.round(jagungItem.current_kg).toLocaleString('id-ID')} kg hanya bertahan ${cov3ShiftDays} hari (<32 hari). Butuh tambahan ~${needKg3Shift.toLocaleString('id-ID')} kg (Opsi Pipil Malang: Rp ${landedJagung.scenario_b_pipil.landed_cost_per_kg.toLocaleString('id-ID')}/kg vs Lokal Rp 6.000/kg).`,
          source_folder: '03_Pabrik_Pakan & 04_Supply_Chain',
          target_module: 'kerangka',
          action_payload: { scenario: '3_shift', coverage_days_3shift: cov3ShiftDays, need_kg: needKg3Shift },
        })
      ) {
        alertsCreated += 1;
        actionsTaken += 1;
      }
    }
  }

  return {
    items_scanned: (inventory.items || []).length,
    actions_taken: actionsTaken,
    alerts_created: alertsCreated,
    summary: `Evaluasi ${(inventory.items || []).length} bahan baku (ambang 32 hari + stress-test 3-shift): ${criticalItems.length} bahan kritis laju aktual, ${actionsTaken} aksi/simulasi, ${alertsCreated} peringatan baru.`,
    details: {
      critical_materials: criticalItems,
      limiting_material: inventory.capacity_from_stock?.limiting_material || '—',
      shortest_coverage_days: inventory.capacity_from_stock?.shortest_coverage_days ?? 0,
    },
  };
}

async function runQmsQcPmWatchdog(db) {
  const recentBatches = db
    .prepare('SELECT * FROM production_logs ORDER BY prod_date DESC, id DESC LIMIT 30')
    .all();
  const pmRows = db.prepare('SELECT * FROM machine_maintenance').all();

  let actionsTaken = 0;
  let alertsCreated = 0;
  let anomaliesFound = 0;

  // 1. Audit production batches for SOP-MTU-05 / SOP-MTU-08 triggers
  for (const b of recentBatches) {
    const lowYield = b.valid_batch === 1 && b.yield_pct !== null && b.yield_pct < 95;
    const highMoisture = b.moisture_dry_pct !== null && b.moisture_dry_pct > 14;
    const formulaFail = b.formula_compliant === 0 && Number(b.formula_max_diff || 0) > 2.0;

    if (!lowYield && !highMoisture && !formulaFail) continue;
    anomaliesFound += 1;

    const existingNcr = db.prepare('SELECT id FROM qms_ncr_capa WHERE batch_code = ? LIMIT 1').get(b.batch_code);
    if (!existingNcr) {
      const reasons = [];
      if (lowYield) reasons.push(`Yield rendah ${b.yield_pct}% (< 95%)`);
      if (highMoisture) reasons.push(`Kadar air kering ${b.moisture_dry_pct}% (> 14% tolak)`);
      if (formulaFail) reasons.push(`Deviasi formula ${b.formula_max_diff} poin (> ±2,0)`);

      const ncrNo = `NCR-AUTO-${String(b.batch_code || b.id).replace(/[^A-Za-z0-9]/g, '').slice(-10)}`;
      const existsNo = db.prepare('SELECT id FROM qms_ncr_capa WHERE ncr_number = ?').get(ncrNo);
      if (!existsNo) {
        db.prepare(`
          INSERT INTO qms_ncr_capa (
            ncr_number, report_date, source_type, batch_code, machine_code, severity,
            description, root_cause, disposition, capa_action, pic_name, due_date, status, created_by
          ) VALUES (?, ?, 'Produksi (Auto-QC)', ?, 'LET180B', ?, ?, ?, ?, ?, 'Theo', ?, 'Terbuka', 'AUTO-04 Watchdog')
        `).run(
          ncrNo,
          b.prod_date || new Date().toISOString().slice(0, 10),
          b.batch_code,
          highMoisture ? 'Kritis' : 'Sedang',
          `Anomali mutu pada batch ${b.batch_code} (${b.variant} · ${b.prod_date}): ${reasons.join('; ')}.`,
          'Perlu investigasi 5-Why: cek suhu air 85–95°C, celah roller/die, atau kalibrasi timbangan (SOP-MSN-03).',
          highMoisture ? 'Tahan / Pengeringan Ulang' : 'Rework / Evaluasi Yield',
          'Jalankan Checklist CHK-PRD-04 & pembersihan die/roller sesuai SOP Break Maintenance Level 1–2.',
          b.prod_date || new Date().toISOString().slice(0, 10)
        );
        actionsTaken += 1;
      }

      if (
        upsertAutomationAlert(db, {
          job_key: 'qms_qc_pm_watchdog',
          fingerprint: `ncr-batch-${b.batch_code}`,
          severity: highMoisture ? 'Kritis' : 'Tinggi',
          category: 'Mutu QMS (SOP v1.4)',
          title: `Auto-NCR Diterbitkan untuk Batch ${b.batch_code} (${reasons[0]})`,
          message: `Pelanggaran batas mutu SOP-MTU-05/08 terdeteksi pada ${b.batch_code}: ${reasons.join('; ')}. Tiket NCR & rekomendasi CAPA sudah tercatat di modul Kerangka Bisnis → QMS.`,
          source_folder: '08_SDM_SOP',
          target_module: 'kerangka',
          action_payload: { batch_code: b.batch_code, reasons },
        })
      ) {
        alertsCreated += 1;
      }
    }
  }

  // 2. Audit Preventive Maintenance machine hours & escalate roller SOP
  let overduePm = 0;
  for (const pm of pmRows) {
    const hoursSince = Number(pm.current_hours || 0) - Number(pm.last_service_hours || 0);
    const ratio = pm.interval_hours > 0 ? hoursSince / pm.interval_hours : 0;
    if (ratio >= 1.0 && pm.status !== 'Lewat Jadwal') {
      db.prepare("UPDATE machine_maintenance SET status = 'Lewat Jadwal', priority = 'Tinggi', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(pm.id);
      actionsTaken += 1;
    }
    if (ratio >= 0.9 || pm.status === 'Lewat Jadwal') {
      overduePm += 1;
      if (
        upsertAutomationAlert(db, {
          job_key: 'qms_qc_pm_watchdog',
          fingerprint: `pm-overdue-${pm.machine_code}-${pm.id}`,
          severity: ratio >= 1.0 ? 'Tinggi' : 'Sedang',
          category: 'Mesin & Maintenance',
          title: `Jadwal Servis ${pm.machine_code}: ${pm.task_name} (${Math.round(hoursSince)}/${pm.interval_hours} jam)`,
          message: `Mesin ${pm.machine_name} mencapai ${Math.round(ratio * 100)}% interval servis. Jalankan SOP Break Maintenance Roller (Level 1 Operator: buka baut 6/8, bersihkan penyaring bor 3 mm, WD-40 → jika macet eskalasi Level 2 Dion: gemuk Cobra → Level 3 Bengkel).`,
          source_folder: '03_Pabrik_Pakan & 08_SDM_SOP',
          target_module: 'mesin',
          action_payload: { machine_code: pm.machine_code, pm_id: pm.id, ratio: Math.round(ratio * 100) },
        })
      ) {
        alertsCreated += 1;
      }
    }
  }

  // 3. Audit Regulatory Compliance expiry <= 60 days (WO-13)
  let regExpiring = 0;
  const regRows = db.prepare('SELECT * FROM regulatory_compliance').all();
  const todayMs = Date.now();
  for (const reg of regRows) {
    if (!reg.expiry_date) continue;
    const expMs = Date.parse(`${reg.expiry_date}T00:00:00Z`);
    if (Number.isNaN(expMs)) continue;
    const daysLeft = Math.ceil((expMs - todayMs) / (24 * 60 * 60 * 1000));
    if (daysLeft <= 60) {
      regExpiring += 1;
      const severity = daysLeft <= 0 ? 'Kritis' : daysLeft <= 30 ? 'Tinggi' : 'Sedang';
      if (
        upsertAutomationAlert(db, {
          job_key: 'qms_qc_pm_watchdog',
          fingerprint: `reg-expiry-${reg.reg_code}-${reg.expiry_date}`,
          severity,
          category: 'Regulasi & Legalitas',
          title:
            daysLeft <= 0
              ? `Izin ${reg.reg_code} Telah Kadaluarsa (${reg.expiry_date})`
              : `Izin ${reg.reg_code} Akan Berakhir dalam ${daysLeft} Hari (${reg.expiry_date})`,
          message: `${reg.title} (${reg.authority}) berstatus "${reg.status}" dengan batas ${reg.expiry_date}. Perbarui dokumen di folder 08_SDM_SOP/Izin_dan_Legalitas.`,
          source_folder: '08_SDM_SOP/Izin_dan_Legalitas',
          target_module: 'kerangka',
          action_payload: { reg_code: reg.reg_code, days_left: daysLeft, expiry_date: reg.expiry_date },
        })
      ) {
        alertsCreated += 1;
      }
    }
  }

  // 4. Audit FEFO Finished Goods Lots expiring <= 14 days & HOLD batches
  let fefoExpiring = 0;
  const lotRows = db
    .prepare("SELECT * FROM finished_goods_lots WHERE remaining_sak25 > 0 ORDER BY expiry_date ASC")
    .all();
  for (const lot of lotRows) {
    if (lot.qc_release_status === 'HOLD') {
      if (
        upsertAutomationAlert(db, {
          job_key: 'qms_qc_pm_watchdog',
          fingerprint: `lot-hold-${lot.batch_code}`,
          severity: 'Tinggi',
          category: 'QC Hold & Rilis',
          title: `Batch ${lot.batch_code} Berstatus HOLD (${lot.remaining_sak25} sak @25kg)`,
          message: `Batch ${lot.batch_code} (${lot.variant}) ditahan di karantina dan terkunci dari penjualan. Segera tentukan disposisi (RELEASED / REWORK / REJECTED).`,
          source_folder: '08_SDM_SOP',
          target_module: 'produksi',
          action_payload: { batch_code: lot.batch_code, status: 'HOLD' },
        })
      ) {
        alertsCreated += 1;
      }
      continue;
    }
    const expMs = Date.parse(`${lot.expiry_date}T00:00:00Z`);
    if (!Number.isNaN(expMs)) {
      const daysLeft = Math.ceil((expMs - todayMs) / (24 * 60 * 60 * 1000));
      if (daysLeft <= 14) {
        fefoExpiring += 1;
        if (
          upsertAutomationAlert(db, {
            job_key: 'qms_qc_pm_watchdog',
            fingerprint: `lot-fefo-${lot.batch_code}`,
            severity: daysLeft <= 0 ? 'Kritis' : 'Sedang',
            category: 'FEFO Gudang Jadi',
            title: `Lot FEFO ${lot.batch_code} Tersisa ${daysLeft} Hari Kadaluarsa (${lot.remaining_sak25} sak)`,
            message: `Prioritaskan distribusi FEFO untuk ${lot.batch_code} (${lot.variant}, exp ${lot.expiry_date}).`,
            source_folder: '03_Pabrik_Pakan',
            target_module: 'stok',
            action_payload: { batch_code: lot.batch_code, days_left: daysLeft },
          })
        ) {
          alertsCreated += 1;
        }
      }
    }
  }

  return {
    items_scanned: recentBatches.length + pmRows.length + regRows.length + lotRows.length,
    actions_taken: actionsTaken,
    alerts_created: alertsCreated,
    summary: `Audit ${recentBatches.length} batch, ${pmRows.length} PM, ${regRows.length} izin regulasi & ${lotRows.length} lot FEFO: ${anomaliesFound} anomali QC, ${overduePm} PM jatuh tempo, ${regExpiring} izin <=60 hr, ${fefoExpiring} lot FEFO <=14 hr.`,
    details: {
      batches_checked: recentBatches.length,
      anomalies_found: anomaliesFound,
      overdue_pm: overduePm,
      regulatory_expiring: regExpiring,
      fefo_expiring: fefoExpiring,
    },
  };
}

async function runSdmStesIntelligencePulse(db) {
  const staff = db.prepare('SELECT * FROM hr_profiles WHERE active = 1').all();
  const dashboard = computeDashboard(db);
  const risks = db.prepare("SELECT * FROM business_risks WHERE score >= 16 AND status != 'Selesai'").all();
  let actionsTaken = 0;
  let alertsCreated = 0;

  // Evaluate SDM OAP Autonomy (4 observable criteria + BMK)
  let readyNextStage = 0;
  let needCoaching = [];
  for (const s of staff) {
    const obsScore =
      (s.obs_log_same_day ? 1 : 0) +
      (s.obs_decision_authority ? 1 : 0) +
      (s.obs_proactive_report ? 1 : 0) +
      (s.obs_peer_coaching ? 1 : 0);
    const bmkAvg = Math.round(((s.bmk_bahasa || 70) + (s.bmk_matematika || 70) + (s.bmk_komputer || 68)) / 3);
    if (obsScore >= 3 && bmkAvg >= 75) {
      readyNextStage += 1;
    } else if (s.autonomy_stage === 'Dampingi' && obsScore <= 1) {
      needCoaching.push(`${s.full_name} (BMK ${bmkAvg}, Teramati ${obsScore}/4)`);
    }
  }

  if (needCoaching.length > 0) {
    if (
      upsertAutomationAlert(db, {
        job_key: 'sdm_stes_intelligence_pulse',
        fingerprint: `sdm-autonomy-coaching-${needCoaching.length}`,
        severity: 'Sedang',
        category: 'SDM OAP Mandiri',
        title: `Pelepasan Bertahap SDM OAP (5 Jan 2027): ${needCoaching.length} Staf Butuh Pendampingan BMK & Perilaku Teramati`,
        message: `Berdasarkan kerangka KPG_Lessons_Learned_SDM_OAP_Mandiri_v2: ${needCoaching.join('; ')}. Fokus latih pengisian log hari itu juga, keberanian mengambil keputusan sesuai kewenangan, dan laporan proaktif sebelum diminta.`,
        source_folder: '23_Konsultasi & 08_SDM_SOP',
        target_module: 'sdm',
        action_payload: { ready_next_stage: readyNextStage, need_coaching: needCoaching },
      })
    ) {
      alertsCreated += 1;
    }
  }

  // Track 8 Critical Data Gaps for App Development Readiness
  const openGaps = CRITICAL_DATA_GAPS.filter((g) => g.status !== 'Selesai');
  if (openGaps.length > 0) {
    if (
      upsertAutomationAlert(db, {
        job_key: 'sdm_stes_intelligence_pulse',
        fingerprint: `dev-data-gaps-${openGaps.length}`,
        severity: 'Info',
        category: 'Pengembangan',
        title: `Backlog Penguatan Data Aplikasi: ${openGaps.length} Isian Kritis dari Lampiran 2027 Perlu Dilengkapi`,
        message: `Prioritas tertinggi: (1) Uji lab proksimat + aflatoksin (Lab Undip/IPB), (2) Demo mesin ROT190 formula MARTEN, (3) Tagihan PLN riil kWh/bulan, & (4) Porsi demand Starter/Grower/Finisher. Lengkapi data ini agar proyeksi 2027 di aplikasi akurat 100%.`,
        source_folder: '03_Pabrik_Pakan/Lampiran_Pakan_Babi_2027_v1',
        target_module: 'kerangka',
        action_payload: { open_gaps_count: openGaps.length, high_risks: risks.length },
      })
    ) {
      alertsCreated += 1;
    }
  }

  // Record periodic STES revision heartbeat if not already logged today
  const today = new Date().toISOString().slice(0, 10);
  const existingRev = db
    .prepare("SELECT id FROM stes_revisions WHERE title LIKE 'Auto-Pulse STES%' AND date(created_at) = ? LIMIT 1")
    .get(today);
  if (!existingRev) {
    const revCount = db.prepare('SELECT COUNT(*) AS cnt FROM stes_revisions').get().cnt;
    db.prepare(`
      INSERT INTO stes_revisions (version, doc_key, title, changes_summary, author)
      VALUES (?, 'ALL', ?, ?, 'AUTO-05 STES Intelligence Pulse')
    `).run(
      `v2.0.${revCount + 1}`,
      `Auto-Pulse STES & Kerangka 16 Folder Aktif (${today})`,
      `Sinkronisasi otomatis metrik pabrik (Yield ${dashboard.production?.valid_yield_pct || 0}%, ${dashboard.production?.total_batches || 0} batch), ${readyNextStage}/${staff.length} staf siap tahap pelepasan berikutnya, & ${risks.length} risiko tinggi aktif.`
    );
    actionsTaken += 1;
  }

  return {
    items_scanned: staff.length + openGaps.length + risks.length,
    actions_taken: actionsTaken + 1,
    alerts_created: alertsCreated,
    summary: `Pulse SDM OAP & STES: ${readyNextStage}/${staff.length} staf siap naik tahap pelepasan, ${risks.length} risiko skor ≥16, ${openGaps.length} isian kritis backlog aplikasi terpantau.`,
    details: {
      staff_evaluated: staff.length,
      ready_next_stage: readyNextStage,
      high_risks_active: risks.length,
      open_data_gaps: openGaps.length,
    },
  };
}

/**
 * Runs a single automation job by key and records its execution history.
 */
async function runAutomationJob(db, jobKey, { triggerType = 'manual', allowLive = false } = {}) {
  ensureAutomationJobsSeeded(db);
  const job = db.prepare('SELECT * FROM automation_jobs WHERE job_key = ?').get(jobKey);
  if (!job) {
    throw new Error(`Automation '${jobKey}' tidak ditemukan.`);
  }

  const startedAt = new Date();
  db.prepare("UPDATE automation_jobs SET status = 'Berjalan', updated_at = CURRENT_TIMESTAMP WHERE job_key = ?").run(jobKey);

  try {
    let result;
    if (jobKey === 'gdrive_knowledge_watcher') {
      result = await runGdriveKnowledgeWatcher(db, { allowLive });
    } else if (jobKey === 'sheets_drift_sync') {
      result = await runSheetsDriftSync(db, { allowLive });
    } else if (jobKey === 'smart_reorder_guard') {
      result = await runSmartReorderGuard(db);
    } else if (jobKey === 'qms_qc_pm_watchdog') {
      result = await runQmsQcPmWatchdog(db);
    } else if (jobKey === 'sdm_stes_intelligence_pulse') {
      result = await runSdmStesIntelligencePulse(db);
    } else if (jobKey === 'doc_biweekly_sync') {
      const syncOut = syncTechnicalAndDissertationDocs(db, {
        triggerSource: `automation_${triggerType}`,
        author: 'AUTO-06 Bi-Weekly Doc Sync',
      });
      result = {
        items_scanned: syncOut.sqlite_table_count || 0,
        actions_taken: (syncOut.manifest?.files?.length || 4) + (syncOut.dissertation_files?.length || 2),
        alerts_created: 0,
        summary: syncOut.summary,
        details: {
          last_synced_at: syncOut.last_synced_at,
          next_scheduled_sync_at: syncOut.next_scheduled_sync_at,
          sync_count: syncOut.sync_count,
          git_commit: syncOut.git_commit,
          python_regenerated: syncOut.python_regenerated,
          note: syncOut.note,
        },
      };
    } else {
      const dash = computeDashboard(db);
      result = {
        items_scanned: Number(dash.kpi?.total_batches || 0) + Number(dash.task_summary?.total || 0),
        actions_taken: 1,
        alerts_created: 0,
        summary: `Otomasi kustom ${job.code} (${job.name}) selesai memantau sumber: ${job.gdrive_sources || 'Database ePabrik'}.`,
        details: {
          custom_job: true,
          sources: job.gdrive_sources,
          checked_at: new Date().toISOString(),
        },
      };
    }

    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());
    const nextRun = addMinutesIso(finishedAt, job.interval_minutes);

    db.prepare(`
      INSERT INTO automation_runs (
        job_key, trigger_type, started_at, finished_at, duration_ms,
        status, items_scanned, actions_taken, alerts_created, summary, details_json
      ) VALUES (?, ?, ?, ?, ?, 'Sukses', ?, ?, ?, ?, ?)
    `).run(
      jobKey,
      triggerType,
      startedAt.toISOString(),
      finishedAt.toISOString(),
      durationMs,
      result.items_scanned || 0,
      result.actions_taken || 0,
      result.alerts_created || 0,
      result.summary || 'Selesai',
      JSON.stringify(result.details || {})
    );

    db.prepare(`
      UPDATE automation_jobs
      SET status = 'Aktif',
          last_run_at = ?,
          next_run_at = ?,
          last_duration_ms = ?,
          last_summary = ?,
          run_count = run_count + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE job_key = ?
    `).run(finishedAt.toISOString(), nextRun, durationMs, result.summary || 'Selesai', jobKey);

    return {
      ok: true,
      job_key: jobKey,
      code: job.code,
      name: job.name,
      trigger_type: triggerType,
      duration_ms: durationMs,
      ...result,
    };
  } catch (err) {
    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());
    db.prepare(`
      INSERT INTO automation_runs (
        job_key, trigger_type, started_at, finished_at, duration_ms,
        status, items_scanned, actions_taken, alerts_created, summary, details_json
      ) VALUES (?, ?, ?, ?, ?, 'Gagal', 0, 0, 0, ?, ?)
    `).run(
      jobKey,
      triggerType,
      startedAt.toISOString(),
      finishedAt.toISOString(),
      durationMs,
      err.message,
      JSON.stringify({ error: err.message })
    );
    db.prepare(`
      UPDATE automation_jobs
      SET status = 'Gagal', last_run_at = ?, last_duration_ms = ?, last_summary = ?, updated_at = CURRENT_TIMESTAMP
      WHERE job_key = ?
    `).run(finishedAt.toISOString(), durationMs, `Gagal: ${err.message}`, jobKey);
    throw err;
  }
}

async function runAllAutomations(db, { triggerType = 'manual', allowLive = false } = {}) {
  ensureAutomationJobsSeeded(db);
  const jobs = db.prepare('SELECT job_key FROM automation_jobs WHERE enabled = 1 ORDER BY code ASC').all();
  const results = [];
  for (const j of jobs) {
    try {
      const r = await runAutomationJob(db, j.job_key, { triggerType, allowLive });
      results.push(r);
    } catch (err) {
      results.push({ ok: false, job_key: j.job_key, error: err.message });
    }
  }
  return {
    total_executed: results.length,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}

/**
 * Starts the real background scheduler loop inside the Node.js server.
 * Runs due jobs automatically based on each job's interval_minutes.
 */
function startAutomationScheduler(db, { tickMs = 60000, runInitialBootPass = true } = {}) {
  ensureAutomationJobsSeeded(db);
  if (schedulerTimer) return getSchedulerStatus();
  schedulerStartedAt = new Date().toISOString();

  async function tick() {
    if (isTickRunning) return;
    isTickRunning = true;
    try {
      const nowIso = new Date().toISOString();
      const dueJobs = db
        .prepare("SELECT job_key FROM automation_jobs WHERE enabled = 1 AND (next_run_at = '' OR next_run_at <= ?)")
        .all(nowIso);
      for (const j of dueJobs) {
        try {
          await runAutomationJob(db, j.job_key, { triggerType: 'scheduled', allowLive: false });
        } catch (err) {
          console.error(`[MARTEN Automation ${j.job_key}] error:`, err.message);
        }
      }
    } finally {
      isTickRunning = false;
    }
  }

  schedulerTimer = setInterval(tick, tickMs);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }

  if (runInitialBootPass) {
    const bootTimer = setTimeout(async () => {
      try {
        const runCount = db.prepare('SELECT COUNT(*) AS cnt FROM automation_runs').get().cnt;
        if (runCount === 0) {
          await runAllAutomations(db, { triggerType: 'startup', allowLive: false });
        }
      } catch (err) {
        console.error('[MARTEN Automation Startup Pass] error:', err.message);
      }
    }, 3000);
    if (typeof bootTimer.unref === 'function') {
      bootTimer.unref();
    }
  }

  return getSchedulerStatus();
}

function stopAutomationScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  schedulerStartedAt = null;
}

function getSchedulerStatus() {
  return {
    running: Boolean(schedulerTimer),
    started_at: schedulerStartedAt,
    tick_interval_sec: 60,
  };
}

function getAutomationsDashboard(db) {
  ensureAutomationJobsSeeded(db);
  const jobs = db.prepare('SELECT * FROM automation_jobs ORDER BY code ASC').all();
  const runs = db.prepare('SELECT * FROM automation_runs ORDER BY id DESC LIMIT 30').all();
  const alerts = db.prepare('SELECT * FROM automation_alerts ORDER BY id DESC LIMIT 60').all();

  const openAlerts = alerts.filter((a) => a.status === 'Baru' || a.status === 'Ditindaklanjuti');
  const criticalAlerts = openAlerts.filter((a) => a.severity === 'Kritis' || a.severity === 'Tinggi');
  const totalRuns = db.prepare('SELECT COUNT(*) AS cnt FROM automation_runs').get().cnt;
  const totalActions = db.prepare('SELECT COALESCE(SUM(actions_taken), 0) AS s FROM automation_runs').get().s;

  return {
    scheduler: getSchedulerStatus(),
    summary: {
      total_jobs: jobs.length,
      active_jobs: jobs.filter((j) => j.enabled === 1).length,
      total_runs: totalRuns,
      total_actions_taken: totalActions,
      open_alerts: openAlerts.length,
      high_priority_alerts: criticalAlerts.length,
    },
    jobs,
    alerts: alerts.map((a) => ({
      ...a,
      action_payload: (() => {
        try {
          return JSON.parse(a.action_payload_json || '{}');
        } catch {
          return {};
        }
      })(),
    })),
    recent_runs: runs.map((r) => ({
      ...r,
      details: (() => {
        try {
          return JSON.parse(r.details_json || '{}');
        } catch {
          return {};
        }
      })(),
    })),
  };
}

module.exports = {
  DEFAULT_AUTOMATION_JOBS,
  ensureAutomationJobsSeeded,
  runAutomationJob,
  runAllAutomations,
  startAutomationScheduler,
  stopAutomationScheduler,
  getSchedulerStatus,
  getAutomationsDashboard,
};
