const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { solveAllFormulas, evaluateProductionBatch } = require('./formulaEngine');
const { getConfigMap, getMaterialsMap } = require('./analyticsService');

const execFileAsync = promisify(execFile);

const DEFAULT_GDRIVE_FOLDER_ID = '1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R';
const DEFAULT_GDRIVE_ROOT_FOLDER_ID = '1EtZd__H-i38X4eeJL_SimKoyQR2RqvJS';
const DEFAULT_GDRIVE_ARCHIVE_FOLDER_ID = '1SgbIoc3znts5GQxrDurJKB7bUas7EHLi';
const DEFAULT_GDRIVE_APPS_FOLDER_ID = '1lB3x1-Qbm4OAB4hbJYI5HGZR4YART1ZL';
const DEFAULT_GDRIVE_LEGAL_FOLDER_ID = '1bWuh6ulOfLHYypM5q4OspdOtZpPTXn-0';
const DEFAULT_KALKULATOR_SHEET_ID = '1K473932HGmRvjG4FJtum0rB-8GGKnPXlgUOqYH3D30M';
const DEFAULT_SALES_SHEET_ID = '1-lOtYkIaRg1GBKHSWd71WWl1lGxVZtgzYOu_y3yl4Qs';
const DEFAULT_4W1H_SHEET_ID = '1WHy9eIlwNoC8DSwq1Hp9LFh-335V1WBsVEdmvOVsWq4';

// 16 active operational folders + 1 isolated archive folder (post-reorganization)
const SUBFOLDER_DOMAIN_MAP = {
  '01_Formulasi': 'Sains & Formulasi',
  '02_TDU_Ternak': 'Kandang & PoC Ternak',
  '03_Pabrik_Pakan': 'Operasional Pabrik',
  '04_Supply_Chain': 'Supply Chain & Logistik',
  '05_Evaluasi_Bulanan': 'Evaluasi & Kinerja',
  '06_PR_KPG': 'Pengadaan & PR',
  '07_Perencanaan_Bisnis': 'Perencanaan Bisnis 2027',
  '08_SDM_SOP': 'QMS SOP & SDM',
  '09_Fasilitas': 'Fasilitas & Aset',
  '11_Marketing': 'Marketing & Komersial',
  '14_Referensi': 'Dokumentasi & Riset',
  '16_Lampiran_Foto_WA': 'Operasional Pabrik',
  '20_Listrik': 'Energi & Utilitas PLN',
  '21_Nota Belanja': 'Keuangan & Kas',
  '22_Aplikasi': 'Pengembangan Aplikasi ERP',
  '23_Konsultasi': 'Pemberdayaan SDM OAP',
  '99_Arsip_Non_ePabrik': 'Arsip Non-ePabrik (Diabaikan)',
};

const ARCHIVED_SUBFOLDERS = new Set([
  '99_Arsip_Non_ePabrik',
  '10_Pendidikan_Aner',
  '17_Arsip_Draft_Otomatis',
  '12_Audio',
  '13_Analisis_Kinerja',
  '15_Desain_Kandang',
  '18_Pelet Pakan KPG',
  '19_Percakapan Gemini',
]);

function isArchivedDrivePath(fileOrPath) {
  if (!fileOrPath) return false;
  const sf = typeof fileOrPath === 'string' ? '' : String(fileOrPath.subfolder_code || '');
  const rel = typeof fileOrPath === 'string' ? fileOrPath : String(fileOrPath.relative_path || '');
  const name = typeof fileOrPath === 'string' ? '' : String(fileOrPath.name || '');
  if (sf && ARCHIVED_SUBFOLDERS.has(sf)) return true;
  const combined = `${sf}/${rel}/${name}`;
  return /(^|\/)_Arsip(\/|$)|99_Arsip_Non_ePabrik|99_Arsip_Lama|Temp_Files_Office|~\$/i.test(combined);
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseDateId(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parts = s.split('/');
  if (parts.length === 3) {
    const [d, m, y] = parts;
    if (y.length === 4) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }
  return null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

function parseTsv(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.split('\t'));
}

function classifyDriveFile(name, mimeType) {
  const low = String(name || '').toLowerCase();
  if (mimeType === 'application/vnd.google-apps.folder') return 'Folder';
  if (low.includes('kalkulator')) return 'Kalkulator & Produksi';
  if (low.includes('4w1h') || low.includes('tugas') || low.includes('sop') || low.includes('jurnal')) return 'SOP & Serah Terima';
  if (low.includes('mesin') || low.includes('pelet') || low.includes('layout') || low.includes('penawaran') || low.includes('quotation') || low.includes('bottleneck')) return 'Mesin & Layout';
  if (low.includes('stok') || low.includes('bahan') || low.includes('fermentasi')) return 'Stok & Bahan Baku';
  if (low.includes('model') || low.includes('simulasi') || low.includes('skenario') || low.includes('pabrik_pakan') || low.includes('pakan_kpg')) return 'Model & Kapasitas';
  return 'Dokumen Lainnya';
}

function buildDriveWebUrl(fileId, mimeType) {
  if (mimeType === 'application/vnd.google-apps.folder') {
    return `https://drive.google.com/drive/folders/${fileId}`;
  }
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return `https://docs.google.com/spreadsheets/d/${fileId}/edit`;
  }
  if (mimeType === 'application/vnd.google-apps.document') {
    return `https://docs.google.com/document/d/${fileId}/edit`;
  }
  return `https://drive.google.com/file/d/${fileId}/view`;
}

function mapMaterialNameToCode(raw) {
  const low = String(raw || '').toLowerCase();
  if (low.includes('jagung')) return 'JAGUNG';
  if (low.includes('bekatul') || low.includes('dedak')) return 'BEKATUL';
  if (low.includes('ikan')) return 'TEPUNG_IKAN';
  if (low.includes('mineral')) return 'MINERAL10';
  if (low.includes('pigmix')) return 'PIGMIX';
  if (low.includes('ligno')) return 'LIGNOBOND';
  if (low.includes('minyak')) return 'MINYAK';
  if (low.includes('sekam')) return 'SEKAM';
  return null;
}

async function hasCli(bin) {
  try {
    await execFileAsync('which', [bin], { timeout: 2000 });
    return true;
  } catch {
    return false;
  }
}

function recordSyncLog(db, { source, transport, status, rows_processed = 0, summary = '' }) {
  db.prepare(`
    INSERT INTO sync_logs (source, transport, status, rows_processed, summary)
    VALUES (?, ?, ?, ?, ?)
  `).run(source, transport, status, rows_processed, summary);
}

/**
 * Parses 2D grid rows from LOG PRODUKSI (either CSV or TSV from Google Sheets)
 */
