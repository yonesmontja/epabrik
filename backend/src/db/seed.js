const { createDatabase, getDb } = require('./database');
const { hashPin } = require('../middleware/auth');
const { solveAllFormulas, evaluateProductionBatch } = require('../services/formulaEngine');

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function seedDatabase(db, { reset = false } = {}) {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (!reset && existingUsers.cnt > 0) {
    return { seeded: false, reason: 'already_populated' };
  }

  db.exec('BEGIN TRANSACTION');
  try {
    if (reset) {
      const tables = [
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

    // 1. Users (Real KPG MARTEN Team — default PIN: 1234 for quick demo, individually hashed)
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

    // 2. System Config (Sinkron Kalkulator_Bahan_Pakan_KPG_v3 & 4W1H Serah Terima)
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

    // 4. Stock Receipts (Real 18 Receipts from STOK sheet)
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

    // Build formula engine for evaluating real historical production batches
    const matRows = db.prepare('SELECT * FROM raw_materials').all();
    const matMap = Object.fromEntries(matRows.map((m) => [m.code, m]));
    const cfgRows = db.prepare('SELECT key, value FROM system_config').all();
    const cfgMap = Object.fromEntries(cfgRows.map((c) => [c.key, c.value]));
    const formulaResult = solveAllFormulas(matMap, cfgMap);

    // 5. Real Historical Production Logs (28 Sep – 21 Nov 2026, aggregated & faithful to LOG PRODUKSI KPG v3)
    // Format: [date, session, variant, jagung, dedak, ikan, min10, pigmix, ligno, sak25, weighedKg, inhouse25, sold25, sample25, doughM, dryM, operator, notes]
    const rawLogs = [
      ['2026-09-28', 'Malam', 'Legacy v1', 38.4, 16.0, 24.0, 0.80, 0.40, 0.40, 3.0, 80.0, 0, 0, 0, 36.0, 12.2, 'Gabriel', 'Batch perdana MARTEN'],
      ['2026-09-29', 'Pagi', 'Legacy v1', 40.0, 16.67, 25.0, 0.83, 0.42, 0.42, 3.0, 83.3, 2.0, 0, 0, 38.0, 12.5, 'Gabriel', 'Produksi sesi pagi'],
      ['2026-09-29', 'Siang', 'Legacy v1', 80.0, 33.34, 50.0, 1.66, 0.84, 0.84, 6.0, 166.0, 2.0, 1.0, 0, 38.0, 12.4, 'Gabriel', '2 batch sesi siang + penjualan 1 sak'],
      ['2026-09-30', 'Pagi', 'Legacy v1', 40.0, 16.67, 25.0, 0.83, 0.42, 0.42, 2.0, 83.0, 2.0, 0, 0, 37.5, 12.3, 'Gabriel', ''],
      ['2026-09-30', 'Siang', 'Legacy v1', 40.0, 16.67, 25.0, 0.83, 0.42, 0.42, 1.0, 82.0, 2.0, 0, 0, 38.0, 12.6, 'Gabriel', 'Listrik padam dari PLN sejak pukul 11.00 sampai 16.00 WIT'],
      ['2026-09-30', 'Malam', 'Legacy v1', 40.0, 16.67, 25.0, 0.83, 0.42, 0.42, 3.0, 83.3, 0, 0, 0, 37.0, 12.1, 'Gabriel', 'Lanjutkan sesi malam untuk selesaikan target hari ini'],
      ['2026-10-01', 'Pagi', 'Legacy v1', 80.0, 33.34, 50.0, 1.66, 0.84, 0.84, 6.0, 166.2, 2.0, 0, 0, 37.5, 12.0, 'Gabriel', 'Sesi pagi dimulai 08.34 sampai 12.34 WIT'],
      ['2026-10-01', 'Siang', 'Legacy v1', 40.0, 16.67, 25.0, 0.83, 0.42, 0.42, 3.0, 76.2, 0, 0, 0, 39.0, 13.0, 'Pit', 'Susut pengeringan lebih tinggi'],
      ['2026-10-02', 'Pagi', 'Lapangan', 90.0, 24.0, 44.0, 1.60, 0.80, 0.80, 6.0, 160.6, 2.0, 0, 0, 38.0, 12.6, 'Gabriel', 'Kadar air 38% keluar mesin pelet; jemur 2 jam -> 12,6%'],
      ['2026-10-02', 'Siang', 'Lapangan', 45.0, 12.0, 22.0, 0.80, 0.40, 0.40, 3.0, 80.0, 2.0, 1.0, 0, 38.0, 12.5, 'Gabriel', 'Ibu Pendeta beli 1 karung'],
      ['2026-10-03', 'Pagi', 'Lapangan', 45.0, 12.0, 22.0, 0.80, 0.40, 0.40, 6.0, 80.0, 3.0, 0, 0, 37.0, 12.4, 'Pit', ''],
      ['2026-10-05', 'Pagi', 'Grower', 50.0, 11.0, 23.2, 0.90, 0.43, 0.43, 2.0, 70.0, 0, 0, 0, 39.0, 12.8, 'Gabriel', 'Sebagian sisa adonan lanjut ke sesi siang'],
      ['2026-10-05', 'Siang', 'Grower', 50.0, 11.0, 23.0, 0.90, 0.40, 0.40, 4.0, 100.0, 2.5, 0, 0, 38.5, 12.5, 'Gabriel', 'Ada sisa campuran dari sesi pagi diteruskan ke sesi siang'],
      ['2026-10-05', 'Malam', 'Grower', 50.0, 11.0, 23.0, 0.90, 0.40, 0.40, 3.0, 85.0, 0, 0, 0, 37.5, 12.2, 'Gabriel', ''],
      ['2026-10-06', 'Pagi', 'Grower', 50.0, 11.0, 23.0, 0.90, 0.40, 0.40, 3.0, 85.0, 4.0, 0, 0, 38.0, 12.8, 'Gabriel', 'Menjemur karung minggu lalu agar kadar air <14%; siang rakit flexible conveyor'],
      ['2026-10-07', 'Pagi', 'Grower', 71.0, 15.6, 33.0, 1.20, 0.60, 0.60, 5.0, 122.0, 2.0, 1.0, 0, 38.0, 12.4, 'Gabriel', 'Insiden jari tengah Dion terluka conveyor; dilanjutkan Albert & Gabriel; Pak Nahor beli 1 sak'],
      ['2026-10-07', 'Siang', 'Grower', 35.0, 7.7, 16.2, 0.60, 0.30, 0.30, 2.0, 59.0, 2.0, 0, 0, 34.0, 12.1, 'Gabriel', 'Conveyor lengkap (flexible + screw); 59 kg/jam, air 4 liter'],
      ['2026-10-08', 'Pagi', 'Grower', 90.0, 19.5, 42.0, 1.50, 0.90, 0.90, 6.0, 154.8, 2.0, 0, 0, 35.0, 12.0, 'Gabriel', '3 batch pagi selesai dijemur'],
      ['2026-10-08', 'Siang', 'Grower', 80.0, 18.0, 38.0, 1.40, 0.80, 0.80, 4.0, 138.5, 2.0, 0, 0, 35.0, 12.2, 'Pit', '2 batch sesi siang'],
      ['2026-10-09', 'Pagi', 'Grower', 80.0, 18.0, 38.0, 1.40, 0.80, 0.80, 4.0, 138.6, 2.0, 0, 0, 35.0, 12.1, 'Gabriel', '2 batch pagi'],
      ['2026-10-10', 'Pagi', 'Grower', 40.0, 9.0, 19.0, 0.70, 0.40, 0.40, 4.0, 69.5, 4.0, 0, 0, 35.0, 12.0, 'Gabriel', ''],
      ['2026-10-12', 'Pagi', 'Grower', 60.0, 15.6, 28.6, 1.00, 0.52, 0.14, 4.0, 104.4, 2.0, 0, 0, 34.0, 11.8, 'Gabriel', 'Transisi dosis Lignobond 0,10%'],
      ['2026-10-13', 'Pagi', 'Grower', 30.0, 7.8, 14.3, 0.50, 0.26, 0.07, 2.0, 52.3, 2.0, 0, 0, 34.0, 11.7, 'Gabriel', ''],
      ['2026-10-14', 'Pagi', 'Grower', 30.0, 7.8, 14.3, 0.50, 0.26, 0.07, 2.0, 52.1, 2.0, 0, 0, 34.0, 11.6, 'Pit', ''],
      ['2026-10-15', 'Pagi', 'Grower', 42.69, 11.08, 20.33, 0.75, 0.38, 0.08, 3.0, 75.0, 1.0, 0, 0, 33.0, 11.8, 'Gabriel', 'Total harian sesuai formula Grower'],
      ['2026-10-16', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 0.5, 0, 0, 33.0, 11.9, 'Gabriel', ''],
      ['2026-10-17', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 1.0, 0, 0, 33.0, 11.5, 'Pit', ''],
      ['2026-10-19', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 1.0, 0, 0, 33.0, 11.7, 'Gabriel', ''],
      ['2026-10-20', 'Pagi', 'Grower', 60.0, 15.6, 28.6, 1.03, 0.56, 0.14, 4.0, 105.0, 4.0, 0, 0, 33.0, 11.6, 'Gabriel', '2 batch pagi'],
      ['2026-10-21', 'Pagi', 'Grower', 120.0, 31.2, 57.2, 2.12, 1.20, 0.28, 8.0, 212.0, 5.0, 0, 0, 32.0, 11.4, 'Gabriel', '4 batch pagi — kinerja optimal'],
      ['2026-10-22', 'Pagi', 'Grower', 40.0, 9.0, 19.0, 0.70, 0.40, 0.07, 2.0, 69.0, 1.0, 30.0, 0, 33.0, 11.6, 'Gabriel', 'Pengiriman 30 sak 25 kg terjual'],
      ['2026-10-23', 'Pagi', 'Grower', 28.46, 7.38, 13.55, 0.50, 0.25, 0.05, 2.0, 50.0, 2.0, 0, 0, 32.0, 11.5, 'Gabriel', ''],
      ['2026-10-24', 'Pagi', 'Grower', 71.58, 18.57, 34.09, 1.26, 0.63, 0.13, 5.0, 125.0, 1.0, 0, 0, 32.0, 11.4, 'Gabriel', ''],
      ['2026-10-26', 'Pagi', 'Grower', 42.73, 11.09, 20.35, 0.75, 0.38, 0.08, 3.0, 75.0, 2.0, 0, 0, 32.0, 11.6, 'Gabriel', ''],
      ['2026-10-27', 'Pagi', 'Grower', 42.69, 11.08, 20.33, 0.75, 0.38, 0.08, 3.0, 75.0, 1.0, 0, 0, 32.0, 11.5, 'Pit', ''],
      ['2026-10-28', 'Pagi', 'Grower', 56.92, 14.77, 27.11, 1.00, 0.50, 0.10, 4.0, 100.0, 1.0, 0, 0, 31.0, 11.4, 'Gabriel', ''],
      ['2026-10-29', 'Pagi', 'Grower', 71.22, 18.48, 33.92, 1.26, 0.63, 0.13, 5.0, 125.0, 2.0, 0, 0, 31.0, 11.3, 'Gabriel', ''],
      ['2026-10-30', 'Pagi', 'Grower', 85.29, 22.13, 40.62, 1.50, 0.75, 0.15, 6.0, 150.0, 2.0, 0, 0, 31.0, 11.4, 'Gabriel', ''],
      ['2026-10-31', 'Pagi', 'Grower', 40.0, 10.0, 19.0, 0.71, 0.30, 0.07, 2.0, 70.0, 1.0, 26.0, 0, 31.0, 11.2, 'Gabriel', 'Order Distributor Marius Tebai 26 sak @25kg'],
      ['2026-11-02', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 1.0, 0, 0, 31.0, 11.4, 'Gabriel', ''],
      ['2026-11-03', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 1.0, 0, 0, 31.0, 11.5, 'Pit', ''],
      ['2026-11-04', 'Pagi', 'Grower', 71.58, 18.57, 34.09, 1.26, 0.63, 0.13, 5.0, 125.0, 0, 0, 0, 30.0, 11.2, 'Gabriel', ''],
      ['2026-11-05', 'Pagi', 'Grower', 57.26, 14.86, 27.27, 1.01, 0.51, 0.10, 4.0, 100.0, 1.0, 0, 0, 30.0, 11.3, 'Gabriel', ''],
      ['2026-11-06', 'Pagi', 'Grower', 28.63, 7.43, 13.64, 0.51, 0.25, 0.05, 2.0, 50.0, 0, 0, 0, 30.0, 11.1, 'Pit', ''],
      ['2026-11-07', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 1.0, 0, 0, 30.0, 11.2, 'Gabriel', ''],
      ['2026-11-09', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 0, 0, 0, 29.5, 11.0, 'Gabriel', ''],
      ['2026-11-10', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 0, 0, 0, 29.0, 11.0, 'Gabriel', ''],
      ['2026-11-11', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 0, 0, 0, 29.0, 10.9, 'Gabriel', ''],
      ['2026-11-12', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 0, 0, 0, 29.0, 10.9, 'Gabriel', ''],
      ['2026-11-13', 'Pagi', 'Grower', 114.53, 29.72, 54.55, 2.02, 1.01, 0.20, 8.0, 200.0, 0, 1.0, 5.0, 28.5, 10.8, 'Gabriel', 'Awal masa serah terima Dion -> Theo; 1 sak terjual, 5 sampel'],
      ['2026-11-14', 'Pagi', 'Grower', 120.0, 30.0, 57.0, 2.13, 0.90, 0.21, 8.4, 209.2, 0, 0, 0, 28.0, 10.8, 'Gabriel', '3 batch pagi — SOP air panas 85-95°C + pemeraman 15 mnt diterapkan'],
      ['2026-11-16', 'Pagi', 'Grower', 240.0, 60.0, 114.0, 4.26, 1.80, 0.42, 15.9, 393.5, 0, 0, 0, 28.0, 10.7, 'Gabriel', '6 batch pagi — peningkatan output harian'],
      ['2026-11-17', 'Pagi', 'Grower', 80.0, 20.0, 38.0, 1.42, 0.60, 0.14, 4.0, 100.0, 0, 20.0, 1.0, 28.0, 10.9, 'Gabriel', 'Pembelian 10 sak @50kg Pak Sitohang jam 21.00 WIT (PIC Jidon) + 1 sampel 25kg'],
      ['2026-11-18', 'Pagi', 'Grower', 160.0, 40.0, 76.0, 2.84, 1.20, 0.28, 8.0, 272.0, 0, 0, 0, 27.5, 10.6, 'Gabriel', '4 batch pagi — pelet keras & kokoh'],
      ['2026-11-19', 'Pagi', 'Grower', 200.0, 50.0, 95.0, 3.55, 1.50, 0.35, 10.0, 340.0, 0, 2.0, 0, 27.5, 10.5, 'Gabriel', '5 batch pagi; sore Bapak Suku Mee (Amoye) beli 1 sak @50kg'],
      ['2026-11-20', 'Pagi', 'Grower', 320.0, 80.0, 152.0, 5.68, 2.40, 0.56, 16.0, 544.0, 0, 0, 0, 27.0, 10.6, 'Gabriel', '8 batch (rekor harian 544 kg!) — lembur terukur'],
      ['2026-11-21', 'Pagi', 'Grower', 200.0, 50.0, 95.0, 3.55, 1.50, 0.35, 10.0, 348.0, 0, 0, 0, 27.0, 10.4, 'Gabriel', '5 batch selesai + ±50 kg di mesin pengering & green house'],
    ];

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

    rawLogs.forEach((row, idx) => {
      const [
        prodDate, session, variant, jagung, dedak, ikan, min10, pigmix, ligno,
        sak25, weighedKg, inhouse25, sold25, sample25, doughM, dryM, operator, notes,
      ] = row;
      const evalRes = evaluateProductionBatch(
        {
          variant,
          jagung_kg: jagung,
          dedak_kg: dedak,
          tepung_ikan_kg: ikan,
          mineral10_kg: min10,
          pigmix_kg: pigmix,
          lignobond_kg: ligno,
          output_sak25: sak25,
          output_sak50: 0,
          weighed_kg: weighedKg,
          moisture_dry_pct: dryM,
        },
        formulaResult,
        cfgMap
      );
      const batchCode = `MRT-${prodDate.replace(/-/g, '')}-${String(idx + 1).padStart(2, '0')}`;
      const expiryDate = addDays(prodDate, 90);
      const isNewSop = prodDate >= '2026-11-14';
      const waterTemp = isNewSop ? 90 : 28;
      const waterLiters = Math.round(evalRes.total_input_kg * (isNewSop ? 0.16 : 0.25) * 10) / 10;
      const condMin = isNewSop ? 18 : 0;

      insertProd.run(
        batchCode, prodDate, expiryDate, session, variant,
        jagung, dedak, ikan, min10, pigmix, ligno,
        evalRes.total_input_kg, sak25, 0, weighedKg, evalRes.effective_kg, evalRes.yield_pct,
        inhouse25, sold25, sample25,
        doughM, dryM, evalRes.qc_status, waterTemp, waterLiters, condMin,
        evalRes.formula_max_diff, evalRes.formula_compliant, evalRes.flag, evalRes.valid_batch, operator, notes
      );
    });

    // 6. Customers (Real customers from Laporan penjualan Pakan)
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

    // 7. Sales & Cash Ledger Transactions (Real data from Laporan penjualan Pakan — amounts in Rp)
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

    // 9. Machines Registry (Real MARTEN factory machines)
    const machines = [
      ['LET180B', 'Mesin Pelet LET180B (Utama)', 'Pelet', 4.0, 'Fasa R (target 23 kVA)', 24.5, 11.0, 17.8, 'Aktif', 'Gabriel, Pit', '08:00 – 12:00 & 13:30 – 16:30 (Prioritas Utama)', '2026-11-15', 'Didahulukan pada PLN 7.700 VA; tidak boleh nyala bareng pelet lain sebelum 23 kVA'],
      ['LET160B-1', 'Mesin Pelet LET160B #1', 'Pelet', 3.0, 'Fasa S (target 23 kVA)', 19.0, 8.5, 14.2, 'Aktif', 'Gabriel, Pit', 'Bergantian dengan LET180B', '2026-11-12', 'Operasi bergantian pada daya 7.700 VA'],
      ['LET160B-2', 'Mesin Pelet LET160B #2', 'Pelet', 3.0, 'Fasa T (target 23 kVA)', 19.2, 8.8, 14.5, 'Siaga', 'Gabriel, Pit', 'Cadangan / paralel setelah PLN 23 kVA aktif', '2026-11-10', 'Siap paralel begitu 3-fasa 23 kVA terpasang'],
      ['AGR-MVT100', 'Mixer Vertikal AGR-MVT100 (100 kg)', 'Mixer', 2.2, 'Fasa R/S', 14.0, 6.2, 10.5, 'Aktif', 'Gabriel, Pit', '07:40 – 08:00 & sela batch (di luar jam pelet)', '2026-11-18', 'Pencampuran kering 5–10 menit termasuk Lignobond bubuk'],
      ['HAMMER-01', 'Mesin Penggiling / Hammer Mill', 'Penggiling', 2.2, 'Fasa T', 15.0, 6.5, 11.2, 'Aktif', 'Gabriel, Pit', 'Sore / di luar jam pelet utama', '2026-11-14', 'Giling jagung sebelum sesi mixing'],
      ['DRYER-01', 'Mesin Pengering & Green House (96 m²)', 'Pengering', 1.5, 'Fasa S', 8.0, 5.0, 6.8, 'Aktif', 'Gabriel, Pit, Jerry', '10:00 – 16:30 WIT', '2026-11-18', 'Target kering 10–11% (Seed Moisture Meter); tolak >14%'],
      ['CONV-FLEX', 'Flexible & Screw Conveyor', 'Conveyor', 1.1, 'Fasa R', 6.5, 3.2, 5.0, 'Perhatian K3', 'Gabriel', 'Operasi diawasi — wajib APD', '2026-10-08', 'Area pernah terjadi insiden luka jari (7 Okt). Wajib pelindung & dilarang operasi sendirian'],
      ['KATROL-01', 'Katrol Listrik Angkat Karung (Rencana)', 'Material Handling', 1.0, 'Fasa T', null, null, null, 'Pengadaan PR', 'Gabriel, Pit', 'Setelah terpasang & uji beban', '', 'PR-KPG-2026-002 diajukan ke Shanti'],
    ];
    const insertMach = db.prepare(`
      INSERT INTO machines (code, name, machine_type, rated_kw, phase_assignment, measured_amp_start, measured_amp_idle, measured_amp_load, status, allowed_operators, schedule_slot, last_maintenance, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of machines) {
      insertMach.run(...m);
    }

    // 10. PLN Outage Logs
    const outages = [
      ['2026-09-30', '11:00', '16:00', 300, 'LET180B, AGR-MVT100', 'Pemadaman PLN 5 jam; produksi dilanjutkan sesi malam untuk kejar target', 'Gabriel'],
      ['2026-11-15', '13:15', '14:45', 90, 'LET180B', 'Pemadaman mendadak siang hari; adonan ditutup terpal', 'Gabriel'],
      ['2026-11-19', '10:20', '11:05', 45, 'LET160B-1, DRYER-01', 'MCB sempat trip saat beban puncak, giliran mesin diperketat', 'Pit'],
    ];
    const insertOutage = db.prepare(`
      INSERT INTO pln_outages (outage_date, start_time, end_time, duration_minutes, affected_machines, notes, reported_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of outages) {
      insertOutage.run(...o);
    }

    // 11. Safety Incidents (Real historical K3 record from 07/10/2026)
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

    // 12. 4W1H Tasks (All 33 real handover & factory tasks from 4W1H_Serah_Terima_Theo_Pabrik_Marten_1126V1)
    const tasks = [
      [1, 'A. Serah Terima', 'Briefing kondisi pabrik: target, kapasitas mesin, formula aktif, stok bahan, status penjualan', 'Dion', 'Theo', '2026-11-13', '2026-11-14', 'Pabrik Wonorejo', 'Theo harus tahu angka dasar sebelum memegang target', 'Dion memaparkan CATATAN UTAMA & TARGET; keliling pabrik 1 jam; presentasi ke Bu Yulia', 'Catatan briefing terlampir', 'Selesai'],
      [2, 'A. Serah Terima', 'Walk-through pabrik: mesin, panel listrik, gudang, area jemur; cek SOP & izin operator', 'Theo', 'Gabriel', '2026-11-16', '2026-11-17', 'Pabrik, area jemur, gudang', 'PJ harus mengenali titik risiko sebelum bertanggung jawab', 'Gabriel memandu; Theo memotret panel & titik bahaya; cek sertifikat operator', 'Foto + daftar titik risiko', 'Proses'],
      [3, 'A. Serah Terima', 'Susun daftar kontak dan peran: Pak Eng, Shanti, Jidon, Pak Erens, Albert/Labene, teknisi, PLN, Kios 77', 'Theo', 'Dion', '2026-11-16', '2026-11-18', 'WhatsApp / Kantor', 'Respon cepat saat Dion berada di Bogor', 'Susun 1 lembar kontak dan tempel di kantor pabrik + simpan di aplikasi MARTEN', '1 lembar kontak aktif', 'Selesai'],
      [4, 'A. Serah Terima', 'Akses penuh data: Drive (01_Formulasi, 03_Pabrik_Pakan, 04_Supply_Chain, 08_SDM_SOP), Kalkulator Mixing, Log Produksi', 'Dion', 'Theo', '2026-11-16', '2026-11-27', 'Google Drive / MARTEN App', 'Keputusan operasional butuh data langsung', 'Dion membagikan folder; Theo menguji akses di HP Android dan laptop', 'Theo bisa membuka semua data', 'Proses'],
      [5, 'A. Serah Terima', 'Simulasi 3 hari: Theo memimpin pabrik penuh, Dion hanya mengamati', 'Theo', 'Gabriel, Pit, Jerry', '2026-12-01', '2026-12-03', 'Pabrik Wonorejo', 'Uji alur kerja mandiri sebelum Dion berangkat', 'Briefing pagi, laporan sore, keputusan Theo; Dion mencatat celah', 'Daftar celah & perbaikan', 'Belum'],
      [6, 'A. Serah Terima', 'Dokumen serah terima final & konfirmasi batas wewenang, anggaran, kanal komunikasi', 'Dion', 'Theo, Pak Eng', '2026-12-04', '2026-12-04', 'Kantor / WA', 'Kejelasan wewenang mencegah keraguan keputusan', 'Konfirmasi batas anggaran & waktu respon Dion; salinan ke Pak Eng', 'Dokumen terkonfirmasi', 'Belum'],
      [7, 'B. Produksi & Tambal Sulam', 'Aktifkan kembali log produksi harian secara penuh (sempat terhenti sejak 21 Okt)', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Pabrik Wonorejo', 'Tanpa data, kapasitas dan target tak bisa dikoreksi', 'Isi setiap sore: sak, kg, kadar air, jam pelet, kendala, stok; Theo periksa tiap hari', 'Log terisi 100% hari kerja', 'Proses'],
      [8, 'B. Produksi & Tambal Sulam', 'Ukur arus tiap mesin saat beban penuh: 3 pelet, mixer, penggiling, pengering', 'Theo', 'Gabriel + Teknisi Listrik', '2026-11-16', '2026-11-19', 'Panel pabrik', 'Menentukan keputusan genset & pembagian fasa R/S/T', 'Beli clamp meter via PR; catat arus start, kosong, beban penuh ±10 menit', 'Tabel arus per mesin', 'Proses'],
      [9, 'B. Produksi & Tambal Sulam', 'Terapkan jadwal giliran mesin di PLN 7.700 VA (LET180B prioritas)', 'Theo', 'Gabriel', '2026-11-17', '2026-12-05', 'Pabrik', 'Hanya satu motor besar kuat menyala sekali waktu pada 7.700 VA', 'Jadwal jam per mesin ditempel di dinding; Theo cek kepatuhan harian', 'Jadwal tertempel & patuh', 'Selesai'],
      [10, 'B. Produksi & Tambal Sulam', 'Pasang katrol listrik untuk angkat karung & bahan (area insiden konveyor)', 'Theo', 'Gabriel, Pit', '2026-11-17', '2026-11-27', 'Pabrik', 'Kurangi tenaga manual & risiko cedera K3', 'PR ke Shanti; verifikasi harga; pasang dengan teknisi; uji beban', 'Katrol terpasang & teruji', 'Proses'],
      [11, 'B. Produksi & Tambal Sulam', 'Evaluasi kecukupan mixer AGR-MVT100 untuk formula tanpa minyak', 'Theo', 'Gabriel', '2026-11-17', '2026-11-27', 'Pabrik', 'Pencampuran tidak boleh menjadi bottleneck mesin pelet', 'Evaluasi waktu aduk 5–10 menit & kapasitas; tentukan perlu mixer tambahan atau tidak', 'Keputusan beli/tidak', 'Belum'],
      [12, 'B. Produksi & Tambal Sulam', 'Evaluasi & keputusan status Jerry (masa uji coba SDM tambahan)', 'Theo', 'Gabriel, Siska (HR)', '2026-11-13', '2026-11-28', 'Pabrik', 'Tambahan 1 SDM bagian dari skenario tambal sulam', 'Nilai kehadiran, kepatuhan K3, output selama 2 minggu; keputusan tertulis', 'Form penilaian SDM', 'Proses'],
      [13, 'B. Produksi & Tambal Sulam', 'Jalankan lembur 9 jam bila staf bersertifikat hadir (target ≥ 215 kg/hari)', 'Theo', 'Gabriel, Pit', '2026-11-24', '2026-12-05', 'Pabrik', 'Model v4: lembur naikkan kapasitas ke ±215 kg/hari (+Rp 2,4 jt)', 'Mulai setelah log & jadwal giliran stabil; Theo setujui upah lembur', 'Kapasitas harian ≥ 215 kg', 'Proses'],
      [14, 'B. Produksi & Tambal Sulam', 'Perluas pengeringan (terpal + area jemur beratap) & terapkan SOP Air Panas 85-95°C', 'Theo', 'Gabriel, Pit, Jerry', '2026-11-17', '2026-11-30', 'Area jemur & Green House', 'Terpal 96 m² membatasi di ±230 kg/hari; target kering 10-11%', 'Pesan terpal lewat PR; ukur kadar air adonan 26-30% & kering 10-11%', 'Kapasitas jemur ≥ kapasitas pelet', 'Proses'],
      [15, 'B. Produksi & Tambal Sulam', 'Cek stok bahan baku rutin tiap Senin & pantau titik pesan ulang', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Gudang', 'Mencegah stok habis (lead time kapal SBY–Nabire 25 hari)', 'Hitung hari cakupan; koordinasi Pak Erens, Albert/Labene, Kios 77', 'Tabel stok mingguan', 'Proses'],
      [16, 'B. Produksi & Tambal Sulam', 'QC tiap batch: kadar air ≤14% (target 10-11%), visual, nomor batch & kadaluarsa', 'Theo', 'Gabriel', '2026-11-17', '2026-12-05', 'Pabrik', 'Menjaga mutu pakan sebelum dijual ke peternak', 'Uji moisture meter, tolak batch >14% untuk dijual, catat nomor batch', 'Catatan QC 100% batch', 'Proses'],
      [17, 'C. Listrik & PLN', 'Konfirmasi tanggal pasti pasang PLN 23 kVA 3-fasa dan persyaratannya', 'Theo', 'Shanti', '2026-11-16', '2026-11-18', 'Kantor PLN Nabire / WA', 'PLN 23 kVA menaikkan kapasitas dari ±215 ke ±416 kg/hari', 'Hubungi PLN dengan nomor permohonan; dokumentasi foto/video 10-20 detik saat pasang', 'Tanggal PLN tertulis', 'Proses'],
      [18, 'C. Listrik & PLN', 'Catat setiap pemadaman PLN: tanggal, durasi, mesin terhenti', 'Theo', 'Gabriel', '2026-11-16', '2026-12-05', 'Pabrik', 'Basis data kelayakan genset (impas bila padam ≥ 9–12 jam/bulan)', 'Input setiap padam di tab Mesin & PLN aplikasi MARTEN', 'Rekap padam mingguan', 'Proses'],
      [19, 'C. Listrik & PLN', 'Siapkan 1 halaman rekomendasi keputusan genset 11 kVA untuk Pak Eng', 'Theo', 'Shanti', '2026-12-01', '2026-12-04', 'Kantor', 'Genset 11 kVA bernilai bersih −Rp 45–46 jt sampai Des bila tidak perlu', 'Gabungkan arus ukur, data padam, dan Model_Tambal_Sulam_v4', '1 halaman rekomendasi', 'Belum'],
      [20, 'D. Penjualan & Keuangan', 'Susun daftar pelanggan sasaran P1 dan P2 (≥ 20 peternak Nabire)', 'Theo', 'Jidon', '2026-11-16', '2026-11-20', 'Nabire Kota', 'Permintaan pasar menjaga agar produksi tidak menumpuk di gudang', 'Jidon mendata nama, HP, jumlah babi, kebutuhan sak/bulan; Theo review', 'Daftar ≥ 20 peternak', 'Proses'],
      [21, 'D. Penjualan & Keuangan', 'Distribusi sampel uji coba 25 kg ke peternak P1 & catat umpan balik', 'Theo', 'Jidon, Gabriel', '2026-11-23', '2026-12-04', 'Kandang peternak', 'Peternak beralih bila kualitas & pertumbuhan terbukti', 'Bagikan sak 25 kg, catat berat awal dan hasil kunjungan kandang', 'Umpan balik tertulis', 'Proses'],
      [22, 'D. Penjualan & Keuangan', 'Rekrut 1–2 agen konsinyasi di Nabire & Kaliharapan', 'Theo', 'Jidon', '2026-11-23', '2026-12-04', 'Nabire & Kaliharapan', 'Memperluas jangkauan distribusi tanpa menambah staf', 'Beri harga agen, catat stok titip, tagih mingguan (prospek: Jun Retail)', 'Perjanjian agen', 'Proses'],
      [23, 'D. Penjualan & Keuangan', 'Catat penjualan harian, penagihan, dan pisahkan pakan inhouse babi KPG', 'Theo', 'Shanti', '2026-11-16', '2026-12-05', 'Kantor', 'Arus kas transparan & siap masuk UM Closingan', 'Catat pelanggan, sak, harga, tanggal bayar di modul Penjualan & Kas', 'UM Closingan Nov rapi', 'Proses'],
      [24, 'D. Penjualan & Keuangan', 'Selesaikan Closingan Keuangan bulan November sebelum Dion berangkat', 'Theo', 'Shanti', '2026-12-01', '2026-12-04', 'Kantor', 'Laporan bulan harus rampung sebelum 5 Des', 'Kumpulkan nota belanja dan e-Statement; ikuti format UM Closingan', 'File UM Closingan Nov', 'Belum'],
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

    // 13. Contacts Directory
    const contacts = [
      ['Pak Eng Go', 'Direktur PT KPG — Eskalasi Tertinggi', 'Internal', '0812-4001-0004', 'Eskalasi pembelian besar, PLN 23 kVA, genset, kontrak, insiden serius'],
      ['Dion', 'Manajer Proyek & Formulator (Bogor 5 Des–5 Jan)', 'Internal', '0812-4001-0003', 'Konsultasi prioritas varian, diskon khusus, ubah formula'],
      ['Theo', 'Penanggung Jawab (PJ) Pabrik MARTEN', 'Internal', '0812-4001-0001', 'Satu pintu komunikasi pabrik Wonorejo'],
      ['Gabriel', 'Pelaksana Lapangan Senior', 'Internal', '0812-4001-0002', 'Operasi harian, jadwal mesin, QC, K3, laporan sore'],
      ['Shanti', 'Pengadaan & Keuangan', 'Internal', '0812-4001-0005', 'PR (FORM_PR), nota belanja, UM Closingan, koordinasi PLN'],
      ['Jidon', 'Penjualan & Pemasaran', 'Internal', '0812-4001-0006', 'Pelanggan P1/P2, sampel 25kg, distributor & agen konsinyasi'],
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

    db.exec('COMMIT');
    return { seeded: true };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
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
};
