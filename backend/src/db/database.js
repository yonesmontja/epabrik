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
  `);

  ensureColumn(db, 'machines', 'image_path', "TEXT DEFAULT ''");
}

module.exports = {
  createDatabase,
  getDb,
  setDb,
  initSchema,
  DEFAULT_DB_PATH,
};