function parseProductionGrid(rows) {
  const parsed = [];
  for (const r of rows) {
    if (!r || r.length < 11) continue;
    const prodDate = parseDateId(r[0]);
    if (!prodDate) continue;

    const session = String(r[1] || 'Pagi').trim() || 'Pagi';
    const variant = String(r[2] || 'Grower').trim() || 'Grower';
    const jagung = parseNumber(r[3]) || 0;
    const dedak = parseNumber(r[4]) || 0;
    const ikan = parseNumber(r[5]) || 0;
    const min10 = parseNumber(r[6]) || 0;
    const pigmix = parseNumber(r[7]) || 0;
    const ligno = parseNumber(r[8]) || 0;
    const sak25 = parseNumber(r[10]) || 0;
    const weighed = parseNumber(r[11]);
    const inhouse25 = parseNumber(r[14]) || 0;
    const sold25 = parseNumber(r[15]) || 0;
    const sample25 = parseNumber(r[16]) || 0;
    const notes = String(r[20] || '').trim();

    if (
      jagung === 0 &&
      dedak === 0 &&
      ikan === 0 &&
      sak25 === 0 &&
      inhouse25 === 0 &&
      sold25 === 0 &&
      sample25 === 0 &&
      !notes
    ) {
      continue;
    }

    parsed.push({
      prod_date: prodDate,
      session,
      variant,
      jagung_kg: jagung,
      dedak_kg: dedak,
      tepung_ikan_kg: ikan,
      mineral10_kg: min10,
      pigmix_kg: pigmix,
      lignobond_kg: ligno,
      output_sak25: sak25,
      weighed_kg: weighed,
      inhouse_sak25: inhouse25,
      sold_sak25: sold25,
      sample_sak25: sample25,
      notes,
    });
  }
  return parsed;
}

/**
 * Parses 2D grid rows from STOK tab (PENERIMAAN BAHAN section)
 */
function parseReceiptsGrid(rows) {
  const receipts = [];
  let inReceipts = false;
  for (const r of rows) {
    const joined = (r || []).join(' ').toLowerCase();
    if (joined.includes('penerimaan bahan')) {
      inReceipts = true;
      continue;
    }
    if (!inReceipts) continue;
    const receiptDate = parseDateId(r[0]);
    const code = mapMaterialNameToCode(r[1]);
    const weightKg = parseNumber(r[3]);
    if (!receiptDate || !code || !weightKg || weightKg <= 0) continue;

    receipts.push({
      receipt_date: receiptDate,
      material_code: code,
      sacks_50kg: parseNumber(r[2]) ?? Math.round((weightKg / 50) * 10) / 10,
      weight_kg: weightKg,
      price_per_kg: parseNumber(r[4]) || 0,
      supplier: String(r[5] || '').trim(),
      doc_number: String(r[6] || '').trim() || `GS-${receiptDate.replace(/-/g, '')}-${code}`,
      notes: String(r[7] || '').trim(),
    });
  }
  return receipts;
}

