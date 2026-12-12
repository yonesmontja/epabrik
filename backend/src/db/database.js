const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEFAULT_DB_PATH = path.join(__dirname, '..', '..', 'data', 'marten.db');

let dbInstance = null;

function createDatabase(dbPath = process.env.MARTEN_DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  return db;
}

function getDb() {
  if (!dbInstance) {
    dbInstance = createDatabase();
  }
  return dbInstance;
}

function setDb(customDb) {
  dbInstance = customDb;
}

function ensureColumn(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL,
      authority_level TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      phone TEXT DEFAULT '',
      certified_operator INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      label TEXT NOT NULL,
      category TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS raw_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      lit_no INTEGER,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      cp_pct REAL DEFAULT 0,
      me_kcal REAL DEFAULT 0,
      cf_pct REAL DEFAULT 0,
      lys_pct REAL DEFAULT 0,
      met_pct REAL DEFAULT 0,
      ca_pct REAL DEFAULT 0,
      p_pct REAL DEFAULT 0,
      price_per_kg REAL DEFAULT 0,
      initial_stock_kg REAL DEFAULT 0,
      sack_weight_kg REAL DEFAULT 50,
      track_inventory INTEGER DEFAULT 1,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS stock_receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_date TEXT NOT NULL,
      material_code TEXT NOT NULL,
      sacks_50kg REAL DEFAULT 0,
      weight_kg REAL NOT NULL,
      price_per_kg REAL DEFAULT 0,
      supplier TEXT DEFAULT '',
      doc_number TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Gabriel',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS production_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT NOT NULL,
      prod_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      session TEXT NOT NULL DEFAULT 'Pagi',
      variant TEXT NOT NULL DEFAULT 'Grower',
      jagung_kg REAL DEFAULT 0,
      dedak_kg REAL DEFAULT 0,
      tepung_ikan_kg REAL DEFAULT 0,
      mineral10_kg REAL DEFAULT 0,
      pigmix_kg REAL DEFAULT 0,
      lignobond_kg REAL DEFAULT 0,
      total_input_kg REAL DEFAULT 0,
      output_sak25 REAL DEFAULT 0,
      output_sak50 REAL DEFAULT 0,
      weighed_kg REAL,
      effective_kg REAL DEFAULT 0,
      yield_pct REAL,
      inhouse_sak25 REAL DEFAULT 0,
      sold_sak25 REAL DEFAULT 0,
      sample_sak25 REAL DEFAULT 0,
      moisture_dough_pct REAL,
      moisture_dry_pct REAL,
      qc_status TEXT DEFAULT 'LOLOS',
      water_temp_c REAL,
      water_liters REAL,
      conditioning_min INTEGER,
      formula_max_diff REAL DEFAULT 0,
      formula_compliant INTEGER DEFAULT 1,
      flag TEXT DEFAULT '',
      valid_batch INTEGER DEFAULT 1,
      operator_name TEXT DEFAULT 'Gabriel',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      location TEXT DEFAULT 'Nabire',
      tier TEXT DEFAULT 'P1',
      pig_count INTEGER DEFAULT 0,
      monthly_need_sak25 REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sales_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_date TEXT NOT NULL,
      customer_id INTEGER,
      customer_name TEXT NOT NULL,
      tx_type TEXT NOT NULL DEFAULT 'Order',
      variant TEXT DEFAULT 'Grower',
      sak_25kg REAL DEFAULT 0,
      sak_50kg REAL DEFAULT 0,
      price_25kg REAL DEFAULT 270000,
      price_50kg REAL DEFAULT 530000,
      total_amount REAL DEFAULT 0,
      debit REAL DEFAULT 0,
      credit REAL DEFAULT 0,
      payment_status TEXT DEFAULT 'Lunas',
      pic_name TEXT DEFAULT 'Jidon',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS purchase_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pr_number TEXT UNIQUE NOT NULL,
      req_date TEXT NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      estimated_cost REAL NOT NULL DEFAULT 0,
      supplier TEXT DEFAULT '',
      approval_tier TEXT NOT NULL DEFAULT 'Theo',
      status TEXT NOT NULL DEFAULT 'Diajukan',
      requested_by TEXT NOT NULL,
      approved_by TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS machines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      machine_type TEXT NOT NULL,
      rated_kw REAL DEFAULT 0,
      phase_assignment TEXT DEFAULT '1-Fasa (7.7 kVA)',
      measured_amp_start REAL,
      measured_amp_idle REAL,
      measured_amp_load REAL,
      status TEXT DEFAULT 'Aktif',
      allowed_operators TEXT DEFAULT 'Gabriel, Pit',
      schedule_slot TEXT DEFAULT '',
      last_maintenance TEXT DEFAULT '',
      image_path TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS machine_catalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      station TEXT DEFAULT '',
      brand TEXT DEFAULT 'Agrowindo / Maksindo',
      power_spec TEXT DEFAULT '',
      voltage TEXT DEFAULT '220V',
      capacity_spec TEXT DEFAULT '',
      detail_spec TEXT DEFAULT '',
      dimensions TEXT DEFAULT '',
      weight_kg TEXT DEFAULT '',
      price_rp INTEGER DEFAULT 0,
      image_path TEXT DEFAULT '',
      in_use_factory INTEGER DEFAULT 0,
      vendor_name TEXT DEFAULT 'Toko Mesin Maksindo Cakung (Mas Edi - 0812-3314-4166)',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS pln_outages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      outage_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      affected_machines TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      reported_by TEXT DEFAULT 'Gabriel',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS safety_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_date TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'Ringan',
      area TEXT NOT NULL,
      machine_code TEXT DEFAULT '',
      description TEXT NOT NULL,
      action_taken TEXT DEFAULT '',
      escalated_to TEXT DEFAULT 'Theo, Dion, Pak Eng',
      status TEXT DEFAULT 'Terbuka',
      reported_by TEXT DEFAULT 'Gabriel',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks_4w1h (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_no INTEGER NOT NULL,
      phase TEXT NOT NULL,
      what_task TEXT NOT NULL,
      who_pj TEXT NOT NULL,
      who_executor TEXT NOT NULL,
      when_start TEXT NOT NULL,
      when_end TEXT NOT NULL,
      where_loc TEXT NOT NULL,
      why_reason TEXT NOT NULL,
      how_method TEXT NOT NULL,
      evidence TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Belum',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      category TEXT NOT NULL,
      phone TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS gdrive_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER DEFAULT 0,
      modified_time TEXT DEFAULT '',
      web_url TEXT NOT NULL,
      category TEXT DEFAULT 'Dokumen',
      synced_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
      source TEXT NOT NULL,
      transport TEXT NOT NULL,
      status TEXT NOT NULL,
      rows_processed INTEGER DEFAULT 0,
      summary TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS stes_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL,
      doc_key TEXT NOT NULL DEFAULT 'ALL',
      title TEXT NOT NULL,
      changes_summary TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT 'Tim Riset & Rekayasa PT KPG',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL DEFAULT 'system',
      full_name TEXT NOT NULL DEFAULT 'System',
      role TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      ip_address TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS machine_maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      machine_code TEXT NOT NULL,
      machine_name TEXT NOT NULL,
      task_name TEXT NOT NULL,
      interval_hours REAL NOT NULL DEFAULT 50,
      last_service_hours REAL NOT NULL DEFAULT 0,
      current_hours REAL NOT NULL DEFAULT 0,
      last_service_date TEXT DEFAULT '',
      next_due_date TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Normal',
      status TEXT NOT NULL DEFAULT 'Terjadwal',
      performed_by TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS dynamic_schemas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schema_key TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      pillar_stes TEXT DEFAULT 'Teknologi',
      fields_json TEXT NOT NULL DEFAULT '[]',
      source_reason TEXT DEFAULT '',
      created_by TEXT DEFAULT 'AI MARTEN',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS dynamic_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schema_key TEXT NOT NULL,
      record_date TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT DEFAULT '',
      data_json TEXT NOT NULL DEFAULT '{}',
      source_type TEXT DEFAULT 'wa_ai',
      source_ref TEXT DEFAULT '',
      media_json TEXT DEFAULT '[]',
      created_by TEXT DEFAULT 'Theo',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      media_type TEXT NOT NULL,
      mime_type TEXT DEFAULT 'application/octet-stream',
      size_bytes INTEGER DEFAULT 0,
      source_channel TEXT DEFAULT 'whatsapp',
      linked_date TEXT DEFAULT '',
      sender TEXT DEFAULT '',
      caption TEXT DEFAULT '',
      public_url TEXT NOT NULL,
      tags TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      employment_stage TEXT NOT NULL DEFAULT 'Aktif',
      career_target TEXT DEFAULT '',
      certified_operator INTEGER NOT NULL DEFAULT 0,
      skill_formulasi INTEGER NOT NULL DEFAULT 50,
      skill_sop_air_panas INTEGER NOT NULL DEFAULT 50,
      skill_mesin INTEGER NOT NULL DEFAULT 50,
      skill_k3_listrik INTEGER NOT NULL DEFAULT 50,
      skill_qc_yield INTEGER NOT NULL DEFAULT 50,
      skill_manajemen INTEGER NOT NULL DEFAULT 50,
      mentor_name TEXT DEFAULT 'Dion',
      empowerment_notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_training_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      training_date TEXT NOT NULL,
      trainee_name TEXT NOT NULL,
      topic TEXT NOT NULL,
      skill_domain TEXT NOT NULL DEFAULT 'SOP & Teknis',
      trainer_name TEXT NOT NULL DEFAULT 'Dion',
      duration_hours REAL NOT NULL DEFAULT 2,
      score INTEGER DEFAULT 80,
      outcome TEXT DEFAULT 'Lulus',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_attendance_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_date TEXT NOT NULL,
      member_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Hadir',
      shift TEXT DEFAULT 'Pagi',
      overtime_hours REAL DEFAULT 0,
      source TEXT DEFAULT 'manual',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_role_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_username TEXT NOT NULL,
      function_area TEXT NOT NULL,
      role_level TEXT NOT NULL DEFAULT 'R — Pelaksana (Responsible)',
      responsibility TEXT NOT NULL,
      primary_kpi TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_work_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_date TEXT NOT NULL,
      end_date TEXT DEFAULT '',
      title TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'Shift Produksi',
      assigned_staff TEXT DEFAULT '',
      shift TEXT DEFAULT 'Pagi',
      status TEXT NOT NULL DEFAULT 'Terjadwal',
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Theo',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_gantt_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Program TDU',
      owner_name TEXT NOT NULL DEFAULT 'Theo',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Rencana',
      milestone INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Theo',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_logbook (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_date TEXT NOT NULL,
      staff_name TEXT NOT NULL,
      shift TEXT NOT NULL DEFAULT 'Pagi',
      activity_type TEXT NOT NULL DEFAULT 'Operasional',
      summary TEXT NOT NULL,
      output_achieved TEXT DEFAULT '',
      issue_notes TEXT DEFAULT '',
      supervisor_signoff TEXT DEFAULT '',
      rating_1_5 INTEGER NOT NULL DEFAULT 4,
      created_by TEXT DEFAULT 'Theo',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hr_tdu_assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_date TEXT NOT NULL,
      staff_name TEXT NOT NULL,
      test_code TEXT NOT NULL,
      test_title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Praktik Mesin Pelet',
      evaluator_name TEXT NOT NULL DEFAULT 'Dion',
      score_teori INTEGER NOT NULL DEFAULT 0,
      score_praktik INTEGER NOT NULL DEFAULT 0,
      score_sikap INTEGER NOT NULL DEFAULT 0,
      total_score REAL NOT NULL DEFAULT 0,
      grade TEXT NOT NULL DEFAULT 'B — Kompeten',
      pass_status TEXT NOT NULL DEFAULT 'Lulus',
      target_metric TEXT DEFAULT '',
      actual_metric TEXT DEFAULT '',
      feedback_notes TEXT DEFAULT '',
      follow_up_plan TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS qms_sop_registry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sop_code TEXT UNIQUE NOT NULL,
      group_code TEXT NOT NULL,
      title TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT 'v1.4',
      status TEXT NOT NULL DEFAULT 'Terkendali',
      pic_role TEXT DEFAULT 'Theo',
      evidence_forms TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      source_folder TEXT DEFAULT '08_SDM_SOP',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS qms_ncr_capa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ncr_number TEXT UNIQUE NOT NULL,
      report_date TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'Produksi',
      batch_code TEXT DEFAULT '',
      machine_code TEXT DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'Sedang',
      description TEXT NOT NULL,
      root_cause TEXT DEFAULT '',
      disposition TEXT NOT NULL DEFAULT 'Rework',
      capa_action TEXT DEFAULT '',
      pic_name TEXT NOT NULL DEFAULT 'Theo',
      due_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Terbuka',
      created_by TEXT DEFAULT 'System',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS farm_poc_trials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trial_code TEXT UNIQUE NOT NULL,
      kandang_name TEXT NOT NULL,
      feed_type TEXT NOT NULL,
      phase TEXT NOT NULL DEFAULT 'Grower',
      pig_count INTEGER NOT NULL DEFAULT 1,
      start_date TEXT NOT NULL,
      observation_days INTEGER NOT NULL DEFAULT 10,
      initial_weight_kg REAL DEFAULT 0,
      current_weight_kg REAL DEFAULT 0,
      intake_g_per_day REAL DEFAULT 2000,
      adg_g_per_day REAL DEFAULT 0,
      fcr REAL DEFAULT 0,
      target_adg_g REAL DEFAULT 450,
      target_fcr REAL DEFAULT 2.5,
      status TEXT NOT NULL DEFAULT 'Berjalan',
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Dion',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS business_risks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      risk_no INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Operasional',
      likelihood INTEGER NOT NULL DEFAULT 3,
      impact INTEGER NOT NULL DEFAULT 4,
      score INTEGER NOT NULL DEFAULT 12,
      mitigation TEXT NOT NULL,
      pic_name TEXT DEFAULT 'Dion',
      status TEXT NOT NULL DEFAULT 'Aktif',
      source_ref TEXT DEFAULT 'Lampiran_Pakan_Babi_2027_v1',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS strategic_vendors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vendor_name TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      offer_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Aktif',
      next_step TEXT DEFAULT '',
      contact_info TEXT DEFAULT '',
      source_folder TEXT DEFAULT '04_Supply_Chain',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS competitor_benchmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brand TEXT NOT NULL,
      product_name TEXT UNIQUE NOT NULL,
      phase TEXT NOT NULL,
      pack_kg INTEGER NOT NULL DEFAULT 50,
      price_java_sack REAL DEFAULT 0,
      price_nabire_kg REAL DEFAULT 0,
      price_nabire_sack REAL DEFAULT 0,
      markup_pct REAL DEFAULT 0,
      cp_pct TEXT DEFAULT '',
      fat_pct TEXT DEFAULT '',
      cf_pct TEXT DEFAULT '',
      moisture_max_pct REAL DEFAULT 14,
      ca_pct TEXT DEFAULT '',
      p_pct TEXT DEFAULT '',
      source_label TEXT DEFAULT 'DB_Harga_Pakan_v2'
    );

    CREATE TABLE IF NOT EXISTS automation_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_key TEXT UNIQUE NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      gdrive_sources TEXT NOT NULL,
      dev_impact TEXT NOT NULL,
      interval_minutes INTEGER NOT NULL DEFAULT 60,
      enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Siap',
      last_run_at TEXT DEFAULT '',
      next_run_at TEXT DEFAULT '',
      last_duration_ms INTEGER DEFAULT 0,
      last_summary TEXT DEFAULT '',
      run_count INTEGER NOT NULL DEFAULT 0,
      config_json TEXT DEFAULT '{}',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS automation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_key TEXT NOT NULL,
      trigger_type TEXT NOT NULL DEFAULT 'scheduled',
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Sukses',
      items_scanned INTEGER NOT NULL DEFAULT 0,
      actions_taken INTEGER NOT NULL DEFAULT 0,
      alerts_created INTEGER NOT NULL DEFAULT 0,
      summary TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS automation_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_key TEXT NOT NULL,
      alert_fingerprint TEXT DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'Sedang',
      category TEXT NOT NULL DEFAULT 'Pengembangan',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      source_folder TEXT DEFAULT '',
      target_module TEXT DEFAULT 'kerangka',
      action_payload_json TEXT DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'Baru',
      resolved_by TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      resolved_at TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS tdu_soak_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_date TEXT NOT NULL,
      batch_code TEXT DEFAULT '',
      brand TEXT NOT NULL DEFAULT 'MARTEN',
      variant TEXT NOT NULL DEFAULT 'Grower',
      treatment TEXT DEFAULT '',
      pellets_tested INTEGER NOT NULL DEFAULT 10,
      water_temp_c REAL DEFAULT 28.0,
      water_vol_ml REAL DEFAULT 250.0,
      intact_5m INTEGER NOT NULL DEFAULT 0,
      intact_10m INTEGER NOT NULL DEFAULT 0,
      intact_15m INTEGER NOT NULL DEFAULT 0,
      intact_30m INTEGER NOT NULL DEFAULT 0,
      moisture_pct REAL,
      soak_stability_minutes INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      created_by TEXT DEFAULT 'Dion',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tdu_preference_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_date TEXT NOT NULL,
      pen_code TEXT NOT NULL,
      pig_count INTEGER NOT NULL DEFAULT 1,
      previous_feed TEXT DEFAULT '',
      variant TEXT NOT NULL DEFAULT 'Grower',
      trough_a_label TEXT NOT NULL DEFAULT 'MARTEN Kontrol',
      trough_b_label TEXT NOT NULL DEFAULT 'Kompetitor (CP Grower)',
      trough_c_label TEXT NOT NULL DEFAULT 'MARTEN Perbaikan',
      offered_kg_each REAL NOT NULL DEFAULT 2.0,
      leftover_a_kg REAL NOT NULL DEFAULT 0,
      leftover_b_kg REAL NOT NULL DEFAULT 0,
      leftover_c_kg REAL NOT NULL DEFAULT 0,
      consumed_a_kg REAL NOT NULL DEFAULT 0,
      consumed_b_kg REAL NOT NULL DEFAULT 0,
      consumed_c_kg REAL NOT NULL DEFAULT 0,
      pct_a REAL NOT NULL DEFAULT 0,
      pct_b REAL NOT NULL DEFAULT 0,
      pct_c REAL NOT NULL DEFAULT 0,
      winner_trough TEXT NOT NULL DEFAULT 'A',
      notes TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      created_by TEXT DEFAULT 'Dion',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tdu_intake_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_date TEXT NOT NULL,
      batch_code TEXT NOT NULL,
      treatment TEXT DEFAULT '',
      variant TEXT NOT NULL DEFAULT 'Grower',
      pen_or_crate TEXT NOT NULL,
      pig_count INTEGER NOT NULL DEFAULT 1,
      avg_weight_kg REAL NOT NULL DEFAULT 0,
      offered_kg REAL NOT NULL DEFAULT 0,
      leftover_kg REAL NOT NULL DEFAULT 0,
      net_intake_kg REAL NOT NULL DEFAULT 0,
      intake_per_pig_kg REAL NOT NULL DEFAULT 0,
      pct_body_weight REAL NOT NULL DEFAULT 0,
      day_number INTEGER NOT NULL DEFAULT 1,
      eating_behavior TEXT DEFAULT 'makan normal',
      pellet_condition TEXT DEFAULT 'pelet utuh',
      notes TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      created_by TEXT DEFAULT 'Dion',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS lab_test_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_date TEXT NOT NULL,
      batch_code TEXT DEFAULT '',
      lab_name TEXT NOT NULL DEFAULT 'Lab Eksternal',
      sample_code TEXT DEFAULT '',
      variant TEXT NOT NULL DEFAULT 'Grower',
      cp_pct REAL,
      fat_pct REAL,
      cf_pct REAL,
      ash_pct REAL,
      moisture_pct REAL,
      aflatoxin_ppb REAL,
      mixer_cv_pct REAL,
      pdi_pct REAL,
      sni_compliant INTEGER NOT NULL DEFAULT 1,
      certificate_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Dion',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS finished_goods_lots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT UNIQUE NOT NULL,
      production_log_id INTEGER,
      variant TEXT NOT NULL DEFAULT 'Grower',
      prod_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      initial_sak25 REAL NOT NULL DEFAULT 0,
      remaining_sak25 REAL NOT NULL DEFAULT 0,
      inhouse_sak25 REAL NOT NULL DEFAULT 0,
      sold_sak25 REAL NOT NULL DEFAULT 0,
      sample_sak25 REAL NOT NULL DEFAULT 0,
      qc_release_status TEXT NOT NULL DEFAULT 'RELEASED',
      warehouse_zone TEXT DEFAULT 'Gudang Jadi Wonorejo',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS regulatory_compliance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reg_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      authority TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Persiapan',
      registration_no TEXT DEFAULT '',
      issued_date TEXT DEFAULT '',
      expiry_date TEXT DEFAULT '',
      pic_name TEXT DEFAULT 'Dion',
      gdrive_file_url TEXT DEFAULT 'https://drive.google.com/drive/folders/1bWuh6ulOfLHYypM5q4OspdOtZpPTXn-0',
      notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS preprocess_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_date TEXT NOT NULL,
      process_type TEXT NOT NULL DEFAULT 'Pengeringan Jagung',
      batch_code TEXT DEFAULT '',
      material_code TEXT NOT NULL DEFAULT 'JAGUNG',
      wet_weight_kg REAL DEFAULT 0,
      dry_weight_kg REAL DEFAULT 0,
      moisture_start_pct REAL,
      moisture_end_pct REAL,
      ph_value REAL,
      temp_c REAL,
      duration_hours REAL DEFAULT 0,
      alarm_flag INTEGER NOT NULL DEFAULT 0,
      operator_name TEXT DEFAULT 'Gabriel',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS equipment_calibrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipment_code TEXT UNIQUE NOT NULL,
      equipment_name TEXT NOT NULL,
      equipment_type TEXT NOT NULL DEFAULT 'Timbangan',
      last_calibrated_date TEXT DEFAULT '',
      next_due_date TEXT DEFAULT '',
      tolerance_spec TEXT DEFAULT '±0.1%',
      measured_error TEXT DEFAULT '0.0%',
      status TEXT NOT NULL DEFAULT 'Terjadwal',
      calibrated_by TEXT DEFAULT 'Gabriel',
      certificate_ref TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS critical_spareparts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      part_code TEXT UNIQUE NOT NULL,
      part_name TEXT NOT NULL,
      machine_code TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Aus Cepat',
      current_qty INTEGER NOT NULL DEFAULT 0,
      min_stock_qty INTEGER NOT NULL DEFAULT 2,
      unit TEXT NOT NULL DEFAULT 'pcs',
      unit_price_rp REAL DEFAULT 0,
      supplier TEXT DEFAULT 'Maksindo Cakung',
      last_restock_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS shift_safety_checklists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_date TEXT NOT NULL,
      shift TEXT NOT NULL DEFAULT 'Shift 1',
      machine_code TEXT NOT NULL,
      loto_verified INTEGER NOT NULL DEFAULT 1,
      magnet_cleaned INTEGER NOT NULL DEFAULT 1,
      screen_intact INTEGER NOT NULL DEFAULT 1,
      apd_complete INTEGER NOT NULL DEFAULT 1,
      single_pellet_rule_ok INTEGER NOT NULL DEFAULT 1,
      emergency_stop_tested INTEGER NOT NULL DEFAULT 1,
      overall_status TEXT NOT NULL DEFAULT 'AMAN',
      checked_by TEXT NOT NULL,
      supervisor_signoff TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vehicle_biosecurity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_date TEXT NOT NULL,
      visit_time TEXT DEFAULT '',
      vehicle_plate TEXT NOT NULL,
      driver_name TEXT DEFAULT '',
      origin_location TEXT DEFAULT '',
      purpose TEXT NOT NULL DEFAULT 'Pengiriman Bahan Baku',
      disinfectant_sprayed INTEGER NOT NULL DEFAULT 1,
      footbath_used INTEGER NOT NULL DEFAULT 1,
      asf_risk_level TEXT NOT NULL DEFAULT 'Rendah',
      cleared_to_enter INTEGER NOT NULL DEFAULT 1,
      checked_by TEXT DEFAULT 'Gabriel',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_tdu_intake_batch ON tdu_intake_logs(batch_code);
    CREATE INDEX IF NOT EXISTS idx_fg_lots_expiry ON finished_goods_lots(qc_release_status, expiry_date);
    CREATE INDEX IF NOT EXISTS idx_lab_batch ON lab_test_results(batch_code);
    CREATE INDEX IF NOT EXISTS idx_preprocess_batch ON preprocess_logs(batch_code);
  `);

  ensureColumn(db, 'machines', 'image_path', "TEXT DEFAULT ''");
  ensureColumn(db, 'hr_profiles', 'department', "TEXT DEFAULT 'Produksi'");
  ensureColumn(db, 'hr_profiles', 'phone', "TEXT DEFAULT ''");
  ensureColumn(db, 'hr_profiles', 'join_date', "TEXT DEFAULT ''");
  ensureColumn(db, 'hr_profiles', 'functions_json', "TEXT DEFAULT '[]'");
  ensureColumn(db, 'hr_profiles', 'role_responsibilities', "TEXT DEFAULT ''");
  ensureColumn(db, 'hr_profiles', 'active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'hr_profiles', 'autonomy_stage', "TEXT DEFAULT 'Dampingi'");
  ensureColumn(db, 'hr_profiles', 'bmk_bahasa', 'INTEGER NOT NULL DEFAULT 72');
  ensureColumn(db, 'hr_profiles', 'bmk_matematika', 'INTEGER NOT NULL DEFAULT 70');
  ensureColumn(db, 'hr_profiles', 'bmk_komputer', 'INTEGER NOT NULL DEFAULT 68');
  ensureColumn(db, 'hr_profiles', 'obs_log_same_day', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'hr_profiles', 'obs_decision_authority', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'hr_profiles', 'obs_proactive_report', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'hr_profiles', 'obs_peer_coaching', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'hr_profiles', 'skill_assessment_enabled', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'hr_profiles', 'skill_relevance_json', "TEXT DEFAULT '{}'");

  ensureColumn(db, 'gdrive_files', 'subfolder_code', "TEXT DEFAULT '03_Pabrik_Pakan'");
  ensureColumn(db, 'gdrive_files', 'relative_path', "TEXT DEFAULT ''");
  ensureColumn(db, 'gdrive_files', 'domain_bisnis', "TEXT DEFAULT 'Operasional Pabrik'");

  // WO-06: Gate D1 Incoming Material Inspection on stock_receipts
  ensureColumn(db, 'stock_receipts', 'lot_code', "TEXT DEFAULT ''");
  ensureColumn(db, 'stock_receipts', 'visual_ok', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'stock_receipts', 'odor_ok', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'stock_receipts', 'moisture_pct', 'REAL');
  ensureColumn(db, 'stock_receipts', 'coa_number', "TEXT DEFAULT ''");
  ensureColumn(db, 'stock_receipts', 'aflatoxin_rapid_test', "TEXT DEFAULT 'Negatif'");
  ensureColumn(db, 'stock_receipts', 'photo_asset_id', 'INTEGER');
  ensureColumn(db, 'stock_receipts', 'qc_gate_status', "TEXT NOT NULL DEFAULT 'LULUS'");
  ensureColumn(db, 'stock_receipts', 'inspected_by', "TEXT DEFAULT ''");
  ensureColumn(db, 'stock_receipts', 'ncr_id', 'INTEGER');
  ensureColumn(db, 'stock_receipts', 'client_op_id', "TEXT DEFAULT ''");

  // WO-08 & Weighed Guard: Fines/PDI, QC Hold/Rework, Retained Sample, Variance on production_logs
  ensureColumn(db, 'production_logs', 'fines_pct', 'REAL');
  ensureColumn(db, 'production_logs', 'pdi_pct', 'REAL');
  ensureColumn(db, 'production_logs', 'parent_batch_id', 'INTEGER');
  ensureColumn(db, 'production_logs', 'qc_release_status', "TEXT NOT NULL DEFAULT 'RELEASED'");
  ensureColumn(db, 'production_logs', 'retained_sample_location', "TEXT DEFAULT ''");
  ensureColumn(db, 'production_logs', 'retained_until_date', "TEXT DEFAULT ''");
  ensureColumn(db, 'production_logs', 'raw_lot_codes_json', "TEXT DEFAULT '[]'");
  ensureColumn(db, 'production_logs', 'weight_variance_pct', 'REAL DEFAULT 0');
  ensureColumn(db, 'production_logs', 'client_op_id', "TEXT DEFAULT ''");

  // WO-12: Mandatory Lot Code tracking on sales_transactions
  ensureColumn(db, 'sales_transactions', 'batch_code', "TEXT DEFAULT ''");
  ensureColumn(db, 'sales_transactions', 'lot_expiry_date', "TEXT DEFAULT ''");

  db.exec(`
    CREATE TABLE IF NOT EXISTS research_feedback_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_platform TEXT NOT NULL DEFAULT 'Claude.ai',
      target_chapter TEXT NOT NULL DEFAULT 'Bab II — Kerangka Teori (PBPM/PALM/STES)',
      title TEXT NOT NULL,
      content_md TEXT NOT NULL,
      tags TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Terserap ke Living Doc',
      submitted_by TEXT DEFAULT 'Peneliti Utama',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_prod_client_op ON production_logs(client_op_id);
    CREATE INDEX IF NOT EXISTS idx_receipt_client_op ON stock_receipts(client_op_id);
    CREATE INDEX IF NOT EXISTS idx_sales_batch ON sales_transactions(batch_code);
    CREATE INDEX IF NOT EXISTS idx_research_feedback_chapter ON research_feedback_logs(target_chapter);
  `);
}

module.exports = {
  createDatabase,
  getDb,
  setDb,
  initSchema,
  DEFAULT_DB_PATH,
};
