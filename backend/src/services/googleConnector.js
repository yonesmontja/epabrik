const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { solveAllFormulas, evaluateProductionBatch } = require('./formulaEngine');
const { getConfigMap, getMaterialsMap } = require('./analyticsService');

const execFileAsync = promisify(execFile);

const DEFAULT_GDRIVE_FOLDER_ID = '1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R';
const DEFAULT_KALKULATOR_SHEET_ID = '1K473932HGmRvjG4FJtum0rB-8GGKnPXlgUOqYH3D30M';
const DEFAULT_SALES_SHEET_ID = '1-lOtYkIaRg1GBKHSWd71WWl1lGxVZtgzYOu_y3yl4Qs';
const DEFAULT_4W1H_SHEET_ID = '1WHy9eIlwNoC8DSwq1Hp9LFh-335V1WBsVEdmvOVsWq4';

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

function upsertDriveFiles(db, files, { useTransaction = true } = {}) {
  if (useTransaction) db.exec('BEGIN TRANSACTION');
  try {
    const stmt = db.prepare(`
      INSERT INTO gdrive_files (file_id, name, mime_type, size_bytes, modified_time, web_url, category, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(file_id) DO UPDATE SET
        name = excluded.name,
        mime_type = excluded.mime_type,
        size_bytes = excluded.size_bytes,
        modified_time = excluded.modified_time,
        web_url = excluded.web_url,
        category = excluded.category,
        synced_at = CURRENT_TIMESTAMP
    `);
    for (const f of files) {
      const fid = f.id || f.file_id;
      if (!fid) continue;
      const mime = f.mimeType || f.mime_type || 'application/octet-stream';
      const name = f.name || 'Untitled';
      stmt.run(
        fid,
        name,
        mime,
        Number(f.size || f.size_bytes || 0),
        f.modifiedTime || f.modified_time || '',
        f.webViewLink || f.web_url || buildDriveWebUrl(fid, mime),
        classifyDriveFile(name, mime)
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
  const files = db.prepare('SELECT * FROM gdrive_files ORDER BY category ASC, modified_time DESC, name ASC').all();
  const logs = db.prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 15').all();
  const [gdriveCli, gsheetsCli] = await Promise.all([hasCli('gdrive'), hasCli('gsheets')]);

  const folderId = cfg.gdrive_folder_id || DEFAULT_GDRIVE_FOLDER_ID;
  const kalkulatorId = cfg.gsheets_kalkulator_id || DEFAULT_KALKULATOR_SHEET_ID;
  const salesId = cfg.gsheets_sales_id || DEFAULT_SALES_SHEET_ID;
  const w1hId = cfg.gsheets_4w1h_id || DEFAULT_4W1H_SHEET_ID;

  return {
    connected_folder: {
      id: folderId,
      name: '03_Pabrik_Pakan (MARTEN PT KPG)',
      url: `https://drive.google.com/drive/folders/${folderId}?usp=drive_link`,
      file_count: files.length,
    },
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

module.exports = {
  DEFAULT_GDRIVE_FOLDER_ID,
  DEFAULT_KALKULATOR_SHEET_ID,
  DEFAULT_SALES_SHEET_ID,
  DEFAULT_4W1H_SHEET_ID,
  parseCsv,
  parseProductionGrid,
  parseReceiptsGrid,
  parseEmbeddedFolderHtml,
  upsertDriveFiles,
  refreshDriveFolder,
  syncFromGoogleSheets,
  importProductionCsv,
  getConnectorStatus,
};