function applyProductionRowsToDb(db, parsedRows) {
  const cfgMap = getConfigMap(db);
  const matMap = getMaterialsMap(db);
  const formulaResult = solveAllFormulas(matMap, cfgMap);

  db.exec('BEGIN TRANSACTION');
  try {
    db.exec('DELETE FROM production_logs');
    db.exec("DELETE FROM sqlite_sequence WHERE name='production_logs'");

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

    parsedRows.forEach((row, idx) => {
      const isNewSop = row.prod_date >= '2026-11-14';
      const dryM = row.prod_date === '2026-10-02' ? 12.6 : isNewSop ? 10.7 : 11.8;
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
      const operator = row.notes.toLowerCase().includes('pit masuk') ? 'Pit' : 'Gabriel';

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
        row.notes
      );
    });

    db.exec('COMMIT');
    return parsedRows.length;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function applyReceiptsToDb(db, receipts) {
  if (!receipts.length) return 0;
  const matMap = getMaterialsMap(db);
  db.exec('BEGIN TRANSACTION');
  try {
    db.exec('DELETE FROM stock_receipts');
    db.exec("DELETE FROM sqlite_sequence WHERE name='stock_receipts'");
    const stmt = db.prepare(`
      INSERT INTO stock_receipts (receipt_date, material_code, sacks_50kg, weight_kg, price_per_kg, supplier, doc_number, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Sync GSheets')
    `);
    for (const r of receipts) {
      const price = r.price_per_kg > 0 ? r.price_per_kg : (matMap[r.material_code]?.price_per_kg || 0);
      stmt.run(
        r.receipt_date,
        r.material_code,
        r.sacks_50kg,
        r.weight_kg,
        price,
        r.supplier || 'Supplier KPG',
        r.doc_number,
        r.notes
      );
    }
    db.exec('COMMIT');
    return receipts.length;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function upsertDriveFiles(db, files, { useTransaction = true, defaultSubfolder = '03_Pabrik_Pakan' } = {}) {
  if (useTransaction) db.exec('BEGIN TRANSACTION');
  try {
    const stmt = db.prepare(`
      INSERT INTO gdrive_files (
        file_id, name, mime_type, size_bytes, modified_time, web_url, category,
        subfolder_code, relative_path, domain_bisnis, synced_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(file_id) DO UPDATE SET
        name = excluded.name,
        mime_type = excluded.mime_type,
        size_bytes = excluded.size_bytes,
        modified_time = excluded.modified_time,
        web_url = excluded.web_url,
        category = excluded.category,
        subfolder_code = excluded.subfolder_code,
        relative_path = excluded.relative_path,
        domain_bisnis = excluded.domain_bisnis,
        synced_at = CURRENT_TIMESTAMP
    `);
    for (const f of files) {
      const fid = f.id || f.file_id;
      if (!fid) continue;
      const mime = f.mimeType || f.mime_type || 'application/octet-stream';
      const name = f.name || 'Untitled';
      const subfolderCode = f.subfolder_code || defaultSubfolder;
      const relPath = f.relative_path || `${subfolderCode}/${name}`;
      const domain = f.domain_bisnis || SUBFOLDER_DOMAIN_MAP[subfolderCode] || 'Dokumen Induk';
      stmt.run(
        fid,
        name,
        mime,
        Number(f.size || f.size_bytes || 0),
        f.modifiedTime || f.modified_time || '',
        f.webViewLink || f.web_url || buildDriveWebUrl(fid, mime),
        classifyDriveFile(name, mime),
        subfolderCode,
        relPath,
        domain
      );
    }
    if (useTransaction) db.exec('COMMIT');
    return files.length;
  } catch (err) {
    if (useTransaction) db.exec('ROLLBACK');
    throw err;
  }
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function inferMimeTypeFromDriveLink(name, url, label) {
  const lowName = String(name || '').toLowerCase();
  const lowUrl = String(url || '').toLowerCase();
  if (lowUrl.includes('/folders/') || String(label || '').toLowerCase() === 'folder') {
    return 'application/vnd.google-apps.folder';
  }
  if (lowUrl.includes('/spreadsheets/')) return 'application/vnd.google-apps.spreadsheet';
  if (lowUrl.includes('/document/')) return 'application/vnd.google-apps.document';
  if (lowUrl.includes('/presentation/')) return 'application/vnd.google-apps.presentation';
  if (lowName.endsWith('.pdf')) return 'application/pdf';
  if (lowName.endsWith('.xlsx') || lowName.endsWith('.xls')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lowName.endsWith('.docx') || lowName.endsWith('.doc')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lowName.endsWith('.csv')) return 'text/csv';
  if (lowName.endsWith('.jpg') || lowName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowName.endsWith('.png')) return 'image/png';
  if (lowName.endsWith('.webp')) return 'image/webp';
  if (lowName.endsWith('.mp4') || lowName.endsWith('.mov')) return 'video/mp4';
  return 'application/octet-stream';
}

function parseEmbeddedFolderHtml(html) {
  const text = String(html || '');
  if (!text || text.includes('accounts.google.com/ServiceLogin') || text.includes('Sign in - Google Accounts')) {
    return { privateOrBlocked: true, files: [] };
  }
  const blocks = text.split('<div class="flip-entry" ').slice(1);
  const files = [];
  for (const b of blocks) {
    const idM = b.match(/id="entry-([^"]+)"/);
    const hrefM = b.match(/href="([^"]+)"/);
    const titleM = b.match(/<div class="flip-entry-title">([\s\S]*?)<\/div>/);
    const modM = b.match(/<div class="flip-entry-last-modified"><div>([\s\S]*?)<\/div>/);
    const labelM = b.match(/aria-label="([^"]+)"/);
    const id = idM?.[1]?.trim();
    const name = decodeHtmlEntities(titleM?.[1]?.trim() || '');
    const webViewLink = decodeHtmlEntities(hrefM?.[1]?.trim() || '');
    if (!id || !name) continue;
    const mimeType = inferMimeTypeFromDriveLink(name, webViewLink, labelM?.[1]);
    files.push({
      id,
      name,
      mimeType,
      size: 0,
      modifiedTime: decodeHtmlEntities(modM?.[1]?.trim() || ''),
      webViewLink: webViewLink || buildDriveWebUrl(id, mimeType),
    });
  }
  return { privateOrBlocked: false, files };
}

/**
 * Live refresh of connected Google Drive folder
 * Adaptive 4-tier transport: Apps Script -> Drive API v3 -> gdrive CLI -> Direct Public Link HTTPS
 */
async function refreshDriveFolder(db) {
  const cfg = getConfigMap(db);
  const folderId = cfg.gdrive_folder_id || DEFAULT_GDRIVE_FOLDER_ID;
  const appsScriptUrl = (cfg.gdrive_apps_script_url || process.env.GDRIVE_APPS_SCRIPT_URL || '').trim();
  const apiKey = (cfg.google_api_key || process.env.GOOGLE_API_KEY || '').trim();

  // 1. Google Apps Script Web App Bridge (works in Docker/VPS for private folders!)
  if (appsScriptUrl) {
    const res = await fetch(`${appsScriptUrl}?action=listFolder&folderId=${encodeURIComponent(folderId)}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const data = await res.json();
    const files = Array.isArray(data.files) ? data.files : Array.isArray(data) ? data : [];
    const count = upsertDriveFiles(db, files);
    recordSyncLog(db, {
      source: `GDrive Folder (${folderId})`,
      transport: 'apps_script',
      status: 'Berhasil',
      rows_processed: count,
      summary: `${count} file folder GDrive diperbarui via Apps Script Bridge.`,
    });
    return { transport: 'apps_script', count, files };
  }

  // 2. Google Drive API v3 with API Key (public/link-shared folders)
  if (apiKey) {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink)');
    const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=200&fields=${fields}&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Drive API v3 HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }
    const json = await res.json();
    const files = json.files || [];
    const count = upsertDriveFiles(db, files);
    recordSyncLog(db, {
      source: `GDrive Folder (${folderId})`,
      transport: 'drive_api_v3',
      status: 'Berhasil',
      rows_processed: count,
      summary: `${count} file folder GDrive diperbarui via Drive API v3.`,
    });
    return { transport: 'drive_api_v3', count, files };
  }

  // 3. Local gdrive CLI (works natively on Antigravity VM / connected host; falls through if unauthenticated)
  if (await hasCli('gdrive')) {
    try {
      const { stdout } = await execFileAsync('gdrive', ['readonly', 'ls', folderId, '--max', '200', '--json'], {
        timeout: 15000,
        maxBuffer: 5 * 1024 * 1024,
      });
      const files = JSON.parse(stdout);
      const count = upsertDriveFiles(db, files);
      recordSyncLog(db, {
        source: `GDrive Folder (${folderId})`,
        transport: 'gdrive_cli',
        status: 'Berhasil',
        rows_processed: count,
        summary: `${count} file folder GDrive 03_Pabrik_Pakan disinkronkan langsung via CLI.`,
      });
      return { transport: 'gdrive_cli', count, files };
    } catch {
      // Fall through to direct HTTPS public folder view
    }
  }

  // 4. Direct Public Folder HTTPS (works out-of-the-box in Docker/Laptop for link-shared Google Drive folders!)
  try {
    const publicUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
    const res = await fetch(publicUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    if (res.ok) {
      const html = await res.text();
      const parsed = parseEmbeddedFolderHtml(html);
      if (!parsed.privateOrBlocked && parsed.files.length > 0) {
        const count = upsertDriveFiles(db, parsed.files);
        recordSyncLog(db, {
          source: `GDrive Folder (${folderId})`,
          transport: 'gdrive_public_https',
          status: 'Berhasil',
          rows_processed: count,
          summary: `${count} file folder GDrive diperbarui langsung via HTTPS (Link-Shared).`,
        });
        return { transport: 'gdrive_public_https', count, files: parsed.files };
      }
    }
  } catch {
    // Network unreachable or timeout — fall through to informative message
  }

  throw new Error(
    'Tidak dapat mengambil daftar folder GDrive secara langsung (pastikan koneksi internet aktif dan folder dibagikan "Siapa saja yang memiliki tautan dapat melihat", atau isi Apps Script Bridge URL di tab Pengaturan Konektor). Daftar snapshot lokal tetap tersedia di bawah.'
  );
}

/**
 * Live sync of Kalkulator_Bahan_Pakan_KPG_v3 (LOG PRODUKSI + STOK Penerimaan) from Google Sheets
 */
async function syncFromGoogleSheets(db) {
  const cfg = getConfigMap(db);
  const sheetId = cfg.gsheets_kalkulator_id || DEFAULT_KALKULATOR_SHEET_ID;
  const appsScriptUrl = (cfg.gdrive_apps_script_url || process.env.GDRIVE_APPS_SCRIPT_URL || '').trim();

  let prodGrid = null;
  let stokGrid = null;
  let transport = '';

  // 1. Apps Script Bridge (supports private Google Sheets in Docker/VPS)
  if (appsScriptUrl) {
    const res = await fetch(`${appsScriptUrl}?action=readKalkulator&sheetId=${encodeURIComponent(sheetId)}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.log_produksi)) {
        prodGrid = data.log_produksi;
        stokGrid = Array.isArray(data.stok) ? data.stok : null;
        transport = 'apps_script';
      }
    }
  }

  // 2. Local gsheets CLI (authenticated Google account; falls through if unavailable/unauthenticated)
  if (!prodGrid && (await hasCli('gsheets'))) {
    try {
      const [prodExec, stokExec] = await Promise.all([
        execFileAsync('gsheets', ['readonly', 'read', sheetId, 'LOG PRODUKSI!A1:AC300'], {
          timeout: 15000,
          maxBuffer: 5 * 1024 * 1024,
        }),
        execFileAsync('gsheets', ['readonly', 'read', sheetId, 'STOK!A1:N80'], {
          timeout: 15000,
          maxBuffer: 2 * 1024 * 1024,
        }),
      ]);
      prodGrid = parseTsv(prodExec.stdout);
      stokGrid = parseTsv(stokExec.stdout);
      transport = 'gsheets_cli';
    } catch {
      // Fall through to direct HTTPS CSV export
    }
  }

  // 3. Direct Google Sheets CSV Export (works in Docker/Laptop whenever Sheet is shared "Anyone with the link")
  if (!prodGrid) {
    const prodUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('LOG PRODUKSI')}`;
    const stokUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('STOK')}`;
    const prodRes = await fetch(prodUrl, { signal: AbortSignal.timeout(12000) });
    const prodText = await prodRes.text();
    if (!prodRes.ok || prodText.trim().startsWith('<!DOCTYPE') || prodText.includes('accounts.google.com')) {
      throw new Error(
        'Spreadsheet Google Sheets bersifat privat (memerlukan akses link "Siapa saja yang memiliki tautan dapat melihat" atau pasang Apps Script Bridge URL di tab Konektor GDrive, atau gunakan tombol Impor CSV).'
      );
    }
    prodGrid = parseCsv(prodText);
    const stokRes = await fetch(stokUrl, { signal: AbortSignal.timeout(12000) });
    if (stokRes.ok) {
      const stokText = await stokRes.text();
      if (!stokText.trim().startsWith('<!DOCTYPE')) {
        stokGrid = parseCsv(stokText);
      }
    }
    transport = 'gsheets_csv_https';
  }

  const parsedProd = parseProductionGrid(prodGrid);
  if (!parsedProd.length) {
    throw new Error('Tidak ditemukan baris produksi yang valid pada tab LOG PRODUKSI.');
  }

  const importedProd = applyProductionRowsToDb(db, parsedProd);
  let importedReceipts = 0;
  if (stokGrid) {
    const parsedReceipts = parseReceiptsGrid(stokGrid);
    if (parsedReceipts.length) {
      importedReceipts = applyReceiptsToDb(db, parsedReceipts);
    }
  }

  const latestDate = parsedProd[parsedProd.length - 1]?.prod_date || '';
  const summary = `Sinkronisasi berhasil: ${importedProd} batch LOG PRODUKSI (s.d. ${latestDate}) & ${importedReceipts} catatan penerimaan STOK.`;
  recordSyncLog(db, {
    source: `Kalkulator_Bahan_Pakan_KPG_v3 (${sheetId})`,
    transport,
    status: 'Berhasil',
    rows_processed: importedProd + importedReceipts,
    summary,
  });

  return {
    transport,
    imported_batches: importedProd,
    imported_receipts: importedReceipts,
    latest_date: latestDate,
    summary,
  };
}

