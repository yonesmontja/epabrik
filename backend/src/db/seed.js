const fs = require('node:fs');
const path = require('node:path');
const { createDatabase } = require('./database');
const { hashPin } = require('../middleware/auth');
const { solveAllFormulas, evaluateProductionBatch } = require('../services/formulaEngine');
const {
  DEFAULT_GDRIVE_FOLDER_ID,
  DEFAULT_KALKULATOR_SHEET_ID,
  DEFAULT_SALES_SHEET_ID,
  DEFAULT_4W1H_SHEET_ID,
  upsertDriveFiles,
} = require('../services/googleConnector');
const { ensureDefaultStesRevisions } = require('../services/stesService');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function loadJsonData(filename) {
  const fullPath = path.join(__dirname, 'data', filename);
  if (!fs.existsSync(fullPath)) return [];
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function seedDatabase(db, { reset = false } = {}) {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (!reset && existingUsers.cnt > 0) {
    // Ensure new tables (machine_catalog, gdrive_files, stes_revisions, sync config) are populated on upgrade
    ensureNewTablesPopulated(db);
    return { seeded: false, reason: 'already_populated' };
  }

  db.exec('BEGIN TRANSACTION');
  try {
    if (reset) {
      const tables = [
        'hr_tdu_assessments',
        'hr_logbook',
        'hr_gantt_items',
        'hr_work_calendar',
        'hr_role_mappings',
        'hr_attendance_notes',
        'hr_training_logs',
        'hr_profiles',
        'media_assets',
        'dynamic_records',
        'dynamic_schemas',
        'audit_logs',
        'machine_maintenance',
        'stes_revisions',
        'sync_logs',
        'gdrive_files',
        'machine_catalog',
        'contacts',
        'tasks_4w1h',
        'safety_incidents',
        'pln_outages',
        'machines',
        'purchase_requests',
        'sales_transactions',
        'customers',
        'production_logs',
        'stock_receipts',
        'raw_materials',
        'system_config',
        'users',
      ];
      for (const t of tables) {
        db.exec(`DELETE FROM ${t}`);
        db.exec(`DELETE FROM sqlite_sequence WHERE name='${t}'`);
      }
    }

    // 1. Users (Real KPG MARTEN Team — default PIN: 1234)
    const users = [
      ['theo', 'Theo', 'pj_pabrik', 'Penanggung Jawab Pabrik (PJ)', 'Putuskan Sendiri (Operasional)', '1234', '0812-4001-0001', 0],
      ['gabriel', 'Gabriel', 'supervisor', 'Pelaksana Lapangan Senior', 'Operasi & QC Harian', '1234', '0812-4001-0002', 1],
      ['dion', 'Dion', 'manajer_proyek', 'Manajer Proyek & Formulator', 'Konsultasi & Approval Formula', '1234', '0812-4001-0003', 1],
      ['pak_eng', 'Pak Eng Go', 'direktur', 'Direktur PT KPG (Eskalasi Tertinggi)', 'Eskalasi Tertinggi', '1234', '0812-4001-0004', 0],
      ['shanti', 'Shanti', 'keuangan', 'Pengadaan & Keuangan (PR / UM Closingan)', 'Pengadaan & Kas', '1234', '0812-4001-0005', 0],
      ['jidon', 'Jidon', 'penjualan', 'Penjualan & Pemasaran', 'Penjualan & Agen', '1234', '0812-4001-0006', 0],
      ['pit', 'Pit', 'operator', 'Operator Pabrik Bersertifikat', 'Operator Mesin SOP', '1234', '0812-4001-0007', 1],
      ['jerry', 'Jerry', 'staf_uji_coba', 'Staf Lapangan (Masa Uji Coba)', 'Bantu Angkut/Jemur/Kemas (Dilarang Mesin Utama Sendiri)', '1234', '0812-4001-0008', 0],
    ];
    const insertUser = db.prepare(`
      INSERT INTO users (username, full_name, role, title, authority_level, pin_hash, phone, certified_operator)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of users) {
      insertUser.run(u[0], u[1], u[2], u[3], u[4], hashPin(u[5]), u[6], u[7]);
    }

    // 2. System Config (including Google Drive & Sheets Connector IDs)
    const configs = [
      ['active_scenario', 'B', 'Skenario Formulasi Aktif (A=Minyak, B=Tanpa Minyak)', 'formulasi'],
      ['fish_preset', 'v3', 'Preset Inklusi Tepung Ikan (v3=33/27/21, v9_1=35/27/18)', 'formulasi'],
      ['bekatul_ratio', '0.92', 'Rasio Bekatul dalam Dedak Custom (92% Bekatul : 8% Sekam)', 'formulasi'],
      ['lys_sid_ratio', '0.85', 'Rasio Lys SID terhadap Lys Total', 'formulasi'],
      ['lignobond_pct', '0.10', 'Dosis Lignobond Standar (%)', 'formulasi'],
      ['mineral10_pct', '1.00', 'Dosis Mineral-10 (%)', 'formulasi'],
      ['pigmix_pct', '0.50', 'Dosis Pigmix (%)', 'formulasi'],
      ['sell_price_kg', '10000', 'Harga Jual Standar per kg (Rp)', 'ekonomi'],
      ['mixer_capacity_kg', '100', 'Kapasitas Mixer AGR-MVT100 (kg/batch)', 'operasional'],
      ['yield_alarm_pct', '98', 'Ambang Alarm Yield Minimum (%)', 'operasional'],
      ['formula_tolerance_pts', '1.5', 'Toleransi Deviasi Komposisi Aktual vs Formula (poin %)', 'operasional'],
      ['lead_time_days', '25', 'Lead Time Pengadaan Kapal Surabaya–Nabire (hari)', 'stok'],
      ['safety_stock_days', '7', 'Safety Stock Bahan Baku (hari)', 'stok'],
      ['target_monthly_sak25', '600', 'Target Produksi Bulanan (sak 25 kg)', 'target'],
      ['target_min_sak50', '170', 'Target Minimum Serah Terima (sak 50 kg)', 'target'],
      ['target_stretch_sak50', '400', 'Target Stretch Serah Terima (sak 50 kg)', 'target'],
      ['workdays_per_month', '26', 'Hari Kerja per Bulan (Proyeksi)', 'target'],
      ['pln_power_va', '7700', 'Daya Listrik PLN Aktif Saat Ini (VA)', 'listrik'],
      ['pln_23kva_target_date', '2026-12-15', 'Target Aktivasi PLN 23 kVA 3-Fasa', 'listrik'],
      ['theo_budget_limit_rp', '2500000', 'Batas Wewenang Belanja & Lembur Theo (Rp)', 'wewenang'],
      ['emergency_stop', '0', 'Status Emergency Stop Produksi (K3)', 'k3'],
      ['gdrive_folder_id', DEFAULT_GDRIVE_FOLDER_ID, 'Google Drive Folder ID (03_Pabrik_Pakan)', 'integrasi'],
      ['gsheets_kalkulator_id', DEFAULT_KALKULATOR_SHEET_ID, 'Google Sheet ID Kalkulator_Bahan_Pakan_KPG_v3', 'integrasi'],
      ['gsheets_sales_id', DEFAULT_SALES_SHEET_ID, 'Google Sheet ID Laporan penjualan Pakan', 'integrasi'],
      ['gsheets_4w1h_id', DEFAULT_4W1H_SHEET_ID, 'Google Sheet ID 4W1H Serah Terima', 'integrasi'],
      ['gdrive_apps_script_url', '', 'Google Apps Script Web App Bridge URL (Opsional untuk folder privat di Docker)', 'integrasi'],
      ['google_api_key', '', 'Google Drive API Key (Opsional untuk folder link-shared)', 'integrasi'],
    ];
    const insertCfg = db.prepare('INSERT INTO system_config (key, value, label, category) VALUES (?, ?, ?, ?)');
    for (const c of configs) {
      insertCfg.run(c[0], c[1], c[2], c[3]);
    }

    // 3. Raw Materials (LITERASI v9_0 / Kalkulator_Bahan_Pakan_KPG_v3)
    const materials = [
      ['JAGUNG', 1, 'Jagung Kuning', 'Energi', 8.50, 3370, 2.20, 0.24, 0.18, 0.03, 0.28, 6000, 8000.0, 50, 1, 'LITERASI No.1; harga Nabire (Worksheet v9_1). Stok awal 8.000 kg.'],
      ['BEKATUL', 301, 'Bekatul Murni (Dedak Halus)', 'Energi', 12.50, 2870, 8.00, 0.52, 0.22, 0.05, 1.65, 3200, 0.0, 50, 1, 'Komponen Dedak Custom (92% bekatul). Harga vendor Rp 3.200/kg.'],
      ['SEKAM', 302, 'Sekam Padi Halus', 'Serat', 1.92, 300, 37.33, 0.03, 0.01, 0.10, 0.07, 1800, 500.0, 50, 0, 'Komponen Dedak Custom (8% sekam). Estimasi Rp 1.800/kg.'],
      ['TEPUNG_IKAN', 107, 'Tepung Ikan Banyuwangi', 'Protein', 40.00, 2954, 3.49, 2.99, 1.07, 2.63, 2.28, 6000, 0.0, 50, 1, 'LITERASI No.107: 40% bekatul + 2% minyak ikan + 58% ikan murni (belum uji lab).'],
      ['MINYAK', 106, 'Minyak Goreng Sawit', 'Energi', 0.0, 8100, 0.0, 0.0, 0.0, 0.0, 0.0, 40000, 0.0, 5, 0, 'LITERASI No.106; Rp 180.000/5L. Hanya digunakan pada Skenario A.'],
      ['LIGNOBOND', 103, 'Lignobond (Perekat Pelet)', 'Aditif', 0.0, 0, 0.0, 0.0, 0.0, 0.0, 0.0, 40500, 0.2, 25, 1, 'LITERASI No.103 (repack Shopee). SOP Air Panas: 0,20% (100g/50kg) dicampur kering.'],
      ['MINERAL10', 104, 'Mineral-10', 'Premix', 0.0, 0, 0.0, 0.0, 0.0, 0.0, 0.0, 10400, 20.0, 25, 1, 'LITERASI No.104. Dosis 1,00% semua fase.'],
      ['PIGMIX', 105, 'Pigmix', 'Premix', 0.0, 0, 0.0, 0.0, 0.0, 0.0, 0.0, 39500, 2.0, 25, 1, 'LITERASI No.105. Dosis 0,50% produksi riil.'],
    ];
    const insertMat = db.prepare(`
      INSERT INTO raw_materials (code, lit_no, name, category, cp_pct, me_kcal, cf_pct, lys_pct, met_pct, ca_pct, p_pct, price_per_kg, initial_stock_kg, sack_weight_kg, track_inventory, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of materials) {
      insertMat.run(...m);
    }

    // 4. Stock Receipts (Exact 17 Receipts from STOK sheet)
    const receipts = [
      ['2026-09-29', 'BEKATUL', 20, 1000, 3200, 'Penggilingan Lokal Nabire', 'RCV-20260929-01', 'Kedatangan bekatul awal'],
      ['2026-09-29', 'TEPUNG_IKAN', 180, 9000, 6000, 'Kapal Verizon (Surabaya)', 'PL/SBY/51AR-BA/2026.09/372972', '180 karung x 50 kg'],
      ['2026-09-29', 'MINERAL10', 12, 300, 10400, 'Kios 77 / Supplier SBY', 'RCV-20260929-03', 'Penerimaan Mineral-10'],
      ['2026-09-29', 'PIGMIX', 4, 100, 39500, 'Supplier Premix SBY', 'RCV-20260929-04', 'Penerimaan Pigmix'],
      ['2026-09-29', 'LIGNOBOND', 1, 25, 40500, 'Repack Shopee', 'RCV-20260929-05', 'Perekat pelet batch awal'],
      ['2026-10-12', 'TEPUNG_IKAN', 6, 300, 6000, 'Pak Erens (Ikan Nabire)', 'RCV-20261012-01', 'Tambahan lokal'],
      ['2026-10-12', 'BEKATUL', 6, 300, 3200, 'Penggilingan Wonorejo', 'RCV-20261012-02', 'Dedak halus'],
      ['2026-10-15', 'JAGUNG', 12, 600, 6000, 'Albert / Labene (Jagung)', 'RCV-20261015-01', 'Panen lokal Nabire'],
      ['2026-10-20', 'JAGUNG', 24, 1200, 6000, 'Albert / Labene (Jagung)', 'RCV-20261020-01', 'Jagung pipil kering'],
      ['2026-11-03', 'LIGNOBOND', 2, 50, 40500, 'Repack Shopee', 'RCV-20261103-01', 'Stok perekat untuk 400 karung'],
      ['2026-11-03', 'MINERAL10', 8, 200, 10400, 'Kios 77', 'RCV-20261103-02', 'Restock Mineral-10'],
      ['2026-11-03', 'PIGMIX', 1, 25, 39500, 'Kios 77', 'RCV-20261103-03', 'Restock Pigmix'],
      ['2026-11-06', 'TEPUNG_IKAN', 160, 8000, 6000, 'Kapal Surabaya–Nabire', 'RCV-20261106-01', '160 karung @50kg'],
      ['2026-11-06', 'BEKATUL', 5, 250, 3200, 'Penggilingan Lokal', 'RCV-20261106-02', 'Dedak halus'],
      ['2026-11-06', 'MINERAL10', 8, 200, 10400, 'Kios 77', 'RCV-20261106-03', 'Restock Mineral-10'],
      ['2026-11-06', 'PIGMIX', 2, 50, 39500, 'Kios 77', 'RCV-20261106-04', '2 x 25 kg Pigmix'],
      ['2026-11-12', 'BEKATUL', 115, 5750, 3200, 'Vendor Bekatul Custom', 'RCV-20261112-01', '115 sak @50kg'],
    ];
    const insertReceipt = db.prepare(`
      INSERT INTO stock_receipts (receipt_date, material_code, sacks_50kg, weight_kg, price_per_kg, supplier, doc_number, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Gabriel')
    `);
    for (const r of receipts) {
      insertReceipt.run(...r);
    }

    // 5. Exact 133 Historical Production Logs (28 Sep – 30 Nov 2026 from Kalkulator_Bahan_Pakan_KPG_v3)
    const matRows = db.prepare('SELECT * FROM raw_materials').all();
    const matMap = Object.fromEntries(matRows.map((m) => [m.code, m]));
    const cfgRows = db.prepare('SELECT key, value FROM system_config').all();
    const cfgMap = Object.fromEntries(cfgRows.map((c) => [c.key, c.value]));
    const formulaResult = solveAllFormulas(matMap, cfgMap);

    const exactLogs = loadJsonData('production_logs_seed.json');
    const insertProd = db.prepare(`
      INSERT INTO production_logs (
        batch_code, prod_date, expiry_date, session, variant,
        jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
        total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
        inhouse_sak25, sold_sak25, sample_sak25,
        moisture_dough_pct, moisture_dry_pct, qc_status, water_temp_c, water_liters, conditioning_min,
        formula_max_diff, formula_compliant, flag, valid_batch, operator_name, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    exactLogs.forEach((row, idx) => {
      const isNewSop = row.prod_date >= '2026-11-14';
      const dryM = row.prod_date === '2026-10-02' ? 12.6 : isNewSop ? 10.6 : 11.7;
      const doughM = row.prod_date === '2026-10-02' ? 38.0 : isNewSop ? 27.5 : 33.5;

      const evalRes = evaluateProductionBatch(
        {
          ...row,
          output_sak50: 0,
          moisture_dry_pct: dryM,
        },
        formulaResult,
        cfgMap
      );
      const batchCode = `MRT-${row.prod_date.replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`;
      const expiryDate = addDays(row.prod_date, 90);
      const waterTemp = isNewSop ? 90 : 28;
      const waterLiters = Math.round(evalRes.total_input_kg * (isNewSop ? 0.16 : 0.25) * 10) / 10;
      const condMin = isNewSop ? 18 : 0;
      const operator = (row.notes || '').toLowerCase().includes('pit masuk') ? 'Pit' : 'Gabriel';

      insertProd.run(
        batchCode,
        row.prod_date,
        expiryDate,
        row.session,
        row.variant,
        row.jagung_kg,
        row.dedak_kg,
        row.tepung_ikan_kg,
        row.mineral10_kg,
        row.pigmix_kg,
        row.lignobond_kg,
        evalRes.total_input_kg,
        row.output_sak25,
        0,
        row.weighed_kg,
        evalRes.effective_kg,
        evalRes.yield_pct,
        row.inhouse_sak25,
        row.sold_sak25,
        row.sample_sak25,
        doughM,
        dryM,
        evalRes.qc_status,
        waterTemp,
        waterLiters,
        condMin,
        evalRes.formula_max_diff,
        evalRes.formula_compliant,
        evalRes.flag,
        evalRes.valid_batch,
        operator,
        row.notes || ''
      );
    });

    // 6. Customers
    const customers = [
      ['Marius Tebai (Distributor KPG)', '0813-4401-1001', 'Nabire Kota', 'Distributor', 120, 40, 'Distributor resmi KPG, harga khusus Rp 255.000/sak 25kg'],
      ['Agus', '0813-4401-1002', 'Nabire', 'P1', 65, 25, 'Pembelian rutin volume besar (23 sak Okt)'],
      ['Pak Sitohang', '0813-4401-1003', 'Kaliharapan, Nabire', 'P1', 50, 20, 'Order 10 sak @50kg Starter/Grower (Nov 17)'],
      ['Pak Sinaga', '0813-4401-1004', 'Nabire', 'P1', 25, 8, 'Pembeli tetap 3 sak'],
      ['Mama Berta', '0813-4401-1005', 'Wonorejo, Nabire', 'P1', 15, 6, 'Peternak sekitar Wonorejo'],
      ['Mama Pendeta', '0813-4401-1006', 'Wonorejo, Nabire', 'P1', 12, 4, 'Repeat order bulanan'],
      ['Amoye (Bapak Suku Mee)', '0813-4401-1007', 'Nabire', 'P1', 18, 6, 'Beli langsung di gudang (1 sak 50kg + 1 sak 25kg)'],
      ['Geraldus Gombo', '0813-4401-1008', 'Nabire', 'P2', 10, 4, 'Konversi dari sampel marketing'],
      ['Mas Nugroho', '0813-4401-1009', 'Nabire', 'P2', 10, 4, 'Peternak lokal'],
      ['Ibu Yolena', '0813-4401-1010', 'Nabire', 'P2', 8, 3, 'Order 14 Nov'],
      ['Jun (Retail Pakan)', '0813-4401-1011', 'Nabire Kota', 'Agen Konsinyasi', 0, 30, 'Kandidat agen konsinyasi, sampel 24 Nov'],
      ['Bapak Nahor Kundau', '0813-4401-1012', 'Nabire', 'P2', 10, 4, 'Pembelian gudang Oktober'],
    ];
    const insertCust = db.prepare(`
      INSERT INTO customers (name, phone, location, tier, pig_count, monthly_need_sak25, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of customers) {
      insertCust.run(...c);
    }

    // 7. Sales & Cash Ledger Transactions
    const salesTx = [
      ['2026-10-05', 'Mama Berta', 'Order', 'Grower', 2, 0, 270000, 0, 540000, 540000, 0, 'Lunas', 'Jidon', 'Order Oktober'],
      ['2026-10-07', 'Marius Tebai', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sampel awal distributor'],
      ['2026-10-08', 'Geraldus Gombo', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sample marketing'],
      ['2026-10-10', 'Mama Pendeta', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Lunas', 'Jidon', ''],
      ['2026-10-11', 'Operasional — Isi Bensin', 'Operasional', '-', 0, 0, 0, 0, 60000, 0, 60000, 'Lunas', 'Jidon', 'BBM antar pakan'],
      ['2026-10-12', 'Geraldus Gombo', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Lunas', 'Jidon', 'Repeat setelah sampel'],
      ['2026-10-14', 'Martinus Tebai', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sample marketing'],
      ['2026-10-15', 'Mas Nugroho', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Lunas', 'Jidon', ''],
      ['2026-10-16', 'Operasional — Isi Bensin', 'Operasional', '-', 0, 0, 0, 0, 50000, 0, 50000, 'Lunas', 'Jidon', 'BBM pemasaran'],
      ['2026-10-18', 'Pak Sinaga', 'Order', 'Grower', 3, 0, 270000, 0, 810000, 810000, 0, 'Lunas', 'Jidon', ''],
      ['2026-10-19', 'Demas Sinaga', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sample marketing'],
      ['2026-10-20', 'Mama Pendeta', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Lunas', 'Jidon', ''],
      ['2026-10-21', 'Operasional — Ganti Ban Pecah', 'Ongkir', '-', 0, 0, 0, 0, 380000, 0, 380000, 'Lunas', 'Jidon', 'Perbaikan kendaraan pengiriman'],
      ['2026-10-22', 'Operasional — Isi Bensin', 'Operasional', '-', 0, 0, 0, 0, 63000, 0, 63000, 'Lunas', 'Jidon', ''],
      ['2026-10-22', 'Agus', 'Order', 'Grower', 23, 0, 270000, 0, 6210000, 6210000, 0, 'Lunas', 'Jidon', 'Pesanan besar 23 sak @25kg'],
      ['2026-10-31', 'Marius Tebai (Distributor KPG)', 'Order Distributor', 'Grower', 26, 0, 255000, 0, 6630000, 6630000, 0, 'Lunas', 'Jidon', 'Distributor KPG @Rp 255.000'],
      ['2026-11-14', 'Ibu Yolena', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Titip Dion', 'Jidon', 'Uang masih di Pak Dion'],
      ['2026-11-17', 'Pak Sitohang', 'Order', 'Starter', 0, 10, 0, 530000, 5300000, 5300000, 0, 'Lunas', 'Jidon', 'Pak Sitohang 10 sak @50kg, diambil jam 21.00 WIT'],
      ['2026-11-17', 'Ongkir Pak Sitohang', 'Ongkir', '-', 0, 0, 0, 0, 350000, 0, 350000, 'Lunas', 'Jidon', 'Sewa mobil antar pakan'],
      ['2026-11-17', 'Jeremy', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sample 25 kg'],
      ['2026-11-19', 'Amoye (Bapak Suku Mee)', 'Order', 'Grower', 0, 1, 0, 540000, 540000, 540000, 0, 'Lunas', 'Jidon', 'Ambil sore di gudang, uang dipegang Jidon'],
      ['2026-11-23', 'Amoye (Bapak Suku Mee)', 'Order', 'Grower', 1, 0, 270000, 0, 270000, 270000, 0, 'Lunas', 'Jidon', 'Repeat order 1 sak 25kg'],
      ['2026-11-24', 'Jun (Retail Pakan)', 'Marketing', 'Grower', 1, 0, 0, 0, 0, 0, 0, 'Sampel', 'Jidon', 'Sampel prospek agen konsinyasi'],
      ['2026-11-24', 'Operasional — Isi Bensin', 'Operasional', '-', 0, 0, 0, 0, 50000, 0, 50000, 'Lunas', 'Jidon', 'BBM kunjungan retail'],
    ];
    const insertSale = db.prepare(`
      INSERT INTO sales_transactions (tx_date, customer_name, tx_type, variant, sak_25kg, sak_50kg, price_25kg, price_50kg, total_amount, debit, credit, payment_status, pic_name, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of salesTx) {
      insertSale.run(...s);
    }

    // 8. Purchase Requests (PR to Shanti)
    const prs = [
      ['PR-KPG-2026-001', '2026-11-16', 'Clamp Meter Digital (Ukur Arus Mesin)', 'Listrik & Alat', 1, 'unit', 450000, 'Toko Listrik Nabire', 'Theo', 'Disetujui', 'Gabriel', 'Theo', 'Untuk ukur arus start, kosong, beban penuh 6 mesin'],
      ['PR-KPG-2026-002', '2026-11-17', 'Katrol Listrik 500 kg + Instalasi', 'K3 & Produksi', 1, 'set', 2200000, 'Supplier Teknik Nabire', 'Theo', 'Diajukan', 'Gabriel', '', 'Kurangi angkat manual dan cegah insiden konveyor'],
      ['PR-KPG-2026-003', '2026-11-18', 'Terpal Tambahan Area Jemur (60 m²)', 'Pengeringan', 3, 'lembar', 1350000, 'Kios Bangunan Nabire', 'Theo', 'Disetujui', 'Gabriel', 'Theo', 'Perluas kapasitas jemur di atas 230 kg/hari'],
      ['PR-KPG-2026-004', '2026-11-22', 'Jagung Kuning Pipil Kering (Tambahan 400 sak)', 'Bahan Baku', 3500, 'kg', 21000000, 'Albert / Labene (Jagung)', 'Pak Eng Go', 'Menunggu Eskalasi', 'Theo', '', 'Pengadaan jagung agar kapasitas bahan baku menembus 400 sak'],
    ];
    const insertPr = db.prepare(`
      INSERT INTO purchase_requests (pr_number, req_date, item_name, category, quantity, unit, estimated_cost, supplier, approval_tier, status, requested_by, approved_by, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of prs) {
      insertPr.run(...p);
    }

    // 9. Active Factory Machines Registry (Updated with verified Agrowindo specs & photos from mesin_pakan.zip!)
    const machines = [
      ['LET180B', 'Mesin Pelet AGR-LET180B (4 Roller — Utama)', 'Pelet', 5.5, 'Fasa R (target 23 kVA)', 24.5, 11.0, 17.8, 'Perhatian Teknis', 'Gabriel, Pit', '08:00 – 12:00 & 13:30 – 16:30 (Prioritas Utama)', '2026-11-30', '/mesin-pakan/agr_let180b.jpg', '5,5 kW 220V · 4 roller · ±250 kg/jam · Catatan 30 Nov: banyak tepung & panas di sesi akhir, cek celah roller & kadar air'],
      ['LET160B-1', 'Mesin Pelet AGR-LET160B #1 (3 Roller)', 'Pelet', 5.5, 'Fasa S (target 23 kVA)', 19.0, 8.5, 14.2, 'Aktif', 'Gabriel, Pit', 'Bergantian dengan LET180B', '2026-11-28', '/mesin-pakan/agr_let160b.jpg', '5,5 kW 220V · 3 roller · 200–250 kg/jam · Operasi stabil pada daya 7.700 VA'],
      ['LET160B-2', 'Mesin Pelet AGR-LET160B #2 (3 Roller)', 'Pelet', 5.5, 'Fasa T (target 23 kVA)', 19.2, 8.8, 14.5, 'Siaga', 'Gabriel, Pit', 'Cadangan / paralel setelah PLN 23 kVA aktif', '2026-11-20', '/mesin-pakan/agr_let160b_no_motor.jpg', 'Siap paralel begitu 3-fasa 23 kVA terpasang'],
      ['AGR-MVT100', 'Mixer Vertikal AGR-MVT100 (100 kg/proses)', 'Mixer', 3.0, 'Fasa R/S', 14.0, 6.2, 10.5, 'Aktif', 'Gabriel, Pit', '07:40 – 08:00 & sela batch (di luar jam pelet)', '2026-11-25', '/mesin-pakan/agr_mvt100.jpg', '3,0 kW 220V · Stainless Vertical Screw · Pencampuran kering 5–10 menit termasuk Lignobond bubuk'],
      ['HAMMER-01', 'Hammer Mill Penepung Jagung AGR-HMR90', 'Penggiling', 3.0, 'Fasa T', 15.0, 6.5, 11.2, 'Aktif', 'Gabriel, Pit', 'Sore / di luar jam pelet utama', '2026-11-20', '/mesin-pakan/agr_hmr90.jpg', '3,0 kW 220V · ±600 kg/jam · 24 hammer 65 Manganese Steel (3 pilihan mesh)'],
      ['DRYER-01', 'Mesin Pengering & Green House (96 m²)', 'Pengering', 1.5, 'Fasa S', 8.0, 5.0, 6.8, 'Aktif', 'Gabriel, Pit, Jerry', '10:00 – 16:30 WIT', '2026-11-25', '', 'Target kering 10–11% (Seed Moisture Meter); tolak >14%'],
      ['CONV-FLEX', 'Flexible & Screw Conveyor', 'Conveyor', 1.1, 'Fasa R', 6.5, 3.2, 5.0, 'Perhatian K3', 'Gabriel', 'Operasi diawasi — wajib APD', '2026-10-08', '', 'Area pernah terjadi insiden luka jari (7 Okt). Wajib pelindung & dilarang operasi sendirian'],
      ['KATROL-01', 'Katrol Listrik Angkat Karung (Rencana)', 'Material Handling', 1.0, 'Fasa T', null, null, null, 'Pengadaan PR', 'Gabriel, Pit', 'Setelah terpasang & uji beban', '', '', 'PR-KPG-2026-002 diajukan ke Shanti'],
    ];
    const insertMach = db.prepare(`
      INSERT INTO machines (code, name, machine_type, rated_kw, phase_assignment, measured_amp_start, measured_amp_idle, measured_amp_load, status, allowed_operators, schedule_slot, last_maintenance, image_path, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of machines) {
      insertMach.run(...m);
    }

    // 10. Full Machine Catalog from mesin_pakan.zip (19 Agrowindo/Maksindo models)
    seedMachineCatalog(db);

    // 11. PLN Outage Logs (Including real 28 Nov 2026 6.5-hour outage from LOG PRODUKSI!)
    const outages = [
      ['2026-09-30', '11:00', '16:00', 300, 'LET180B, AGR-MVT100', 'Pemadaman PLN 5 jam; produksi dilanjutkan sesi malam untuk kejar target', 'Gabriel'],
      ['2026-11-15', '13:15', '14:45', 90, 'LET180B', 'Pemadaman mendadak siang hari; adonan ditutup terpal', 'Gabriel'],
      ['2026-11-19', '10:20', '11:05', 45, 'LET160B-1, DRYER-01', 'MCB sempat trip saat beban puncak, giliran mesin diperketat', 'Pit'],
      ['2026-11-28', '10:00', '16:30', 390, 'LET180B, LET160B-1, AGR-MVT100', 'Listrik PLN padam 6,5 jam sejak pukul 10.00 WIT hingga 16.30 WIT (LOG PRODUKSI 28 Nov)', 'Gabriel'],
    ];
    const insertOutage = db.prepare(`
      INSERT INTO pln_outages (outage_date, start_time, end_time, duration_minutes, affected_machines, notes, reported_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of outages) {
      insertOutage.run(...o);
    }

    // 12. Safety Incidents
    const incidents = [
      [
        '2026-10-07',
        'Sedang',
        'Area Mixer – Conveyor',
        'CONV-FLEX',
        'Jari tengah Dion terluka saat mengoperasikan mesin flexible conveyor baru.',
        'Pertolongan pertama diberikan, produksi dialihkan ke Albert & Gabriel, aturan larangan operasi sendirian dan pengadaan katrol listrik diterapkan.',
        'Theo, Dion, Pak Eng Go',
        'Selesai',
        'Gabriel',
      ],
    ];
    const insertInc = db.prepare(`
      INSERT INTO safety_incidents (incident_date, severity, area, machine_code, description, action_taken, escalated_to, status, reported_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const inc of incidents) {
      insertInc.run(...inc);
    }

    // 13. 4W1H Tasks (All 33 tasks)
    const tasks = [
      [1, 'A. Serah Terima', 'Briefing kondisi pabrik: target, kapasitas mesin, formula aktif, stok bahan, status penjualan', 'Dion', 'Theo', '2026-11-13', '2026-11-14', 'Pabrik Wonorejo', 'Theo harus tahu angka dasar sebelum memegang target', 'Dion memaparkan CATATAN UTAMA & TARGET; keliling pabrik 1 jam; presentasi ke Bu Yulia', 'Catatan briefing terlampir', 'Selesai'],
      [2, 'A. Serah Terima', 'Walk-through pabrik: mesin, panel listrik, gudang, area jemur; cek SOP & izin operator', 'Theo', 'Gabriel', '2026-11-16', '2026-11-17', 'Pabrik, area jemur, gudang', 'PJ harus mengenali titik risiko sebelum bertanggung jawab', 'Gabriel memandu; Theo memotret panel & titik bahaya; cek sertifikat operator', 'Foto + daftar titik risiko', 'Proses'],
      [3, 'A. Serah Terima', 'Susun daftar kontak dan peran: Pak Eng, Shanti, Jidon, Pak Erens, Albert/Labene, teknisi, PLN, Kios 77', 'Theo', 'Dion', '2026-11-16', '2026-11-18', 'WhatsApp / Kantor', 'Respon cepat saat Dion berada di Bogor', 'Susun 1 lembar kontak dan tempel di kantor pabrik + simpan di aplikasi MARTEN', '1 lembar kontak aktif', 'Selesai'],
      [4, 'A. Serah Terima', 'Akses penuh data: Drive (01_Formulasi, 03_Pabrik_Pakan, 04_Supply_Chain, 08_SDM_SOP), Kalkulator Mixing, Log Produksi', 'Dion', 'Theo', '2026-11-16', '2026-11-27', 'Google Drive / MARTEN App', 'Keputusan operasional butuh data langsung', 'Dion membagikan folder; Theo menguji akses di HP Android dan laptop', 'Konektor GDrive aktif di MARTEN', 'Selesai'],
      [5, 'A. Serah Terima', 'Simulasi 3 hari: Theo memimpin pabrik penuh, Dion hanya mengamati', 'Theo', 'Gabriel, Pit, Jerry', '2026-12-01', '2026-12-03', 'Pabrik Wonorejo', 'Uji alur kerja mandiri sebelum Dion berangkat', 'Briefing pagi, laporan sore, keputusan Theo; Dion mencatat celah', 'Daftar celah & perbaikan', 'Proses'],
      [6, 'A. Serah Terima', 'Dokumen serah terima final & konfirmasi batas wewenang, anggaran, kanal komunikasi', 'Dion', 'Theo, Pak Eng', '2026-12-04', '2026-12-04', 'Kantor / WA', 'Kejelasan wewenang mencegah keraguan keputusan', 'Konfirmasi batas anggaran & waktu respon Dion; salinan ke Pak Eng', 'Dokumen terkonfirmasi', 'Belum'],
      [7, 'B. Produksi & Tambal Sulam', 'Aktifkan kembali log produksi harian secara penuh (sempat terhenti sejak 21 Okt)', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Pabrik Wonorejo', 'Tanpa data, kapasitas dan target tak bisa dikoreksi', 'Isi setiap sore: sak, kg, kadar air, jam pelet, kendala, stok; Theo periksa tiap hari', '133 batch tercatat s.d. 30 Nov', 'Selesai'],
      [8, 'B. Produksi & Tambal Sulam', 'Ukur arus tiap mesin saat beban penuh: 3 pelet, mixer, penggiling, pengering', 'Theo', 'Gabriel + Teknisi Listrik', '2026-11-16', '2026-11-19', 'Panel pabrik', 'Menentukan keputusan genset & pembagian fasa R/S/T', 'Beli clamp meter via PR; catat arus start, kosong, beban penuh ±10 menit', 'Tabel arus per mesin', 'Proses'],
      [9, 'B. Produksi & Tambal Sulam', 'Terapkan jadwal giliran mesin di PLN 7.700 VA (LET180B prioritas)', 'Theo', 'Gabriel', '2026-11-17', '2026-12-05', 'Pabrik', 'Hanya satu motor besar kuat menyala sekali waktu pada 7.700 VA', 'Jadwal jam per mesin ditempel di dinding; Theo cek kepatuhan harian', 'Jadwal tertempel & patuh', 'Selesai'],
      [10, 'B. Produksi & Tambal Sulam', 'Pasang katrol listrik untuk angkat karung & bahan (area insiden konveyor)', 'Theo', 'Gabriel, Pit', '2026-11-17', '2026-11-27', 'Pabrik', 'Kurangi tenaga manual & risiko cedera K3', 'PR ke Shanti; verifikasi harga; pasang dengan teknisi; uji beban', 'Katrol terpasang & teruji', 'Proses'],
      [11, 'B. Produksi & Tambal Sulam', 'Evaluasi kecukupan mixer AGR-MVT100 untuk formula tanpa minyak', 'Theo', 'Gabriel', '2026-11-17', '2026-11-27', 'Pabrik', 'Pencampuran tidak boleh menjadi bottleneck mesin pelet', 'Evaluasi waktu aduk 5–10 menit & katalog AGR-MH50/MXR200', 'Katalog pembanding tersedia', 'Proses'],
      [12, 'B. Produksi & Tambal Sulam', 'Evaluasi & keputusan status Jerry (masa uji coba SDM tambahan)', 'Theo', 'Gabriel, Siska (HR)', '2026-11-13', '2026-11-28', 'Pabrik', 'Tambahan 1 SDM bagian dari skenario tambal sulam', 'Nilai kehadiran, kepatuhan K3, output selama 2 minggu; keputusan tertulis', 'Form penilaian SDM', 'Proses'],
      [13, 'B. Produksi & Tambal Sulam', 'Jalankan lembur 9 jam bila staf bersertifikat hadir (target ≥ 215 kg/hari)', 'Theo', 'Gabriel, Pit', '2026-11-24', '2026-12-05', 'Pabrik', 'Model v4: lembur naikkan kapasitas ke ±215 kg/hari (+Rp 2,4 jt)', 'Mulai setelah log & jadwal giliran stabil; Theo setujui upah lembur', 'Tercapai 350 kg/hr (24–27 Nov)', 'Selesai'],
      [14, 'B. Produksi & Tambal Sulam', 'Perluas pengeringan (terpal + area jemur beratap) & terapkan SOP Air Panas 85-95°C', 'Theo', 'Gabriel, Pit, Jerry', '2026-11-17', '2026-11-30', 'Area jemur & Green House', 'Terpal 96 m² membatasi di ±230 kg/hari; target kering 10-11%', 'Pesan terpal lewat PR; ukur kadar air adonan 26-30% & kering 10-11%', 'Kapasitas jemur ≥ kapasitas pelet', 'Proses'],
      [15, 'B. Produksi & Tambal Sulam', 'Cek stok bahan baku rutin tiap Senin & pantau titik pesan ulang', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Gudang', 'Mencegah stok habis (lead time kapal SBY–Nabire 25 hari)', 'Hitung hari cakupan; koordinasi Pak Erens, Albert/Labene, Kios 77', 'Stok Jagung 4.216 kg (45 hr)', 'Proses'],
      [16, 'B. Produksi & Tambal Sulam', 'QC tiap batch: kadar air ≤14% (target 10-11%), visual, nomor batch & kadaluarsa', 'Theo', 'Gabriel', '2026-11-17', '2026-12-05', 'Pabrik', 'Menjaga mutu pakan sebelum dijual ke peternak', 'Uji moisture meter, tolak batch >14% untuk dijual, catat nomor batch', 'Catatan QC 100% batch', 'Proses'],
      [17, 'C. Listrik & PLN', 'Konfirmasi tanggal pasti pasang PLN 23 kVA 3-fasa dan persyaratannya', 'Theo', 'Shanti', '2026-11-16', '2026-11-18', 'Kantor PLN Nabire / WA', 'PLN 23 kVA menaikkan kapasitas dari ±215 ke ±416 kg/hari', 'Hubungi PLN dengan nomor permohonan; dokumentasi foto/video 10-20 detik saat pasang', 'Tanggal PLN tertulis', 'Proses'],
      [18, 'C. Listrik & PLN', 'Catat setiap pemadaman PLN: tanggal, durasi, mesin terhenti', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Pabrik', 'Basis data kelayakan genset (impas bila padam ≥ 9–12 jam/bulan)', 'Input setiap padam di tab Mesin & PLN aplikasi MARTEN', 'Tercatat 28 Nov padam 6,5 jam', 'Proses'],
      [19, 'C. Listrik & PLN', 'Siapkan 1 halaman rekomendasi keputusan genset 11 kVA untuk Pak Eng', 'Theo', 'Shanti', '2026-12-01', '2026-12-04', 'Kantor', 'Genset 11 kVA bernilai bersih −Rp 45–46 jt sampai Des bila tidak perlu', 'Gabungkan arus ukur, data padam (13,8 jam), dan Model_Tambal_Sulam_v4', '1 halaman rekomendasi', 'Proses'],
      [20, 'D. Penjualan & Keuangan', 'Susun daftar pelanggan sasaran P1 dan P2 (≥ 20 peternak Nabire)', 'Theo', 'Jidon', '2026-11-16', '2026-11-20', 'Nabire Kota', 'Permintaan pasar menjaga agar produksi tidak menumpuk di gudang', 'Jidon mendata nama, HP, jumlah babi, kebutuhan sak/bulan; Theo review', 'Daftar ≥ 20 peternak', 'Proses'],
      [21, 'D. Penjualan & Keuangan', 'Distribusi sampel uji coba 25 kg ke peternak P1 & catat umpan balik', 'Theo', 'Jidon, Gabriel', '2026-11-23', '2026-12-04', 'Kandang peternak', 'Peternak beralih bila kualitas & pertumbuhan terbukti', 'Bagikan sak 25 kg, catat berat awal dan hasil kunjungan kandang', 'Umpan balik tertulis', 'Proses'],
      [22, 'D. Penjualan & Keuangan', 'Rekrut 1–2 agen konsinyasi di Nabire & Kaliharapan', 'Theo', 'Jidon', '2026-11-23', '2026-12-04', 'Nabire & Kaliharapan', 'Memperluas jangkauan distribusi tanpa menambah staf', 'Beri harga agen, catat stok titip, tagih mingguan (prospek: Jun Retail)', 'Perjanjian agen', 'Proses'],
      [23, 'D. Penjualan & Keuangan', 'Catat penjualan harian, penagihan, dan pisahkan pakan inhouse babi KPG', 'Theo', 'Shanti', '2026-11-16', '2026-12-05', 'Kantor', 'Arus kas transparan & siap masuk UM Closingan', 'Catat pelanggan, sak, harga, tanggal bayar di modul Penjualan & Kas', 'UM Closingan Nov rapi', 'Proses'],
      [24, 'D. Penjualan & Keuangan', 'Selesaikan Closingan Keuangan bulan November sebelum Dion berangkat', 'Theo', 'Shanti', '2026-12-01', '2026-12-04', 'Kantor', 'Laporan bulan harus rampung sebelum 5 Des', 'Kumpulkan nota belanja dan e-Statement; ikuti format UM Closingan', 'File UM Closingan Nov', 'Proses'],
      [25, 'E. Ritme Komunikasi', 'Briefing pagi 07:30 WIT (10 menit): target, mesin, staf hadir, bahan, cuaca', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Pabrik', 'Menyamakan arah tim setiap hari', 'Gabriel bacakan rencana; Theo cek kendala dan keselamatan', 'Rencana harian tercatat', 'Proses'],
      [26, 'E. Ritme Komunikasi', 'Laporan sore 17:00 WIT lewat WhatsApp ke Dion dan Pak Eng', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'WhatsApp', 'Transparansi harian & koreksi cepat', 'Gunakan Generator Laporan WA di aplikasi MARTEN, salin & kirim 17:00 WIT', 'Laporan terkirim harian', 'Proses'],
      [27, 'E. Ritme Komunikasi', 'Review mingguan Jumat 15:00 WIT: bandingkan realisasi vs jalur TARGET', 'Theo', 'Gabriel, Jidon, Shanti', '2026-11-20', '2026-12-04', 'Kantor', 'Koreksi arah produksi & penjualan setiap minggu', 'Bandingkan sak kumulatif vs checkpoint; putuskan 3 tindakan minggu depan', 'Notulen 5 baris', 'Proses'],
      [28, 'F. Masa Dion Off', 'Jalankan ritme harian & laporan sore mandiri tanpa keterlibatan Dion', 'Theo', 'Gabriel', '2026-12-07', '2027-01-04', 'Pabrik / WA', 'Kontinuitas operasi penuh selama Dion di Bogor', 'Jalankan sesuai SOP; Dion hanya memantau laporan sore', 'Laporan harian penuh', 'Belum'],
      [29, 'F. Masa Dion Off', 'Review mingguan Jumat & kirim ringkasan ke Dion dan Pak Eng', 'Theo', 'Gabriel, Jidon, Shanti', '2026-12-11', '2027-01-01', 'WhatsApp', 'Dion terinformasi tanpa harus terlibat operasional harian', 'Realisasi vs target, 3 masalah utama, 3 keputusan yang perlu masukan', 'Ringkasan mingguan', 'Belum'],
      [30, 'F. Masa Dion Off', 'Atur jadwal piket Natal (25 Des) & Tahun Baru (1 Jan) + stok pakan babi KPG 3 hari', 'Theo', 'Gabriel', '2026-12-15', '2026-12-24', 'Pabrik & Kandang', 'Hari libur tidak boleh menghentikan pasokan pakan babi KPG', 'Susun piket sebelum 15 Des; amankan buffer stok pakan 3 hari ke depan', 'Jadwal piket terbit', 'Belum'],
      [31, 'F. Masa Dion Off', 'Aktivasi PLN 23 kVA 3-fasa: pasang 1 pelet per fasa R/S/T & uji kapasitas gabungan', 'Theo', 'Gabriel + Teknisi Listrik', '2026-12-15', '2026-12-31', 'Panel pabrik', 'Naikkan kapasitas produksi ke ±416 kg/hari', 'Pembagian fasa R/S/T, ukur arus ulang, stop bila MCB trip', 'Kapasitas terukur', 'Belum'],
      [32, 'F. Masa Dion Off', 'Evaluasi akhir periode & serah terima kembali ke Dion', 'Theo', 'Dion', '2027-01-04', '2027-01-05', 'Pabrik / WA', 'Menutup siklus transisi dengan data lengkap', 'Rekap sak, penjualan, insiden K3, keputusan, dan isu terbuka', 'Dokumen rekap akhir', 'Belum'],
      [33, 'B. Produksi & Tambal Sulam', 'Survei ruko sewa tempat penyimpanan & opsi genset (Nabarua / Korem Oyehe)', 'Dion', 'Dion, Albert, Bu Yulia, Theo', '2026-11-14', '2026-11-14', 'Nabarua, Korem (Oyehe)', 'Evaluasi infrastruktur pendukung target 400 sak', 'Cek meteran lokasi & kunjungi Anto Motor untuk referensi genset', 'Laporan WA', 'Selesai'],
    ];
    const insertTask = db.prepare(`
      INSERT INTO tasks_4w1h (task_no, phase, what_task, who_pj, who_executor, when_start, when_end, where_loc, why_reason, how_method, evidence, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of tasks) {
      insertTask.run(...t);
    }

    // 14. Contacts Directory (including Toko Mesin Maksindo Cakung from mesin_pakan.zip!)
    const contacts = [
      ['Pak Eng Go', 'Direktur PT KPG — Eskalasi Tertinggi', 'Internal', '0812-4001-0004', 'Eskalasi pembelian besar, PLN 23 kVA, genset, kontrak, insiden serius'],
      ['Dion', 'Manajer Proyek & Formulator (Bogor 5 Des–5 Jan)', 'Internal', '0812-4001-0003', 'Konsultasi prioritas varian, diskon khusus, ubah formula'],
      ['Theo', 'Penanggung Jawab (PJ) Pabrik MARTEN', 'Internal', '0812-4001-0001', 'Satu pintu komunikasi pabrik Wonorejo'],
      ['Gabriel', 'Pelaksana Lapangan Senior', 'Internal', '0812-4001-0002', 'Operasi harian, jadwal mesin, QC, K3, laporan sore'],
      ['Shanti', 'Pengadaan & Keuangan', 'Internal', '0812-4001-0005', 'PR (FORM_PR), nota belanja, UM Closingan, koordinasi PLN'],
      ['Jidon', 'Penjualan & Pemasaran', 'Internal', '0812-4001-0006', 'Pelanggan P1/P2, sampel 25kg, distributor & agen konsinyasi'],
      ['Mas Edi — Maksindo Cakung', 'Vendor Mesin Pakan Agrowindo (Showroom Jakarta Timur)', 'Vendor Mesin', '0812-3314-4166', 'Showroom & demo unit Hammer Mill, Mixer MVT/MH, Pelet LET160B/180B/210/300/400'],
      ['Pak Erens', 'Pemasok Tepung Ikan Lokal', 'Pemasok', '0813-4402-2001', 'Koordinasi pasokan tepung ikan Nabire'],
      ['Albert / Labene', 'Pemasok Jagung Kuning', 'Pemasok', '0813-4402-2002', 'Jagung pipil kering lokal Nabire'],
      ['Kios 77', 'Pemasok Premix & Perlengkapan', 'Pemasok', '0813-4402-2003', 'Mineral-10, Pigmix, perlengkapan pabrik'],
      ['PLN UP3 Nabire', 'Layanan Tambah Daya 23 kVA & Gangguan', 'Utilitas', '123 / 0984-21123', 'Konfirmasi jadwal pasang meteran 23 kVA 3-fasa'],
      ['Teknisi Listrik Pabrik', 'Instalasi 3-Fasa, Clamp Meter & Katrol', 'Teknis', '0813-4402-2005', 'Ukur arus beban penuh & pemasangan katrol listrik'],
    ];
    const insertContact = db.prepare(`
      INSERT INTO contacts (name, role, category, phone, notes)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const c of contacts) {
      insertContact.run(...c);
    }

    // 15. Seed GDrive Folder Snapshot (03_Pabrik_Pakan — 1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R)
    seedDriveFilesSnapshot(db);

    // 16. Seed STES Living Document Revision History
    ensureDefaultStesRevisions(db);

    // 17. Seed Preventive Maintenance Schedules (including LET180B 4-Roller post-Nov 30 alert)
    seedMachineMaintenance(db);

    // 18. Seed Dynamic Schemas & HR Empowerment Profiles/Trainings/Attendance
    seedDynamicSchemasAndHr(db);

    db.prepare(`
      INSERT INTO audit_logs (username, full_name, role, action, entity, entity_id, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      'system',
      'Sistem MARTEN KPG',
      'system',
      'SEED_INIT',
      'database',
      'v1.3.0',
      `Inisialisasi sistem v1.3.0: ${exactLogs.length} batch produksi, katalog 21 mesin, jadwal PM mesin, & RBAC aktif.`
    );

    db.prepare(`
      INSERT INTO sync_logs (source, transport, status, rows_processed, summary)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'Kalkulator_Bahan_Pakan_KPG_v3 & Folder 03_Pabrik_Pakan',
      'gsheets_cli',
      'Berhasil',
      exactLogs.length,
      `Sinkronisasi awal lengkap: ${exactLogs.length} batch produksi (28 Sep – 30 Nov 2026), stok terkini (Jagung 4.216 kg), & katalog 21 mesin dari mesin_pakan.zip.`
    );

    db.exec('COMMIT');
    return { seeded: true, batches: exactLogs.length };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedMachineMaintenance(db) {
  const schedules = [
    [
      'LET180B',
      'Mesin Pelet 4 Roller AGR-LET180B',
      'Kalibrasi celah roller-die, bersihkan lubang die & cek bearing panas (tindak lanjut insiden 30 Nov)',
      40,
      120,
      162,
      '2026-11-18',
      '2026-12-02',
      'Tinggi',
      'Lewat Jadwal',
      'Gabriel / Pit',
      'Catatan 30 Nov: mesin 4-roller mengeluarkan tepung, bahan mengeras & panas di sesi akhir — wajib bersihkan die & grease suhu tinggi sebelum operasi penuh.',
    ],
    [
      'LET180B',
      'Mesin Pelet 4 Roller AGR-LET180B',
      'Ganti oli gearbox SAE 90 & cek tegangan V-belt motor 5,5 kW',
      120,
      80,
      162,
      '2026-10-28',
      '2026-12-10',
      'Sedang',
      'Mendekati Jadwal',
      'Gabriel',
      'Gunakan oli gearbox kental SAE 90/140; pastikan tidak ada rembesan seal.',
    ],
    [
      'LET160B-1',
      'Mesin Pelet 3 Roller AGR-LET160B #1',
      'Pembersihan die 3 mm, lumasi bearing roller & periksa baut dudukan',
      50,
      190,
      224,
      '2026-11-22',
      '2026-12-08',
      'Sedang',
      'Terjadwal',
      'Pit',
      'Unit cadangan utama saat LET180B diservis.',
    ],
    [
      'AGR-MVT100',
      'Mixer Vertikal Screw AGR-MVT100',
      'Cek kelonggaran rantai/pulley screw vertikal & bersihkan kerak tepung dinding tabung',
      60,
      150,
      188,
      '2026-11-20',
      '2026-12-12',
      'Normal',
      'Terjadwal',
      'Gabriel',
      'Pastikan hanya untuk bahan KERING (pengadukan basah air panas dilakukan terpisah di bak).',
    ],
    [
      'HAMMER-01',
      'Hammer Mill Penepung Jagung AGR-HMR90',
      'Inspeksi 24 bilah hammer manganese, kondisi saringan mesh 3mm/4mm & grease bearing poros',
      80,
      140,
      205,
      '2026-11-10',
      '2026-12-06',
      'Sedang',
      'Mendekati Jadwal',
      'Pit',
      'Balik posisi bilah hammer jika ujung tumpul untuk menjaga kehalusan jagung.',
    ],
    [
      'KATROL-01',
      'Katrol Listrik & Area Konveyor K3',
      'Inspeksi sling baja, rem elektromagnetik & grounding panel listrik (SOP K3)',
      100,
      0,
      35,
      '2026-11-25',
      '2026-12-20',
      'Tinggi',
      'Terjadwal',
      'Theo / Teknisi Listrik',
      'Wajib lolos cek K3 pasca-insiden konveyor 7 Okt.',
    ],
  ];

  const stmt = db.prepare(`
    INSERT INTO machine_maintenance (
      machine_code, machine_name, task_name, interval_hours, last_service_hours,
      current_hours, last_service_date, next_due_date, priority, status, performed_by, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of schedules) {
    stmt.run(...s);
  }
}

function seedMachineCatalog(db) {
  const catalog = [
    // Hammer Mills (S2 Grinding)
    ['AGR-HMR20', 'Hammer Mill Listrik AGR-HMR20', 'Hammer Mill', 'S2 Grinding', 'Agrowindo', '2,2 kW', '220V / 50Hz', '200–300 kg/jam', '2.800 rpm · Saringan 3mm & 4mm', '75×111×103 cm', '±55 kg', 6375000, '/mesin-pakan/agr_hmr20.jpg', 0, 'Penepung jagung & biji-bijian skala awal'],
    ['AGR-HMR40', 'Hammer Mill Listrik AGR-HMR40', 'Hammer Mill', 'S2 Grinding', 'Agrowindo', '2,2 kW', '220V', '400 kg/jam', 'Body plat baja · Motor listrik', '100×80×95 cm', '62 kg', 6990000, '/mesin-pakan/agr_hmr40.jpg', 0, 'Kapasitas menengah 1-fasa'],
    ['AGR-HMR90', 'Hammer Mill Penepung Jagung AGR-HMR90', 'Hammer Mill', 'S2 Grinding', 'Agrowindo', '3,0 kW', '220V', '±600 kg/jam', '6 poros · 24 hammer 65 Manganese Steel · 3 mesh (halus/sedang/kasar)', '98×46×107 cm', '±40 kg (tanpa motor)', 4990000, '/mesin-pakan/agr_hmr90.jpg', 1, 'Rekomendasi Stasiun S2 Line Babi & Ayam (tabel kompilasi)'],
    ['AGR-HMR95', 'Hammer Mill Penepung Biji Kering AGR-HMR95', 'Hammer Mill', 'S2 Grinding', 'Agrowindo', '4,0 kW', '220V', 'hingga 1.000 kg/jam', '6 poros · 3 pisau · 24 hammer · 3 saringan', '100×158×152 cm', '71 kg', 8490000, '/mesin-pakan/agr_hmr95.jpg', 0, 'Kapasitas tinggi hingga 1 ton/jam'],
    ['AGR-HMR125', 'Hammer Mill Penepung Jagung AGR-HMR125', 'Hammer Mill', 'S2 Grinding', 'Agrowindo', '3,5 kW', '220V', '1.000 kg/jam (1 ton/jam)', '6 poros · 3 pisau · 24 pemukul', '100×158×152 cm', '71 kg', 7990000, '/mesin-pakan/agr_hmr125.jpg', 0, 'Alternatif 1 ton/jam efisien daya 3,5 kW'],

    // Mixers (S3 Mixing)
    ['AGR-MPT15', 'Mixer Adonan Kering AGR-MPT15', 'Mixer', 'S3 Mixing', 'Agrowindo', '3,0 kW', '220V', '15 kg/proses', 'Tabung Ø36 × T39 cm', '65×31×75 cm', '±45 kg', 7900000, '/mesin-pakan/agr_mpt15.jpg', 0, 'Cocok untuk premix / batch uji coba kecil'],
    ['AGR-MVT50', 'Mixer Vertikal Screw AGR-MVT50', 'Mixer', 'S3 Mixing', 'Agrowindo', '3,0 kW', '220V / 50Hz', '50 kg/proses', 'Stainless Steel · Vertical Screw · 1.400 rpm', '77×62×118 cm', '±60 kg', 5990000, '/mesin-pakan/agr_mvt50.jpg', 0, 'Sesuai standar batch 50 kg'],
    ['AGR-MVT75', 'Mixer Vertikal Screw AGR-MVT75', 'Mixer', 'S3 Mixing', 'Agrowindo', '3,0 kW (±2,2 kW)', '220V', '75 kg/proses', 'Stainless Steel · Ø62 cm × T110 cm', '74×73×124 cm', '±70 kg', 6990000, '/mesin-pakan/agr_mvt75.jpg', 0, 'Pas untuk batch riil 70 kg'],
    ['AGR-MVT100', 'Mixer Vertikal Screw AGR-MVT100 (Aktif Pabrik)', 'Mixer', 'S3 Mixing', 'Agrowindo', '3,0 kW', '220V / 50Hz', '100 kg/proses', 'Stainless Steel · Vertical Screw Mixing', '86×77×131 cm', '80 kg', 7990000, '/mesin-pakan/agr_mvt100.jpg', 1, 'Unit aktif terpasang di Pabrik Pakan MARTEN Wonorejo'],
    ['AGR-MH50', 'Mixer Horizontal Serbaguna AGR-MH50 (Kering & Basah)', 'Mixer', 'S3 Mixing', 'Agrowindo', '3,0 kW', '220V / 50Hz', '50 kg/proses', 'Horizontal Mixer Stainless · Bisa bahan KERING & BASAH!', '±100×65×105 cm', '±85 kg', 9900000, '/mesin-pakan/agr_mh50.jpg', 0, 'Sangat cocok jika ingin otomatisasi pengadukan basah air panas!'],
    ['AGR-MXR200', 'Mixer Vertikal Industri AGR-MXR200', 'Mixer', 'S3 Mixing', 'Agrowindo', '4,0 kW', '220V', '200 kg/proses (±2,4 ton/jam)', 'Waktu aduk 3–6 menit · Skala industri berkembang', '110×100×125 cm', '±87 kg', 12990000, '/mesin-pakan/agr_mxr200.jpg', 0, 'Kandidat ekspansi kapasitas besar'],

    // Pellet Mills — Listrik 220V & 380V + Diesel (S4 Pelleting)
    ['AGR-LET130', 'Mesin Cetak Pelet Listrik AGR-LET130', 'Pelet Listrik', 'S4 Pelleting', 'Agrowindo', '3,0 kW', '220V', '70–90 kg/jam', '3 roller · Die 4 mm', '82×43×78 cm', '±70 kg', 7990000, '/mesin-pakan/agr_let130.jpg', 0, 'Pelet 1-fasa daya ringan 3 kW'],
    ['AGR-LET150B', 'Mesin Cetak Pelet 2 Roller AGR-LET150B', 'Pelet Listrik', 'S4 Pelleting', 'Agrowindo', '4,0 kW', '220V / 50Hz', '±150 kg/jam', '2 roller · Die standar 3 mm', '103×34×93 cm', '88 kg', 5900000, '/mesin-pakan/agr_let150b.jpg', 0, 'Model ekonomis 2 roller'],
    ['AGR-LET160B', 'Mesin Pelet 3 Roller Listrik AGR-LET160B (Aktif)', 'Pelet Listrik', 'S4 Pelleting', 'Agrowindo', '5,5 kW', '220V', '200–250 kg/jam', '3 roller · Die 3 mm (tanpa motor: Rp 4.250.000)', '103×34×93 cm', '95 kg', 6450000, '/mesin-pakan/agr_let160b.jpg', 1, 'Terpasang 2 unit di Pabrik MARTEN (#1 & #2)'],
    ['AGR-LET160D', 'Mesin Pelet 3 Roller Diesel AGR-LET160D', 'Pelet Diesel', 'S4 Pelleting', 'Agrowindo', 'Diesel 8 HP', 'Solar / Diesel', '200–250 kg/jam', '3 roller · Die 3 mm · Mandiri tanpa PLN', '103×34×93 cm', '±110 kg', 10450000, '/mesin-pakan/agr_let160d.jpg', 0, 'Opsi cadangan saat PLN padam panjang'],
    ['AGR-LET180B', 'Mesin Pelet 4 Roller Listrik AGR-LET180B (Aktif)', 'Pelet Listrik', 'S4 Pelleting', 'Agrowindo', '5,5 kW', '220V / 50Hz', '±250 kg/jam', '4 roller · Die 3 mm (tanpa motor: Rp 4.990.000)', '103×34×93 cm', '±97 kg', 6990000, '/mesin-pakan/agr_let180b.jpg', 1, 'Unit prioritas utama di Pabrik MARTEN Wonorejo'],
    ['AGR-LET180B-D', 'Mesin Pelet 4 Roller Diesel AGR-LET180B (Diesel)', 'Pelet Diesel', 'S4 Pelleting', 'Agrowindo', 'Diesel 8 HP', 'Solar / Diesel', '±250 kg/jam', '4 roller · Die 3 mm · Penggerak Diesel 8 HP', '103×34×93 cm', '±110 kg', 15290000, '/mesin-pakan/agr_let180b_diesel.jpg', 0, 'Alternatif 4 roller bebas pemadaman PLN'],
    ['AGR-LET210', 'Mesin Cetak Pelet 3-Fasa AGR-LET210', 'Pelet Listrik 3-Fasa', 'S4 Pelleting', 'Agrowindo', '7,5 kW', '380V (3-Fasa)', '220–260 kg/jam', '230 rpm · Die 4 mm · Cocok setelah PLN 23 kVA', '45×140×102 cm', '110 kg', 15900000, '/mesin-pakan/agr_let210.jpg', 0, 'Kandidat upgrade 3-fasa 380V'],
    ['AGR-LET210D', 'Mesin Cetak Pelet Diesel Starter AGR-LET210D', 'Pelet Diesel', 'S4 Pelleting', 'Agrowindo', 'Diesel 22 HP (Starter)', 'Solar / Diesel', '220–260 kg/jam', 'Die 4 mm · Electric starter 22 HP', '66×146×102 cm', '110 kg', 29900000, '/mesin-pakan/agr_let210d.jpg', 0, 'Torsi tinggi untuk serat dedak/sekam'],
    ['AGR-LET300', 'Mesin Cetak Pelet Industri 3-Fasa AGR-LET300', 'Pelet Listrik 3-Fasa', 'S4 Pelleting', 'Agrowindo', '22 kW', '380V (3-Fasa)', '800–1.000 kg/jam', '220 rpm · Die 4 mm · Skala industri 1 ton/jam', '152×56×149 cm', '260 kg', 39000000, '/mesin-pakan/agr_let300.jpg', 0, 'Target ekspansi pabrik jangka menengah (butuh >33 kVA)'],
    ['AGR-LET400', 'Mesin Cetak Pelet Industri Besar AGR-LET400', 'Pelet Listrik 3-Fasa', 'S4 Pelleting', 'Agrowindo', '37 kW', '380V (3-Fasa)', '1.500–2.000 kg/jam', '240 rpm · Die 4 mm · Skala komersial 2 ton/jam', '185×70×181 cm', '500 kg', 64900000, '/mesin-pakan/agr_let400.jpg', 0, 'Target ekspansi pabrik penuh PT KPG'],
  ];

  const stmt = db.prepare(`
    INSERT OR REPLACE INTO machine_catalog (
      code, name, category, station, brand, power_spec, voltage, capacity_spec,
      detail_spec, dimensions, weight_kg, price_rp, image_path, in_use_factory, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of catalog) {
    stmt.run(...item);
  }
}

function seedDriveFilesSnapshot(db, { useTransaction = false } = {}) {
  const snapshot = loadJsonData('gdrive_folder_snapshot.json');
  if (Array.isArray(snapshot) && snapshot.length > 0) {
    upsertDriveFiles(db, snapshot, { useTransaction });
  }
}

function seedDynamicSchemasAndHr(db) {
  const schemaCount = db.prepare('SELECT COUNT(*) AS cnt FROM dynamic_schemas').get().cnt;
  if (schemaCount === 0) {
    const defaultSchemas = [
      [
        'aktivitas_harian_pabrik',
        'Aktivitas Harian Pabrik',
        'Pencatatan kegiatan harian lapangan di luar batch produksi (giling jagung, jemur, pembersihan, koordinasi PLN, pengurusan toko lokal).',
        'Teknologi',
        JSON.stringify([
          { key: 'aktivitas', label: 'Ringkasan Aktivitas', type: 'text' },
          { key: 'pic', label: 'PIC / Pelaksana', type: 'text' },
          { key: 'lokasi', label: 'Lokasi', type: 'text' },
          { key: 'dampak_operasional', label: 'Dampak Operasional', type: 'text' },
          { key: 'tindak_lanjut', label: 'Tindak Lanjut', type: 'text' },
        ]),
        'Template dinamis bawaan untuk menampung laporan harian WA tim pabrik yang tidak masuk tabel batch produksi.',
        'AI MARTEN',
      ],
      [
        'diskusi_temuan_wa',
        'Diskusi & Temuan WA Grup',
        'Dokumentasi diskusi teknis, temuan lapangan, kondisi pasar/kerusuhan/toko tutup, dan ide perbaikan dari grup WhatsApp KPG.',
        'Sains',
        JSON.stringify([
          { key: 'topik', label: 'Topik Diskusi / Temuan', type: 'text' },
          { key: 'partisipan', label: 'Partisipan', type: 'text' },
          { key: 'kesimpulan', label: 'Kesimpulan / Keputusan', type: 'text' },
          { key: 'kategori_dampak', label: 'Kategori Dampak', type: 'text' },
        ]),
        'Menangkap pengetahuan praktis (λ-knowledge) dari diskusi grup WhatsApp agar tidak hilang di riwayat chat.',
        'AI MARTEN',
      ],
      [
        'logistik_bandara_ekspedisi',
        'Logistik Bandara & Ekspedisi',
        'Catatan perjalanan logistik antar-jemput pakan, kopi, sampel, atau suku cadang ke Bandara Nabire / Pelabuhan / Ekspedisi.',
        'Entrepreneurship',
        JSON.stringify([
          { key: 'rute', label: 'Rute / Tujuan', type: 'text' },
          { key: 'muatan', label: 'Muatan (Pakan / Kopi / Barang)', type: 'text' },
          { key: 'jumlah_trip', label: 'Jumlah Trip', type: 'number' },
          { key: 'petugas', label: 'Petugas', type: 'text' },
          { key: 'status_barang', label: 'Status Barang', type: 'text' },
        ]),
        'Terinspirasi dari temuan chat WA Theo 05 Des (2x ke bandara & pengembalian kopi/pakan).',
        'AI MARTEN',
      ],
    ];
    const insSchema = db.prepare(`
      INSERT OR IGNORE INTO dynamic_schemas (schema_key, title, description, pillar_stes, fields_json, source_reason, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of defaultSchemas) insSchema.run(...s);
  }

  const hrCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_profiles').get().cnt;
  if (hrCount === 0) {
    const profiles = [
      ['theo', 'Theo', 'Penanggung Jawab Pabrik (PJ)', 'Serah Terima PJ', 'Manajer Operasional Pabrik Nabire', 0, 72, 78, 70, 88, 82, 86, 'Dion', 'Memimpin operasional harian, koordinasi PLN 23 kVA, logistik bandara & pengadaan lokal Oyehe.'],
      ['gabriel', 'Gabriel', 'Pelaksana Lapangan Senior', 'Kandidat Farm Manager', 'Farm Manager & Kepala Produksi', 1, 86, 94, 92, 90, 93, 76, 'Dion', 'Menguasai penuh SOP Air Panas & Lignobond, kalibrasi LET180B/160B, serta mentor teknis bagi Pit & Jerry.'],
      ['pit', 'Pit', 'Operator Pabrik Bersertifikat', 'Operator Tetap', 'Operator Senior & Teknisi PM Mesin', 1, 68, 84, 88, 85, 82, 60, 'Gabriel', 'Sangat andal menggantikan shift utama (terbukti 30 Nov saat Gabriel sakit); target berikutnya pemeliharaan die 4-roller.'],
      ['jerry', 'Jerry', 'Staf Lapangan (Masa Uji Coba)', 'Masa Uji Coba', 'Operator Bersertifikat Tahap 1', 0, 42, 62, 48, 65, 58, 45, 'Gabriel / Theo', 'Fokus disiplin kehadiran, bantu timbang/jemur/kemas; belum diizinkan mengoperasikan mesin utama sendirian.'],
      ['shanti', 'Shanti', 'Pengadaan & Keuangan (PR / UM)', 'Aktif', 'Supervisor Keuangan & Supply Chain', 0, 65, 55, 45, 70, 75, 92, 'Pak Eng Go', 'Mengelola FORM_PR, UM Closingan, koordinasi kapal Surabaya–Nabire (25 hari lead time), & administrasi PLN.'],
      ['jidon', 'Jidon', 'Penjualan & Pemasaran', 'Aktif', 'Koordinator Pemasaran & Jaringan Agen Papua', 0, 64, 58, 42, 68, 72, 89, 'Theo / Dion', 'Mengelola pelanggan P1/P2, distribusi sampel 25 kg, dan ekspansi agen konsinyasi Nabire–Kaliharapan.'],
    ];
    const insHr = db.prepare(`
      INSERT OR IGNORE INTO hr_profiles (
        username, full_name, role_title, employment_stage, career_target, certified_operator,
        skill_formulasi, skill_sop_air_panas, skill_mesin, skill_k3_listrik, skill_qc_yield, skill_manajemen,
        mentor_name, empowerment_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of profiles) insHr.run(...p);

    const trainings = [
      ['2026-10-12', 'Gabriel', 'Kalibrasi Seed Moisture Meter & SOP Air Panas 85–95°C + Lignobond Kering', 'SOP Air Panas', 'Dion', 4, 95, 'Lulus Unggul', 'Berhasil menurunkan kadar air adonan dari 42% ke 27% dan pelet kokoh tanpa tapioka.'],
      ['2026-10-20', 'Pit', 'Sertifikasi Operasi Aman Mesin Pelet LET160B/LET180B & Giliran Daya PLN 7.7 kVA', 'Mesin & K3', 'Dion & Gabriel', 6, 88, 'Tersertifikasi', 'Lulus ujian praktik start-stop motor 5,5 kW tanpa trip MCB.'],
      ['2026-11-14', 'Theo', 'Briefing Serah Terima PJ Pabrik: Target 170–400 Sak, Batas Wewenang & K3 Stop', 'Manajemen & K3', 'Dion', 3, 90, 'Selesai', 'Termasuk pemaparan PKWT bersama Bu Yulia.'],
      ['2026-11-22', 'Jerry', 'Pengenalan K3 Area Konveyor, Penimbangan Batch & Penjemuran Green House', 'K3 Dasar', 'Gabriel', 2.5, 72, 'Lanjut Pendampingan', 'Wajib pendampingan operator bersertifikat untuk seluruh mesin berputar.'],
    ];
    const insTr = db.prepare(`
      INSERT INTO hr_training_logs (training_date, trainee_name, topic, skill_domain, trainer_name, duration_hours, score, outcome, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of trainings) insTr.run(...t);

    const attendances = [
      ['2026-11-30', 'Gabriel', 'Sakit', 'Pagi', 0, 'log_produksi', 'Gabriel sakit (catatan LOG PRODUKSI 30 Nov); produksi ditangani Pit.'],
      ['2026-11-30', 'Jerry', 'Tidak Hadir', 'Pagi', 0, 'log_produksi', 'Tidak hadir pada shift 30 Nov — bahan evaluasi masa uji coba.'],
      ['2026-11-30', 'Pit', 'Hadir', 'Pagi', 2, 'log_produksi', 'Pit masuk menggantikan shift penuh & menangani perpindahan mesin 4-roller ke 3-roller.'],
      ['2026-12-03', 'Theo', 'Hadir', 'Pagi', 1, 'wa_ai', 'Memimpin produksi 6 sak 15 kg + giling jagung 7 karung & cek benang jahit Oyehe.'],
      ['2026-12-05', 'Theo', 'Tugas Luar', 'Pagi', 2, 'wa_ai', '3x ke kantor PLN mengurus gangguan tiang listrik + 2x ke Bandara Nabire.'],
    ];
    const insAtt = db.prepare(`
      INSERT INTO hr_attendance_notes (log_date, member_name, status, shift, overtime_hours, source, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of attendances) insAtt.run(...a);
  }

  // Backfill default department & functions_json for existing profiles if empty (fully editable!)
  const defaultMeta = {
    theo: ['Manajemen & K3', '0812-4001-0001', '2026-11-13', ['Penanggung Jawab Operasional', 'Koordinasi PLN & Logistik', 'Otorisasi PR <= 2,5 Jt', 'Kontrol K3 & Emergency Stop']],
    gabriel: ['Produksi & QC', '0812-4001-0002', '2026-08-01', ['SOP Air Panas & Lignobond', 'Kalibrasi Mesin Pelet', 'QC Kadar Air & Yield', 'Mentor Lapangan']],
    pit: ['Mesin & Listrik', '0812-4001-0007', '2026-09-01', ['Operasi Pelet LET180B/160B', 'Giliran Beban PLN 7.7 kVA', 'Preventive Maintenance Mesin']],
    jerry: ['Produksi & QC', '0812-4001-0008', '2026-10-15', ['Penimbangan Bahan Baku', 'Penjemuran Green House', 'Pengemasan Karung 25/50 kg']],
    shanti: ['Komersial & Kas', '0812-4001-0005', '2026-08-01', ['Pengelolaan FORM_PR & UM Closingan', 'Supply Chain Kapal 25 Hari', 'Administrasi PLN & Pajak']],
    jidon: ['Komersial & Kas', '0812-4001-0006', '2026-08-15', ['Penjualan P1/P2 & Agen', 'Distribusi Sampel Marketing', 'Pencatatan Buku Kas Penjualan']],
  };
  const updMeta = db.prepare(`
    UPDATE hr_profiles
    SET department = CASE WHEN department = '' OR department IS NULL THEN ? ELSE department END,
        phone = CASE WHEN phone = '' OR phone IS NULL THEN ? ELSE phone END,
        join_date = CASE WHEN join_date = '' OR join_date IS NULL THEN ? ELSE join_date END,
        functions_json = CASE WHEN functions_json = '[]' OR functions_json = '' OR functions_json IS NULL THEN ? ELSE functions_json END
    WHERE username = ?
  `);
  for (const [uname, [dept, phone, jdate, fns]] of Object.entries(defaultMeta)) {
    updMeta.run(dept, phone, jdate, JSON.stringify(fns), uname);
  }

  // 1. Role & Function Mappings (RACI)
  const mapCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_role_mappings').get().cnt;
  if (mapCount === 0) {
    const mappings = [
      ['theo', 'Tata Kelola & Operasional Harian', 'A — Penanggung Jawab (Accountable)', 'Memastikan target 170–400 sak/bulan, laporan sore WA 17:00 WIT, & hak K3 Emergency Stop.', 'Output bulanan & 0 insiden K3'],
      ['gabriel', 'Produksi, Formulasi & QC Kadar Air', 'R — Pelaksana Utama (Responsible)', 'Mengawal SOP Air Panas 85–95°C + Lignobond, uji kadar air kering ≤14%, dan pembinaan operator.', 'Yield ≥ 95% & QC Lolos 100%'],
      ['pit', 'Operasi Mesin Pelet & Maintenance (PM)', 'R — Pelaksana Utama (Responsible)', 'Mengoperasikan LET180B/LET160B sesuai giliran daya PLN 7,7 kVA & servis berkala roller/die.', 'Downtime mesin < 5%'],
      ['jerry', 'Pra-Produksi, Jemur & Pengemasan', 'R — Pendukung (Responsible)', 'Membantu penimbangan bahan, penjemuran green house, dan jahit karung di bawah supervisi.', 'Kehadiran ≥ 95% & lulus TDU Tahap 1'],
      ['shanti', 'Pengadaan, Supply Chain & Keuangan', 'A — Penanggung Jawab (Accountable)', 'Mengelola FORM_PR, UM Closingan, serta pemesanan bahan baku H-32 sebelum stok menipis.', '0 stockout bahan baku'],
      ['jidon', 'Penjualan, CRM & Ekspansi Agen', 'R — Pelaksana Utama (Responsible)', 'Menangani order P1/P2, distributor Marius Tebai, dan konversi sampel menjadi repeat order.', 'Pertumbuhan omzet & rasio repeat order'],
    ];
    const insMap = db.prepare(`
      INSERT INTO hr_role_mappings (staff_username, function_area, role_level, responsibility, primary_kpi)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const m of mappings) insMap.run(...m);
  }

  // 2. Work Calendar (Kalender Kerja SDM)
  const calCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_work_calendar').get().cnt;
  if (calCount === 0) {
    const events = [
      ['2026-12-03', '2026-12-03', 'Produksi Grower & Giling Jagung (7 Karung)', 'Shift Produksi', 'Theo, Pit', 'Pagi', 'Selesai', 'Hasil 6 sak 15 kg; Gabriel sakit, Jerry absen.'],
      ['2026-12-05', '2026-12-05', 'Koordinasi Tiang Listrik PLN & Logistik Bandara', 'Koordinasi', 'Theo', 'Pagi', 'Selesai', '3x ke kantor PLN + 2x Bandara Nabire.'],
      ['2026-12-08', '2026-12-08', 'Servis PM Roller & Die Mesin LET180B (4-Roller)', 'Maintenance', 'Gabriel, Pit', 'Pagi', 'Terjadwal', 'Tindak lanjut kendala 30 Nov sebelum produksi penuh.'],
      ['2026-12-10', '2026-12-10', 'Test & Ukur (TDU-04): Praktik SOP Air Panas & K3', 'Evaluasi TDU', 'Jerry, Pit', 'Siang', 'Terjadwal', 'Ujian kelayakan operasi mandiri & penimbangan akurat.'],
      ['2026-12-12', '2026-12-12', 'Coaching Pencatatan Buku Kas & Order CRM', 'Pelatihan', 'Jidon, Shanti, Theo', 'Siang', 'Terjadwal', 'Sinkronisasi transaksi harian ke ePabrik & Google Sheets.'],
      ['2026-12-15', '2026-12-15', 'Evaluasi Tengah Bulan KPI Yield & Kesiapan 23 kVA', 'Koordinasi', 'Seluruh Tim KPG', 'Pagi', 'Terjadwal', 'Review capaian Desember & kesiapan migrasi 3-fasa.'],
    ];
    const insCal = db.prepare(`
      INSERT INTO hr_work_calendar (event_date, end_date, title, event_type, assigned_staff, shift, status, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Theo')
    `);
    for (const ev of events) insCal.run(...ev);
  }

  // 3. Gantt Chart (Program Pemberdayaan & TDU SDM)
  const ganttCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_gantt_items').get().cnt;
  if (ganttCount === 0) {
    const ganttItems = [
      ['Fase 1: Serah Terima Operasional & Pemetaan Peran PJ', 'Kaderisasi', 'Theo & Dion', '2026-11-13', '2026-11-30', 100, 'Selesai', 1, 'Briefing 4W1H, batas wewenang PR, & hak K3 Emergency Stop selesai.'],
      ['Fase 2: Sertifikasi Operator Mesin Pelet (LET160B & LET180B)', 'Sertifikasi Operator', 'Gabriel & Pit', '2026-11-20', '2026-12-18', 70, 'Berjalan', 0, 'Pit lulus LET160B; lanjut kalibrasi & PM mesin 4-roller LET180B.'],
      ['Fase 3: Program Test & Ukur (TDU) Masa Uji Coba Staf', 'Program TDU', 'Jerry (Evaluator: Gabriel)', '2026-12-01', '2026-12-22', 40, 'Berjalan', 0, 'Evaluasi disiplin kehadiran, K3 dasar, dan uji timbang/kemas 3 siklus.'],
      ['Fase 4: Pelatihan Operasi Panel 3-Fasa PLN 23 kVA', 'SOP & K3', 'Theo, Gabriel, Pit', '2026-12-10', '2027-01-10', 20, 'Berjalan', 1, 'Menyambut upgrade daya 7.7 → 23 kVA agar operasi simultan aman.'],
      ['Fase 5: Kaderisasi Farm Manager & Asesmen Kompetensi Q1', 'Kaderisasi', 'Gabriel & Theo', '2026-12-15', '2027-01-31', 10, 'Rencana', 1, 'Uji mandiri manajemen stok 32 hari, HPP, dan evaluasi tim bulanan.'],
    ];
    const insGantt = db.prepare(`
      INSERT INTO hr_gantt_items (title, category, owner_name, start_date, end_date, progress_pct, status, milestone, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Dion')
    `);
    for (const g of ganttItems) insGantt.run(...g);
  }

  // 4. Log Book Harian SDM
  const lbCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_logbook').get().cnt;
  if (lbCount === 0) {
    const logs = [
      ['2026-11-30', 'Pit', 'Pagi', 'Operasional', 'Mengambil alih shift utama saat Gabriel sakit; transisi dari mesin 4-roller ke 3-roller agar produksi tidak berhenti.', '3 batch Grower selesai, kadar air 10,8%', 'Mesin 4-roller LET180B perlu servis roller/die.', 'Theo (Disetujui)', 5],
      ['2026-12-03', 'Theo', 'Pagi', 'Operasional', 'Memimpin produksi harian 6 sak 15 kg + giling jagung 7 karung serta pengecekan stok benang jahit di Oyehe.', '165 kg pakan jadi + 7 karung jagung giling', 'Benang jahit habis; toko Sumber Jaya Teknik tutup pasca kerusuhan.', 'Dion (Disetujui)', 5],
      ['2026-12-04', 'Theo', 'Siang', 'Kendala & Solusi', 'Berhasil mendapatkan stok benang jahit pengganti sehingga pengemasan kembali berjalan normal.', 'Pengadaan benang jahit tuntas', 'Perlu stok pengaman perlengkapan kecil minimal 2 minggu.', 'Dion (Disetujui)', 4],
      ['2026-12-05', 'Theo', 'Pagi', 'Observasi Lapangan', '3 kali koordinasi langsung ke kantor PLN hingga teknisi datang memperbaiki gangguan tiang listrik depan; 2 kali trip Bandara Nabire.', 'Teknisi PLN turun ke lokasi gangguan tiang', 'Aktivitas cetak pelet libur 1 hari karena listrik padam.', '', 4],
    ];
    const insLb = db.prepare(`
      INSERT INTO hr_logbook (log_date, staff_name, shift, activity_type, summary, output_achieved, issue_notes, supervisor_signoff, rating_1_5, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Theo')
    `);
    for (const l of logs) insLb.run(...l);
  }

  // 5. Sistem Test dan Ukur (TDU) SDM
  const tduCount = db.prepare('SELECT COUNT(*) AS cnt FROM hr_tdu_assessments').get().cnt;
  if (tduCount === 0) {
    const tdus = [
      ['2026-10-18', 'Gabriel', 'TDU-2026-001', 'Uji Penguasaan SOP Air Panas 90°C & Kalibrasi Moisture Meter', 'Uji QC Kadar Air', 'Dion', 92, 96, 94, 94.4, 'A — Kompeten Unggul', 'Lulus', 'Kadar air kering ≤ 12%, pelet tidak hancur', 'Kadar air 10,8%, yield 98,5%', 'Sangat teliti, siap menjadi mentor operator junior.', 'Jadwalkan pendampingan Pit untuk PM 4-roller.'],
      ['2026-10-25', 'Pit', 'TDU-2026-002', 'Uji Praktik Start-Stop Mesin Pelet & Giliran Daya PLN 7.7 kVA', 'Praktik Mesin Pelet', 'Dion & Gabriel', 80, 90, 88, 86.6, 'A — Kompeten Unggul', 'Lulus', '0 trip MCB dalam 3 batch berturut-turut', '0 trip MCB, 3 batch tuntas tepat waktu', 'Terampil dan tanggap di lapangan.', 'Lanjutkan TDU kalibrasi gap roller LET180B.'],
      ['2026-11-16', 'Theo', 'TDU-2026-003', 'Simulasi Tata Kelola PJ: Laporan 17:00 WIT, FORM_PR & K3 Stop', 'Simulasi Manajemen', 'Dion', 86, 84, 92, 86.2, 'A — Kompeten Unggul', 'Lulus', 'Laporan lengkap < 17:15 WIT & tepat wewenang PR', 'Tepat waktu, klasifikasi wewenang 100% benar', 'Komunikasi cepat & proaktif koordinasi PLN/lapangan.', 'Perkuat pendalaman teknis formulasi ME & kalkulator mixing.'],
      ['2026-11-28', 'Jerry', 'TDU-2026-004', 'Evaluasi TDU Tahap 1: K3 Dasar, Timbang Bahan & Disiplin Shift', 'Uji K3 & Listrik', 'Gabriel', 62, 65, 60, 63.1, 'C — Perlu Pembinaan', 'Remedial', 'Kehadiran ≥ 95%, kesalahan timbang < 1%', 'Kehadiran masih fluktuatif, perlu pendampingan penuh', 'Pemahaman dasar cukup, namun konsistensi kehadiran & SOP perlu ditingkatkan.', 'Uji ulang TDU Tahap 1 pada 10 Des 2026 bersama Gabriel & Theo.'],
    ];
    const insTdu = db.prepare(`
      INSERT INTO hr_tdu_assessments (
        test_date, staff_name, test_code, test_title, category, evaluator_name,
        score_teori, score_praktik, score_sikap, total_score, grade, pass_status,
        target_metric, actual_metric, feedback_notes, follow_up_plan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of tdus) insTdu.run(...t);
  }
}

function ensureNewTablesPopulated(db) {
  const catCount = db.prepare('SELECT COUNT(*) AS cnt FROM machine_catalog').get().cnt;
  if (catCount === 0) {
    seedMachineCatalog(db);
  }
  const driveCount = db.prepare('SELECT COUNT(*) AS cnt FROM gdrive_files').get().cnt;
  if (driveCount === 0) {
    seedDriveFilesSnapshot(db);
  }
  const pmCount = db.prepare('SELECT COUNT(*) AS cnt FROM machine_maintenance').get().cnt;
  if (pmCount === 0) {
    seedMachineMaintenance(db);
  }
  seedDynamicSchemasAndHr(db);
  ensureDefaultStesRevisions(db);
  // Ensure connector config keys exist on upgraded DBs
  const extraConfigs = [
    ['gdrive_folder_id', DEFAULT_GDRIVE_FOLDER_ID, 'Google Drive Folder ID (03_Pabrik_Pakan)', 'integrasi'],
    ['gsheets_kalkulator_id', DEFAULT_KALKULATOR_SHEET_ID, 'Google Sheet ID Kalkulator_Bahan_Pakan_KPG_v3', 'integrasi'],
    ['gsheets_sales_id', DEFAULT_SALES_SHEET_ID, 'Google Sheet ID Laporan penjualan Pakan', 'integrasi'],
    ['gsheets_4w1h_id', DEFAULT_4W1H_SHEET_ID, 'Google Sheet ID 4W1H Serah Terima', 'integrasi'],
    ['gdrive_apps_script_url', '', 'Google Apps Script Web App Bridge URL', 'integrasi'],
    ['google_api_key', '', 'Google Drive API Key', 'integrasi'],
  ];
  const stmt = db.prepare('INSERT OR IGNORE INTO system_config (key, value, label, category) VALUES (?, ?, ?, ?)');
  for (const c of extraConfigs) {
    stmt.run(...c);
  }
}

function seedIfEmpty(db) {
  return seedDatabase(db, { reset: false });
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  const db = createDatabase();
  const res = seedDatabase(db, { reset });
  console.log('Seed completed:', res);
}

module.exports = {
  seedDatabase,
  seedIfEmpty,
  seedMachineCatalog,
  seedDynamicSchemasAndHr,
};