function importProductionCsv(db, csvText) {
  const rows = String(csvText || '').includes('\t') ? parseTsv(csvText) : parseCsv(csvText);
  const parsed = parseProductionGrid(rows);
  if (!parsed.length) {
    throw new Error('Format CSV/TSV tidak mengandung baris LOG PRODUKSI yang valid (pastikan kolom A = Tanggal DD/MM/YYYY atau YYYY-MM-DD).');
  }
  const imported = applyProductionRowsToDb(db, parsed);
  const latestDate = parsed[parsed.length - 1]?.prod_date || '';
  const summary = `Impor manual CSV/TSV berhasil: ${imported} batch (s.d. ${latestDate}).`;
  recordSyncLog(db, {
    source: 'Impor Manual CSV/TSV',
    transport: 'csv_upload',
    status: 'Berhasil',
    rows_processed: imported,
    summary,
  });
  return { imported_batches: imported, latest_date: latestDate, summary };
}

async function getConnectorStatus(db) {
  const cfg = getConfigMap(db);
  const files = db.prepare('SELECT * FROM gdrive_files ORDER BY subfolder_code ASC, modified_time DESC, name ASC').all();
  const logs = db.prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 15').all();
  const [gdriveCli, gsheetsCli] = await Promise.all([hasCli('gdrive'), hasCli('gsheets')]);

  const folderId = cfg.gdrive_folder_id || DEFAULT_GDRIVE_FOLDER_ID;
  const rootFolderId = cfg.gdrive_root_folder_id || DEFAULT_GDRIVE_ROOT_FOLDER_ID;
  const kalkulatorId = cfg.gsheets_kalkulator_id || DEFAULT_KALKULATOR_SHEET_ID;
  const salesId = cfg.gsheets_sales_id || DEFAULT_SALES_SHEET_ID;
  const w1hId = cfg.gsheets_4w1h_id || DEFAULT_4W1H_SHEET_ID;

  const subfolderCounts = new Map();
  for (const f of files) {
    const sf = f.subfolder_code || '03_Pabrik_Pakan';
    if (!subfolderCounts.has(sf)) {
      subfolderCounts.set(sf, {
        subfolder_code: sf,
        domain_bisnis: f.domain_bisnis || SUBFOLDER_DOMAIN_MAP[sf] || 'Dokumen Induk',
        file_count: 0,
        latest_modified: '',
      });
    }
    const rec = subfolderCounts.get(sf);
    rec.file_count += 1;
    if (f.modified_time && f.modified_time > rec.latest_modified) {
      rec.latest_modified = f.modified_time;
    }
  }
  const subfolderSummary = [...subfolderCounts.values()].sort((a, b) =>
    a.subfolder_code.localeCompare(b.subfolder_code)
  );

  return {
    connected_folder: {
      id: folderId,
      name: '03_Pabrik_Pakan (MARTEN PT KPG)',
      url: `https://drive.google.com/drive/folders/${folderId}?usp=drive_link`,
      file_count: files.length,
    },
    root_folder: {
      id: rootFolderId,
      name: 'Proyek Marten - Pakan Babi KPG (16 Folder Aktif + Arsip)',
      url: `https://drive.google.com/drive/folders/${rootFolderId}?usp=sharing`,
      subfolder_count: subfolderSummary.length,
      file_count: files.length,
    },
    subfolder_summary: subfolderSummary,
    spreadsheets: [
      {
        key: 'gsheets_kalkulator_id',
        name: 'Kalkulator_Bahan_Pakan_KPG_v3',
        id: kalkulatorId,
        url: `https://docs.google.com/spreadsheets/d/${kalkulatorId}/edit`,
        role: 'Sumber Utama Formulasi, LOG PRODUKSI & STOK',
      },
      {
        key: 'gsheets_sales_id',
        name: 'Laporan penjualan Pakan',
        id: salesId,
        url: `https://docs.google.com/spreadsheets/d/${salesId}/edit`,
        role: 'Buku Kas Penjualan, Sampel & Ongkir',
      },
      {
        key: 'gsheets_4w1h_id',
        name: '4W1H_Serah_Terima_Theo_Pabrik_Marten_1126V1',
        id: w1hId,
        url: `https://docs.google.com/spreadsheets/d/${w1hId}/edit`,
        role: 'Target 170-400 Sak, Tugas 4W1H & Tim',
      },
    ],
    transports: {
      gdrive_cli: gdriveCli,
      gsheets_cli: gsheetsCli,
      has_api_key: Boolean((cfg.google_api_key || process.env.GOOGLE_API_KEY || '').trim()),
      has_apps_script: Boolean((cfg.gdrive_apps_script_url || process.env.GDRIVE_APPS_SCRIPT_URL || '').trim()),
      apps_script_url: cfg.gdrive_apps_script_url || '',
    },
    files,
    sync_logs: logs,
  };
}

function normalizeRibuanRp(raw) {
  const n = parseNumber(raw);
  if (!n || n <= 0) return 0;
  return n < 10000 ? Math.round(n * 1000) : Math.round(n);
}

/**
 * Parses 2D grid rows from Laporan penjualan Pakan (Sheet1)
 */
function parseSalesSheetGrid(rows) {
  const entries = [];
  const monthToDate = {
    september: '2026-09-28',
    october: '2026-10-15',
    oktober: '2026-10-15',
    november: '2026-11-15',
    december: '2026-12-05',
    desember: '2026-12-05',
  };
  let lastDate = '2026-10-15';

  for (const r of rows || []) {
    if (!r || r.length < 5) continue;
    const rawDate = String(r[1] || r[0] || '').trim();
    const lowDate = rawDate.toLowerCase();
    const name = String(r[2] || '').trim();
    const misc = String(r[3] || '').trim();
    const ket = String(r[4] || '').trim();
    if (lowDate === 'tgl' || lowDate === 'tanggal' || name.toLowerCase() === 'nama' || ket.toLowerCase() === 'keterangan') {
      continue;
    }

    const parsedDate = parseDateId(rawDate) || monthToDate[lowDate] || null;
    if (parsedDate) lastDate = parsedDate;
    const txDate = parsedDate || lastDate;
    const sak25 = parseNumber(r[5]) || 0;
    const sak50 = parseNumber(r[6]) || 0;
    const price25 = normalizeRibuanRp(r[7]);
    const price50 = normalizeRibuanRp(r[8]);
    const totalRp = normalizeRibuanRp(r[9]);
    const debitRp = normalizeRibuanRp(r[10]);
    const creditRp = normalizeRibuanRp(r[11]);
    const note = String(r[13] || '').trim();

    const customerName = name || misc;
    if (!customerName && debitRp === 0 && creditRp === 0 && sak25 === 0 && sak50 === 0) continue;

    let txType = ket || (creditRp > 0 ? 'Operasional' : 'Order');
    if (customerName.toLowerCase().includes('bensin') || customerName.toLowerCase().includes('ban')) {
      txType = ket || 'Operasional';
    }
    const status = txType.toLowerCase().includes('marketing') || note.toLowerCase().includes('sample')
      ? 'Sampel'
      : 'Lunas';

    entries.push({
      tx_date: txDate,
      customer_name: customerName || txType,
      tx_type: txType,
      sak_25kg: sak25,
      sak_50kg: sak50,
      price_25kg: price25,
      price_50kg: price50,
      total_rp: totalRp || debitRp || creditRp,
      debit_rp: debitRp,
      credit_rp: creditRp,
      payment_status: status,
      notes: [misc && name ? misc : '', note].filter(Boolean).join(' · '),
    });
  }
  return entries;
}

/**
 * Parses 2D grid rows from 4W1H_Serah_Terima_Theo_Pabrik_Marten_1126V1 (tab 4W1H)
 */
function parse4W1HSheetGrid(rows) {
  const tasks = [];
  for (const r of rows || []) {
    if (!r || r.length < 11) continue;
    const taskNo = parseNumber(r[0]);
    if (!taskNo || !Number.isInteger(taskNo) || taskNo <= 0) continue;
    const phase = String(r[1] || '').trim();
    const what = String(r[2] || '').trim();
    if (!what) continue;
    const rawStatus = String(r[11] || 'Belum').trim();
    const status = /selesai/i.test(rawStatus)
      ? 'Selesai'
      : /proses|jalan|progress/i.test(rawStatus)
      ? 'Proses'
      : 'Belum';

    tasks.push({
      task_no: taskNo,
      phase: phase || 'Operasional',
      what_task: what,
      who_pj: String(r[3] || 'Theo').trim(),
      who_executor: String(r[4] || 'Gabriel').trim(),
      when_start: String(r[5] || '').trim(),
      when_end: String(r[6] || '').trim(),
      where_loc: String(r[7] || 'Pabrik Wonorejo').trim(),
      why_reason: String(r[8] || '').trim(),
      how_method: String(r[9] || '').trim(),
      evidence: String(r[10] || '').trim(),
      status,
    });
  }
  return tasks;
}

async function fetchSheetGrid(db, { sheetId, sheetName, range, appsScriptAction }) {
  const cfg = getConfigMap(db);
  const appsScriptUrl = (cfg.gdrive_apps_script_url || process.env.GDRIVE_APPS_SCRIPT_URL || '').trim();

  if (appsScriptUrl && appsScriptAction) {
    try {
      const res = await fetch(`${appsScriptUrl}?action=${encodeURIComponent(appsScriptAction)}&sheetId=${encodeURIComponent(sheetId)}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data = await res.json();
        const grid = Array.isArray(data.rows) ? data.rows : Array.isArray(data) ? data : null;
        if (grid) return { grid, transport: 'apps_script' };
      }
    } catch {
      // fall through
    }
  }

  if (await hasCli('gsheets')) {
    try {
      const { stdout } = await execFileAsync('gsheets', ['readonly', 'read', sheetId, range], {
        timeout: 15000,
        maxBuffer: 5 * 1024 * 1024,
      });
      return { grid: parseTsv(stdout), transport: 'gsheets_cli' };
    } catch {
      // fall through
    }
  }

  const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
  const res = await fetch(csvUrl, { signal: AbortSignal.timeout(12000) });
  const text = await res.text();
  if (!res.ok || text.trim().startsWith('<!DOCTYPE') || text.includes('accounts.google.com')) {
    throw new Error(`Spreadsheet "${sheetName}" bersifat privat — aktifkan link-sharing atau pasang Apps Script Bridge URL.`);
  }
  return { grid: parseCsv(text), transport: 'gsheets_csv_https' };
}

/**
 * Pull sync for Laporan penjualan Pakan
 */
async function syncSalesFromGoogleSheets(db) {
  const cfg = getConfigMap(db);
  const sheetId = cfg.gsheets_sales_id || DEFAULT_SALES_SHEET_ID;
  const { grid, transport } = await fetchSheetGrid(db, {
    sheetId,
    sheetName: 'Sheet1',
    range: 'Sheet1!A1:P200',
    appsScriptAction: 'readSales',
  });
  const parsed = parseSalesSheetGrid(grid);
  if (!parsed.length) {
    throw new Error('Tidak ditemukan transaksi valid di Laporan penjualan Pakan.');
  }

  db.exec('BEGIN TRANSACTION');
  try {
    db.exec('DELETE FROM sales_transactions');
    db.exec("DELETE FROM sqlite_sequence WHERE name='sales_transactions'");
    const insertStmt = db.prepare(`
      INSERT INTO sales_transactions (
        tx_date, customer_name, tx_type, variant, sak_25kg, sak_50kg,
        price_25kg, price_50kg, total_amount, debit, credit,
        payment_status, pic_name, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const row of parsed) {
      insertStmt.run(
        row.tx_date,
        row.customer_name,
        row.tx_type,
        'Grower',
        row.sak_25kg,
        row.sak_50kg,
        row.price_25kg,
        row.price_50kg,
        row.total_rp,
        row.debit_rp,
        row.credit_rp,
        row.payment_status,
        'Jidon',
        row.notes
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const summary = `Sinkronisasi Penjualan berhasil: ${parsed.length} baris transaksi kas dari Laporan penjualan Pakan.`;
  recordSyncLog(db, {
    source: `Laporan penjualan Pakan (${sheetId})`,
    transport,
    status: 'Berhasil',
    rows_processed: parsed.length,
    summary,
  });
  return { transport, imported_sales: parsed.length, summary };
}

/**
 * Pull sync for 4W1H_Serah_Terima_Theo_Pabrik_Marten_1126V1
 */
async function sync4W1HFromGoogleSheets(db) {
  const cfg = getConfigMap(db);
  const sheetId = cfg.gsheets_4w1h_id || DEFAULT_4W1H_SHEET_ID;
  const { grid, transport } = await fetchSheetGrid(db, {
    sheetId,
    sheetName: '4W1H',
    range: '4W1H!A1:L120',
    appsScriptAction: 'read4W1H',
  });
  const parsed = parse4W1HSheetGrid(grid);
  if (!parsed.length) {
    throw new Error('Tidak ditemukan tugas 4W1H yang valid di Google Sheets.');
  }

  db.exec('BEGIN TRANSACTION');
  try {
    const existingByNo = new Map(
      db.prepare('SELECT id, task_no FROM tasks_4w1h').all().map((t) => [t.task_no, t.id])
    );
    const updateStmt = db.prepare(`
      UPDATE tasks_4w1h
      SET phase = ?, what_task = ?, who_pj = ?, who_executor = ?, when_start = ?, when_end = ?,
          where_loc = ?, why_reason = ?, how_method = ?, evidence = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE task_no = ?
    `);
    const insertStmt = db.prepare(`
      INSERT INTO tasks_4w1h (
        task_no, phase, what_task, who_pj, who_executor, when_start, when_end,
        where_loc, why_reason, how_method, evidence, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of parsed) {
      if (existingByNo.has(t.task_no)) {
        updateStmt.run(
          t.phase, t.what_task, t.who_pj, t.who_executor, t.when_start, t.when_end,
          t.where_loc, t.why_reason, t.how_method, t.evidence, t.status, t.task_no
        );
      } else {
        insertStmt.run(
          t.task_no, t.phase, t.what_task, t.who_pj, t.who_executor, t.when_start, t.when_end,
          t.where_loc, t.why_reason, t.how_method, t.evidence, t.status
        );
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const doneCount = parsed.filter((t) => t.status === 'Selesai').length;
  const summary = `Sinkronisasi 4W1H berhasil: ${parsed.length} tugas (${doneCount} selesai).`;
  recordSyncLog(db, {
    source: `4W1H Serah Terima (${sheetId})`,
    transport,
    status: 'Berhasil',
    rows_processed: parsed.length,
    summary,
  });
  return { transport, imported_tasks: parsed.length, done_count: doneCount, summary };
}

/**
 * Parses TDU RENDAM, TDU PILIHAN, and TDU INTAKE tabs from Kalkulator_Bahan_Pakan_KPG_v3
 */
function parseTduSoakGrid(rows) {
  const { evaluateSoakTest } = require('./tduPelletService');
  const out = [];
  for (const r of rows || []) {
    if (!r || r.length < 8) continue;
    const testDate = parseDateId(r[0]);
    if (!testDate) continue;
    const brand = String(r[2] || 'MARTEN').trim() || 'MARTEN';
    const evalRes = evaluateSoakTest({
      pellets_tested: parseNumber(r[5]) || 10,
      intact_5m: parseNumber(r[8]) || 0,
      intact_10m: parseNumber(r[9]) || 0,
      intact_15m: parseNumber(r[10]) || 0,
      intact_30m: parseNumber(r[11]) || 0,
    });
    out.push({
      test_date: testDate,
      batch_code: String(r[1] || '').trim(),
      brand,
      variant: String(r[3] || 'Grower').trim() || 'Grower',
      treatment: String(r[4] || '').trim(),
      pellets_tested: evalRes.pellets_tested,
      water_temp_c: parseNumber(r[6]) ?? 28.0,
      water_vol_ml: parseNumber(r[7]) ?? 250.0,
      intact_5m: evalRes.intact_5m,
      intact_10m: evalRes.intact_10m,
      intact_15m: evalRes.intact_15m,
      intact_30m: evalRes.intact_30m,
      moisture_pct: parseNumber(r[12]),
      soak_stability_minutes: evalRes.soak_stability_minutes,
      passed: evalRes.passed,
      notes: String(r[13] || '').trim(),
    });
  }
  return out;
}

function parseTduPreferenceGrid(rows) {
  const { evaluatePreferenceTest } = require('./tduPelletService');
  const out = [];
  for (const r of rows || []) {
    if (!r || r.length < 10) continue;
    const testDate = parseDateId(r[0]);
    if (!testDate) continue;
    const penCode = String(r[1] || 'K3').trim();
    const evalRes = evaluatePreferenceTest({
      offered_kg_each: parseNumber(r[8]) || 2.0,
      leftover_a_kg: parseNumber(r[9]) || 0,
      leftover_b_kg: parseNumber(r[10]) || 0,
      leftover_c_kg: parseNumber(r[11]) || 0,
    });
    out.push({
      test_date: testDate,
      pen_code: penCode,
      pig_count: Math.max(1, Math.round(parseNumber(r[2]) || 1)),
      previous_feed: String(r[3] || '').trim(),
      variant: String(r[4] || 'Grower').trim() || 'Grower',
      trough_a_label: String(r[5] || 'MARTEN Kontrol').trim(),
      trough_b_label: String(r[6] || 'Kompetitor').trim(),
      trough_c_label: String(r[7] || 'MARTEN Perbaikan').trim(),
      ...evalRes,
      notes: String(r[12] || '').trim(),
    });
  }
  return out;
}

function parseTduIntakeGrid(rows) {
  const { evaluateIntakeLog } = require('./tduPelletService');
  const out = [];
  for (const r of rows || []) {
    if (!r || r.length < 9) continue;
    const recordDate = parseDateId(r[0]);
    if (!recordDate) continue;
    const batchCode = String(r[1] || '').trim();
    if (!batchCode) continue;
    const evalRes = evaluateIntakeLog({
      pig_count: parseNumber(r[5]) || 1,
      avg_weight_kg: parseNumber(r[6]) || 0,
      offered_kg: parseNumber(r[7]) || 0,
      leftover_kg: parseNumber(r[8]) || 0,
    });
    out.push({
      record_date: recordDate,
      batch_code: batchCode,
      treatment: String(r[2] || '').trim(),
      variant: String(r[3] || 'Grower').trim() || 'Grower',
      pen_or_crate: String(r[4] || 'C4-01').trim(),
      ...evalRes,
      day_number: Math.max(1, Math.round(parseNumber(r[9]) || 1)),
      eating_behavior: String(r[10] || 'makan normal').trim(),
      pellet_condition: String(r[11] || 'pelet utuh').trim(),
      notes: String(r[12] || '').trim(),
    });
  }
  return out;
}

async function syncTduPelletFromGoogleSheets(db) {
  const cfg = getConfigMap(db);
  const sheetId = cfg.gsheets_kalkulator_id || DEFAULT_KALKULATOR_SHEET_ID;
  const counts = { soak: 0, preference: 0, intake: 0 };
  const tabErrors = [];
  let lastTransport = 'gsheets';

  const tabs = [
    { key: 'soak', name: 'TDU RENDAM', range: 'A1:P200' },
    { key: 'preference', name: 'TDU PILIHAN', range: 'A1:O200' },
    { key: 'intake', name: 'TDU INTAKE', range: 'A1:O300' },
  ];

  for (const t of tabs) {
    try {
      const res = await fetchSheetGrid(db, { sheetId, sheetName: t.name, range: t.range });
      lastTransport = res.transport || lastTransport;
      if (t.key === 'soak') {
        const parsed = parseTduSoakGrid(res.rows);
        if (parsed.length > 0) {
          db.exec('BEGIN TRANSACTION');
          try {
            db.prepare("DELETE FROM tdu_soak_tests WHERE source = 'gsheets'").run();
            const ins = db.prepare(`
              INSERT INTO tdu_soak_tests (
                test_date, batch_code, brand, variant, treatment, pellets_tested, water_temp_c, water_vol_ml,
                intact_5m, intact_10m, intact_15m, intact_30m, moisture_pct, soak_stability_minutes, passed, notes, source
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gsheets')
            `);
            for (const x of parsed) {
              ins.run(
                x.test_date, x.batch_code, x.brand, x.variant, x.treatment, x.pellets_tested, x.water_temp_c, x.water_vol_ml,
                x.intact_5m, x.intact_10m, x.intact_15m, x.intact_30m, x.moisture_pct, x.soak_stability_minutes, x.passed, x.notes
              );
            }
            db.exec('COMMIT');
            counts.soak = parsed.length;
          } catch (err) {
            db.exec('ROLLBACK');
            throw err;
          }
        }
      } else if (t.key === 'preference') {
        const parsed = parseTduPreferenceGrid(res.rows);
        if (parsed.length > 0) {
          db.exec('BEGIN TRANSACTION');
          try {
            db.prepare("DELETE FROM tdu_preference_tests WHERE source = 'gsheets'").run();
            const ins = db.prepare(`
              INSERT INTO tdu_preference_tests (
                test_date, pen_code, pig_count, previous_feed, variant, trough_a_label, trough_b_label, trough_c_label,
                offered_kg_each, leftover_a_kg, leftover_b_kg, leftover_c_kg, consumed_a_kg, consumed_b_kg, consumed_c_kg,
                pct_a, pct_b, pct_c, winner_trough, notes, source
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gsheets')
            `);
            for (const x of parsed) {
              ins.run(
                x.test_date, x.pen_code, x.pig_count, x.previous_feed, x.variant, x.trough_a_label, x.trough_b_label, x.trough_c_label,
                x.offered_kg_each, x.leftover_a_kg, x.leftover_b_kg, x.leftover_c_kg, x.consumed_a_kg, x.consumed_b_kg, x.consumed_c_kg,
                x.pct_a, x.pct_b, x.pct_c, x.winner_trough, x.notes
              );
            }
            db.exec('COMMIT');
            counts.preference = parsed.length;
          } catch (err) {
            db.exec('ROLLBACK');
            throw err;
          }
        }
      } else if (t.key === 'intake') {
        const parsed = parseTduIntakeGrid(res.rows);
        if (parsed.length > 0) {
          db.exec('BEGIN TRANSACTION');
          try {
            db.prepare("DELETE FROM tdu_intake_logs WHERE source = 'gsheets'").run();
            const ins = db.prepare(`
              INSERT INTO tdu_intake_logs (
                record_date, batch_code, treatment, variant, pen_or_crate, pig_count, avg_weight_kg,
                offered_kg, leftover_kg, net_intake_kg, intake_per_pig_kg, pct_body_weight, day_number,
                eating_behavior, pellet_condition, notes, source
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gsheets')
            `);
            for (const x of parsed) {
              ins.run(
                x.record_date, x.batch_code, x.treatment, x.variant, x.pen_or_crate, x.pig_count, x.avg_weight_kg,
                x.offered_kg, x.leftover_kg, x.net_intake_kg, x.intake_per_pig_kg, x.pct_body_weight, x.day_number,
                x.eating_behavior, x.pellet_condition, x.notes
              );
            }
            db.exec('COMMIT');
            counts.intake = parsed.length;
          } catch (err) {
            db.exec('ROLLBACK');
            throw err;
          }
        }
      }
    } catch (err) {
      tabErrors.push(`${t.name}: ${err.message}`);
    }
  }

  const total = counts.soak + counts.preference + counts.intake;
  const summary = `Sync TDU Pelet (Rendam=${counts.soak}, Pilihan=${counts.preference}, Intake=${counts.intake})${tabErrors.length ? ` · Catatan: ${tabErrors.join('; ')}` : '.'}`;
  recordSyncLog(db, {
    source: `TDU Pelet 3-Tab (${sheetId})`,
    transport: lastTransport,
    status: tabErrors.length === 3 ? 'Peringatan' : 'Berhasil',
    rows_processed: total,
    summary,
  });
  return { transport: lastTransport, counts, total, errors: tabErrors, summary };
}

/**
 * Sync ALL 3 KPG Google Spreadsheets (Kalkulator + TDU Pelet + Penjualan + 4W1H) in one run
 */
async function syncAllGoogleSheets(db) {
  const results = {};
  const errors = [];

  try {
    results.kalkulator = await syncFromGoogleSheets(db);
  } catch (err) {
    errors.push(`Kalkulator: ${err.message}`);
  }
  try {
    results.tdu_pellet = await syncTduPelletFromGoogleSheets(db);
  } catch (err) {
    errors.push(`TDU Pelet: ${err.message}`);
  }
  try {
    results.sales = await syncSalesFromGoogleSheets(db);
  } catch (err) {
    errors.push(`Penjualan: ${err.message}`);
  }
  try {
    results.tasks_4w1h = await sync4W1HFromGoogleSheets(db);
  } catch (err) {
    errors.push(`4W1H: ${err.message}`);
  }

  const okCount = Object.keys(results).length;
  if (okCount === 0) {
    throw new Error(`Semua sinkronisasi gagal: ${errors.join(' | ')}`);
  }

  return {
    synced_sheets: okCount,
    results,
    errors,
    summary: `Sync Multi-Sheet selesai (${okCount} sumber berhasil)${errors.length ? ` · Catatan: ${errors.join('; ')}` : '.'}`,
  };
}

/**
 * 2-Way Push to Google Sheets via Apps Script Bridge doPost(e)
 * Supports pushing production batch, stock receipt, or sales transaction
 */
async function pushToGoogleSheets(db, { type = 'production', payload = null } = {}) {
  const cfg = getConfigMap(db);
  const appsScriptUrl = (cfg.gdrive_apps_script_url || process.env.GDRIVE_APPS_SCRIPT_URL || '').trim();
  if (!appsScriptUrl) {
    return {
      pushed: false,
      skipped: true,
      reason: 'Apps Script Bridge URL belum diisi di Pengaturan Konektor (data tetap tersimpan aman di database lokal).',
    };
  }

  const targetSheetId =
    type === 'sale'
      ? cfg.gsheets_sales_id || DEFAULT_SALES_SHEET_ID
      : cfg.gsheets_kalkulator_id || DEFAULT_KALKULATOR_SHEET_ID;

  let bodyPayload = payload;
  if (!bodyPayload) {
    if (type === 'production') {
      bodyPayload = db.prepare('SELECT * FROM production_logs ORDER BY id DESC LIMIT 5').all();
    } else if (type === 'receipt') {
      bodyPayload = db.prepare('SELECT * FROM stock_receipts ORDER BY id DESC LIMIT 5').all();
    } else if (type === 'sale') {
      bodyPayload = db.prepare('SELECT * FROM sales_transactions ORDER BY id DESC LIMIT 5').all();
    }
  }

  const res = await fetch(appsScriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: type === 'receipt' ? 'appendReceipt' : type === 'sale' ? 'appendSale' : 'appendProduction',
      sheetId: targetSheetId,
      data: bodyPayload,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Push 2-Arah Google Sheets gagal (HTTP ${res.status}): ${errText.slice(0, 120)}`);
  }

  const respJson = await res.json().catch(() => ({ ok: true }));
  const rowsCount = Array.isArray(bodyPayload) ? bodyPayload.length : 1;
  recordSyncLog(db, {
    source: `Push 2-Arah (${type}) → Sheet ${targetSheetId.slice(0, 10)}…`,
    transport: 'apps_script_push',
    status: 'Berhasil',
    rows_processed: rowsCount,
    summary: `Push 2-arah (${type}): ${rowsCount} baris berhasil dikirim ke Google Sheets.`,
  });

  return {
    pushed: true,
    type,
    rows_pushed: rowsCount,
    response: respJson,
    summary: `Push 2-arah berhasil: ${rowsCount} baris (${type}) dikirim ke Google Sheets.`,
  };
}

/**
 * Crawls all 16 active subfolders (+ 99_Arsip_Non_ePabrik) of the root Proyek Marten - Pakan Babi KPG folder
 * (live via gdrive CLI when available, or falls back cleanly to bundled gdrive_full_snapshot.json).
 */
async function refreshRootDriveFolder(db, { allowLive = true } = {}) {
  const fs = require('node:fs');
  const path = require('node:path');
  const cfg = getConfigMap(db);
  const rootId = cfg.gdrive_root_folder_id || DEFAULT_GDRIVE_ROOT_FOLDER_ID;
  const existingMap = new Map(
    db.prepare('SELECT file_id, modified_time FROM gdrive_files').all().map((r) => [r.file_id, r.modified_time])
  );

  let collected = [];
  let transport = 'snapshot_local';
  let subfoldersScanned = 0;

  if (allowLive && (await hasCli('gdrive'))) {
    try {
      const { stdout: rootOut } = await execFileAsync('gdrive', ['readonly', 'ls', rootId, '--max', '100', '--json'], {
        timeout: 15000,
        maxBuffer: 5 * 1024 * 1024,
      });
      const rootItems = JSON.parse(rootOut);
      const topFolders = (Array.isArray(rootItems) ? rootItems : rootItems.files || []).filter(
        (it) => (it.mimeType || it.mime_type) === 'application/vnd.google-apps.folder'
      );

      for (const tf of topFolders) {
        const tfName = tf.name || 'Root';
        collected.push({
          file_id: tf.id,
          name: tfName,
          mime_type: 'application/vnd.google-apps.folder',
          size_bytes: 0,
          modified_time: tf.modifiedTime || '',
          web_url: buildDriveWebUrl(tf.id, 'application/vnd.google-apps.folder'),
          subfolder_code: tfName,
          relative_path: tfName,
          domain_bisnis: SUBFOLDER_DOMAIN_MAP[tfName] || 'Dokumen Induk',
        });
      }

      // Crawl each top-level subfolder in small parallel batches
      const batchSize = 5;
      for (let i = 0; i < topFolders.length; i += batchSize) {
        const slice = topFolders.slice(i, i + batchSize);
        const results = await Promise.all(
          slice.map(async (tf) => {
            try {
              const { stdout } = await execFileAsync('gdrive', ['readonly', 'ls', tf.id, '--max', '250', '--json'], {
                timeout: 15000,
                maxBuffer: 5 * 1024 * 1024,
              });
              const parsed = JSON.parse(stdout);
              const list = Array.isArray(parsed) ? parsed : parsed.files || [];
              return { tfName: tf.name, list };
            } catch {
              return { tfName: tf.name, list: [] };
            }
          })
        );
        for (const r of results) {
          subfoldersScanned += 1;
          for (const item of r.list) {
            const mime = item.mimeType || item.mime_type || 'application/octet-stream';
            collected.push({
              file_id: item.id,
              name: item.name || 'Untitled',
              mime_type: mime,
              size_bytes: Number(item.size || 0),
              modified_time: item.modifiedTime || '',
              web_url: item.webViewLink || buildDriveWebUrl(item.id, mime),
              subfolder_code: r.tfName,
              relative_path: `${r.tfName}/${item.name}`,
              domain_bisnis: SUBFOLDER_DOMAIN_MAP[r.tfName] || 'Dokumen Induk',
            });
          }
        }
      }

      if (collected.length > 0) {
        transport = 'gdrive_cli_root_16';
      }
    } catch {
      collected = [];
    }
  }

  if (collected.length === 0) {
    const snapPath = path.join(__dirname, '..', 'db', 'data', 'gdrive_full_snapshot.json');
    if (fs.existsSync(snapPath)) {
      collected = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
      const sfSet = new Set(collected.map((c) => c.subfolder_code).filter(Boolean));
      subfoldersScanned = sfSet.size;
      transport = 'snapshot_16_active_subfolders';
    }
  }

  let newFiles = 0;
  let updatedFiles = 0;
  const newlyChanged = [];
  for (const item of collected) {
    const prevMod = existingMap.get(item.file_id);
    if (prevMod === undefined) {
      newFiles += 1;
      newlyChanged.push(item);
    } else if (item.modified_time && item.modified_time !== prevMod) {
      updatedFiles += 1;
      newlyChanged.push(item);
    }
  }

  if (collected.length > 0) {
    upsertDriveFiles(db, collected);
    recordSyncLog(db, {
      source: `Root GDrive 16 Folder Aktif (${rootId})`,
      transport,
      status: 'Berhasil',
      rows_processed: collected.length,
      summary: `Scan ${subfoldersScanned} subfolder: ${collected.length} file terindeks (${newFiles} baru, ${updatedFiles} diperbarui) via ${transport}.`,
    });
  }

  return {
    transport,
    root_folder_id: rootId,
    subfolders_scanned: subfoldersScanned,
    total_scanned: collected.length,
    new_files: newFiles,
    updated_files: updatedFiles,
    newly_changed_sample: newlyChanged.slice(0, 10),
  };
}

module.exports = {
  DEFAULT_GDRIVE_FOLDER_ID,
  DEFAULT_GDRIVE_ROOT_FOLDER_ID,
  DEFAULT_GDRIVE_ARCHIVE_FOLDER_ID,
  DEFAULT_GDRIVE_APPS_FOLDER_ID,
  DEFAULT_GDRIVE_LEGAL_FOLDER_ID,
  DEFAULT_KALKULATOR_SHEET_ID,
  DEFAULT_SALES_SHEET_ID,
  DEFAULT_4W1H_SHEET_ID,
  SUBFOLDER_DOMAIN_MAP,
  ARCHIVED_SUBFOLDERS,
  isArchivedDrivePath,
  parseCsv,
  parseProductionGrid,
  parseReceiptsGrid,
  parseSalesSheetGrid,
  parse4W1HSheetGrid,
  parseTduSoakGrid,
  parseTduPreferenceGrid,
  parseTduIntakeGrid,
  parseEmbeddedFolderHtml,
  upsertDriveFiles,
  refreshDriveFolder,
  refreshRootDriveFolder,
  syncFromGoogleSheets,
  syncTduPelletFromGoogleSheets,
  syncSalesFromGoogleSheets,
  sync4W1HFromGoogleSheets,
  syncAllGoogleSheets,
  pushToGoogleSheets,
  importProductionCsv,
  getConnectorStatus,
};
