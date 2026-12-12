import React, { useEffect, useState } from 'react';
import {
  Cloud,
  RefreshCw,
  ExternalLink,
  Upload,
  Settings,
  CheckCircle2,
  FolderOpen,
  FileSpreadsheet,
  Search,
  Copy,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import TechSpecsPanel from '../components/TechSpecsPanel';

const APPS_SCRIPT_SNIPPET = `function doGet(e) {
  var action = e.parameter.action || 'listFolder';
  if (action === 'listFolder') {
    var folder = DriveApp.getFolderById(e.parameter.folderId);
    var files = [];
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      files.push({
        id: f.getId(), name: f.getName(), mimeType: f.getMimeType(),
        size: f.getSize(), modifiedTime: f.getLastUpdated().toISOString(),
        webViewLink: f.getUrl()
      });
    }
    return ContentService.createTextOutput(JSON.stringify({ files: files })).setMimeType(ContentService.MimeType.JSON);
  }
  if (action === 'readKalkulator') {
    var ss = SpreadsheetApp.openById(e.parameter.sheetId);
    var logSheet = ss.getSheetByName('LOG PRODUKSI');
    var stokSheet = ss.getSheetByName('STOK');
    return ContentService.createTextOutput(JSON.stringify({
      log_produksi: logSheet ? logSheet.getDataRange().getDisplayValues() : [],
      stok: stokSheet ? stokSheet.getDataRange().getDisplayValues() : []
    })).setMimeType(ContentService.MimeType.JSON);
  }
  if (action === 'readSales') {
    var ssS = SpreadsheetApp.openById(e.parameter.sheetId);
    var shS = ssS.getSheetByName('Sheet1') || ssS.getSheets()[0];
    return ContentService.createTextOutput(JSON.stringify({ rows: shS.getDataRange().getDisplayValues() })).setMimeType(ContentService.MimeType.JSON);
  }
  if (action === 'read4W1H') {
    var ssW = SpreadsheetApp.openById(e.parameter.sheetId);
    var shW = ssW.getSheetByName('4W1H') || ssW.getSheets()[0];
    return ContentService.createTextOutput(JSON.stringify({ rows: shW.getDataRange().getDisplayValues() })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var body = JSON.parse(e.postData.contents || '{}');
  var ss = SpreadsheetApp.openById(body.sheetId);
  var rows = Array.isArray(body.data) ? body.data : [body.data];
  if (body.action === 'appendProduction') {
    var sh = ss.getSheetByName('LOG PRODUKSI');
    rows.forEach(function(r) {
      sh.appendRow([r.prod_date, r.session, r.variant, r.jagung_kg, r.dedak_kg, r.tepung_ikan_kg, r.mineral10_kg, r.pigmix_kg, r.lignobond_kg, r.total_input_kg, r.output_sak25, r.weighed_kg || '', r.effective_kg, r.yield_pct + '%', r.inhouse_sak25 || 0, r.sold_sak25 || 0, r.sample_sak25 || 0, '', '', '', r.notes || '']);
    });
  } else if (body.action === 'appendSale') {
    var shS = ss.getSheetByName('Sheet1') || ss.getSheets()[0];
    rows.forEach(function(r) {
      shS.appendRow(['', r.tx_date, r.customer_name, '', r.tx_type, r.sak_25kg || '', r.sak_50kg || '', (r.price_25kg || 0) / 1000, (r.price_50kg || 0) / 1000, (r.total_amount || 0) / 1000, (r.debit || 0) / 1000, (r.credit || 0) / 1000, '', r.notes || '']);
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, appended: rows.length })).setMimeType(ContentService.MimeType.JSON);
}`;

export default function IntegrasiGDrivePage({ onNotify, onOpenAiAnalyze }) {
  const [status, setStatus] = useState(null);
  const [tab, setTab] = useState('files');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [subfolder, setSubfolder] = useState('ALL');
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [refreshingFolder, setRefreshingFolder] = useState(false);
  const [refreshingRoot, setRefreshingRoot] = useState(false);
  const [pushing2Way, setPushing2Way] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  const [cfgForm, setCfgForm] = useState({
    gdrive_folder_id: '',
    gsheets_kalkulator_id: '',
    gsheets_sales_id: '',
    gdrive_apps_script_url: '',
    google_api_key: '',
  });

  async function loadStatus() {
    try {
      const data = await apiRequest('/integrations/gdrive/status');
      setStatus(data);
      setCfgForm({
        gdrive_folder_id: data.connected_folder?.id || '',
        gsheets_kalkulator_id: data.spreadsheets?.[0]?.id || '',
        gsheets_sales_id: data.spreadsheets?.[1]?.id || '',
        gdrive_apps_script_url: data.transports?.apps_script_url || '',
        google_api_key: '',
      });
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleSyncSheets(endpoint = '/integrations/gsheets/sync-all') {
    setSyncingSheets(true);
    try {
      const res = await apiRequest(endpoint, { method: 'POST' });
      onNotify?.(res.summary || 'Sinkronisasi Google Sheets berhasil!');
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSyncingSheets(false);
    }
  }

  async function handlePush2Way(type = 'production') {
    setPushing2Way(true);
    try {
      const res = await apiRequest('/integrations/gsheets/push', {
        method: 'POST',
        body: { type },
      });
      onNotify?.(res.summary || 'Push 2-Arah ke Google Sheets berhasil!');
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setPushing2Way(false);
    }
  }

  async function handleRefreshFolder() {
    setRefreshingFolder(true);
    try {
      const res = await apiRequest('/integrations/gdrive/refresh-folder', { method: 'POST' });
      onNotify?.(`Daftar folder GDrive diperbarui: ${res.count} file via ${res.transport}`);
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setRefreshingFolder(false);
    }
  }

  async function handleRefreshRootFolder() {
    setRefreshingRoot(true);
    try {
      const res = await apiRequest('/integrations/gdrive/refresh-root', { method: 'POST', body: { allow_live: true } });
      onNotify?.(`Scan 16 folder aktif (+ arsip) selesai: ${res.total_scanned} item terindeks (${res.new_files} baru, ${res.updated_files} diperbarui) via ${res.transport}`);
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setRefreshingRoot(false);
    }
  }

  async function handleCsvImport(e) {
    e.preventDefault();
    setImportingCsv(true);
    try {
      const res = await apiRequest('/integrations/gsheets/import-csv', {
        method: 'POST',
        body: { csv_text: csvText },
      });
      onNotify?.(res.summary);
      setCsvText('');
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setImportingCsv(false);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    try {
      const payload = {
        gdrive_folder_id: cfgForm.gdrive_folder_id,
        gsheets_kalkulator_id: cfgForm.gsheets_kalkulator_id,
        gsheets_sales_id: cfgForm.gsheets_sales_id,
        gdrive_apps_script_url: cfgForm.gdrive_apps_script_url,
      };
      if (cfgForm.google_api_key.trim()) {
        payload.google_api_key = cfgForm.google_api_key.trim();
      }
      await apiRequest('/integrations/gdrive/config', { method: 'PATCH', body: payload });
      onNotify?.('Konfigurasi konektor Google Drive & Sheets disimpan!');
      loadStatus();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (!status) return <div className="card">Memuat konektor Google Drive & Google Sheets...</div>;

  const categories = ['ALL', ...Array.from(new Set(status.files.map((f) => f.category)))];
  const subfolders = ['ALL', ...Array.from(new Set(status.files.map((f) => f.subfolder_code || '03_Pabrik_Pakan'))).sort()];
  const filteredFiles = status.files.filter((f) => {
    const matchCat = category === 'ALL' || f.category === category;
    const matchSub = subfolder === 'ALL' || (f.subfolder_code || '03_Pabrik_Pakan') === subfolder;
    const matchQuery = !search.trim() || f.name.toLowerCase().includes(search.toLowerCase()) || (f.relative_path || '').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSub && matchQuery;
  });
  const displayedFiles = filteredFiles.slice(0, 250);

  return (
    <>
      {/* Connected Folder Header Banner */}
      <div className="card" style={{ background: 'linear-gradient(125deg, var(--brand-forest) 0%, var(--brand-forest-mid) 100%)', color: '#ffffff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FolderOpen size={20} color="#ffd799" />
              <h2 style={{ color: '#ffffff', fontSize: 18, fontWeight: 800 }}>
                Konektor Google Drive — {status.root_folder?.name || status.connected_folder.name}
              </h2>
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'rgba(255,255,255,0.78)' }}>
              Root ID: {status.root_folder?.id || status.connected_folder.id} · 16 folder aktif (+ 99_Arsip_Non_ePabrik) · {status.files.length.toLocaleString('id-ID')} file terindeks
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <span className="badge badge-ok">
                {status.transports.gsheets_cli
                  ? 'Mode Live CLI Terhubung'
                  : status.transports.has_apps_script
                  ? 'Apps Script Bridge Aktif'
                  : status.transports.has_api_key
                  ? 'Drive API v3 Aktif'
                  : 'Mode Langsung HTTPS (Folder Link-Shared Aktif)'}
              </span>
              <a
                href={status.root_folder?.url || status.connected_folder.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
              >
                <ExternalLink size={14} /> Buka Folder Induk (16 Aktif + Arsip)
              </a>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onOpenAiAnalyze && (
              <button
                className="btn btn-outline btn-sm"
                onClick={onOpenAiAnalyze}
                style={{ background: 'rgba(255,215,153,0.22)', color: '#fff7e6', borderColor: 'rgba(255,215,153,0.55)' }}
                title="Analisis seluruh file Google Drive menjadi taksonomi STES & rekomendasi aksi"
              >
                <Sparkles size={14} /> Analisis AI Folder GDrive
              </button>
            )}
            <button
              className="btn btn-outline btn-sm"
              onClick={handleRefreshRootFolder}
              disabled={refreshingRoot}
              style={{ background: 'rgba(255,255,255,0.22)', color: '#ffffff', borderColor: 'rgba(255,255,255,0.45)' }}
            >
              <RefreshCw size={14} /> {refreshingRoot ? 'Memindai 16 Folder...' : 'Pindai 16 Folder Aktif'}
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={handleRefreshFolder}
              disabled={refreshingFolder}
              style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', borderColor: 'rgba(255,255,255,0.34)' }}
            >
              <RefreshCw size={14} /> {refreshingFolder ? 'Memuat Folder...' : 'Refresh 03_Pabrik_Pakan'}
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => handlePush2Way('production')}
              disabled={pushing2Way}
              style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', borderColor: 'rgba(255,255,255,0.34)' }}
              title="Kirim batch terbaru ke Google Sheets via Apps Script Bridge (2-Arah)"
            >
              <Upload size={14} /> {pushing2Way ? 'Mengirim...' : 'Push 2-Arah ke Sheets'}
            </button>
            <button className="btn btn-amber btn-sm" onClick={() => handleSyncSheets('/integrations/gsheets/sync-all')} disabled={syncingSheets}>
              <Cloud size={15} /> {syncingSheets ? 'Menyinkronkan...' : 'Sync Semua 3 Google Sheets'}
            </button>
          </div>
        </div>
      </div>

      {/* Paket Dokumen Teknis Konsep Awal (.xlsx, .pdf, .docx, .md) tersinkron ke 03_Pabrik_Pakan */}
      <TechSpecsPanel />

      {/* Linked Core Spreadsheets */}
      <div className="grid-3">
        {status.spreadsheets.map((ss) => {
          const syncEndpoint =
            ss.key === 'gsheets_sales_id'
              ? '/integrations/gsheets/sync-sales'
              : ss.key === 'gsheets_4w1h_id'
              ? '/integrations/gsheets/sync-4w1h'
              : '/integrations/gsheets/sync';
          return (
            <div key={ss.key} className="card resource-card">
              <div className="resource-card-head">
                <div className="resource-card-icon">
                  <FileSpreadsheet size={16} />
                </div>
                <div className="resource-card-meta">
                  <div className="resource-card-title" title={ss.name}>
                    {ss.name}
                  </div>
                  <p className="resource-card-desc">{ss.role}</p>
                </div>
              </div>
              <div className="resource-card-foot">
                <span className="resource-card-id mono" title={ss.id}>
                  {ss.id.slice(0, 12)}…
                </span>
                <div className="resource-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={syncingSheets}
                    onClick={() => handleSyncSheets(syncEndpoint)}
                  >
                    <RefreshCw size={12} /> Sync
                  </button>
                  <a href={ss.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                    <ExternalLink size={12} /> Buka
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="tabs">
        <button className={`tab-btn ${tab === 'files' ? 'active' : ''}`} onClick={() => setTab('files')}>
          Isi Folder GDrive ({status.files.length})
        </button>
        <button className={`tab-btn ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>
          Impor Manual CSV / TSV
        </button>
        <button className={`tab-btn ${tab === 'config' ? 'active' : ''}`} onClick={() => setTab('config')}>
          Pengaturan Konektor & Apps Script (Docker)
        </button>
        <button className={`tab-btn ${tab === 'logs' ? 'active' : ''}`} onClick={() => setTab('logs')}>
          Riwayat Sync ({status.sync_logs.length})
        </button>
      </div>

      {tab === 'files' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Daftar File Proyek Marten - Pakan Babi KPG (16 Folder Aktif + Arsip)</h3>
              <p className="card-desc">Menampilkan {displayedFiles.length} dari {filteredFiles.length} file cocok. Filter per subfolder atau cari nama dokumen.</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari file (SOP, PoC, Landed Cost)..."
                  style={{ padding: '7px 10px 7px 30px', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 13, width: 220 }}
                />
                <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--ink-muted)' }} />
              </div>
              <select
                value={subfolder}
                onChange={(e) => setSubfolder(e.target.value)}
                style={{ padding: '7px 10px', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 13 }}
              >
                {subfolders.map((sf) => (
                  <option key={sf} value={sf}>{sf === 'ALL' ? 'Semua Folder Aktif (+ Arsip)' : sf}</option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ padding: '7px 10px', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 13 }}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c === 'ALL' ? 'Semua Kategori' : c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Subfolder</th>
                  <th>Nama File</th>
                  <th>Kategori</th>
                  <th className="text-right">Ukuran</th>
                  <th>Diubah</th>
                  <th>Tautan</th>
                </tr>
              </thead>
              <tbody>
                {displayedFiles.map((f) => (
                  <tr key={f.file_id}>
                    <td><span className="badge badge-info">{f.subfolder_code || '03_Pabrik_Pakan'}</span></td>
                    <td style={{ fontWeight: 600, overflowWrap: 'anywhere', wordBreak: 'break-word', maxWidth: 360 }}>{f.name}</td>
                    <td><span className="badge badge-neutral">{f.category}</span></td>
                    <td className="text-right mono" style={{ fontSize: 12 }}>
                      {f.size_bytes > 0 ? `${(f.size_bytes / 1024).toFixed(1)} KB` : '—'}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {(f.modified_time || '').slice(0, 10) || '—'}
                    </td>
                    <td>
                      <a href={f.web_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                        <ExternalLink size={13} /> Buka
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'import' && (
        <form className="card" onSubmit={handleCsvImport}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Upload size={17} color="#173b2d" /> Impor Langsung CSV / Copy-Paste dari Tab `LOG PRODUKSI`
              </h3>
              <p className="card-desc">
                Jika Google Sheets bersifat privat saat berjalan di Docker offline, ekspor tab `LOG PRODUKSI` ke CSV (File → Download → CSV) lalu unggah atau tempel di bawah ini.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Pilih File `.csv` / `.tsv` (opsional)</label>
              <input type="file" accept=".csv,.tsv,.txt" onChange={handleFileUpload} />
            </div>
            <div className="field">
              <label>Atau Tempel Isi CSV / Copy-Paste Baris dari Google Sheets</label>
              <textarea
                rows="8"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="28/09/2026,Malam,Legacy v1,38.40,16.00,24.00,0.80,0.40,0.40,80.00,3.0,80.0,..."
                className="mono"
                style={{ fontSize: 12 }}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={importingCsv || !csvText.trim()}>
                <Upload size={15} /> {importingCsv ? 'Mengimpor...' : 'Impor ke Database Produksi'}
              </button>
            </div>
          </div>
        </form>
      )}

      {tab === 'config' && (
        <div className="grid-2">
          <form className="card" onSubmit={handleSaveConfig}>
            <div className="card-header">
              <div>
                <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Settings size={17} color="#173b2d" /> Konfigurasi ID Folder & Konektor Live
                </h3>
                <p className="card-desc">Terhubung permanen ke folder GDrive & spreadsheet KPG.</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label>Google Drive Folder ID</label>
                <input value={cfgForm.gdrive_folder_id} onChange={(e) => setCfgForm({ ...cfgForm, gdrive_folder_id: e.target.value })} className="mono" />
              </div>
              <div className="field">
                <label>Spreadsheet ID — Kalkulator_Bahan_Pakan_KPG_v3</label>
                <input value={cfgForm.gsheets_kalkulator_id} onChange={(e) => setCfgForm({ ...cfgForm, gsheets_kalkulator_id: e.target.value })} className="mono" />
              </div>
              <div className="field">
                <label>Spreadsheet ID — Laporan penjualan Pakan</label>
                <input value={cfgForm.gsheets_sales_id} onChange={(e) => setCfgForm({ ...cfgForm, gsheets_sales_id: e.target.value })} className="mono" />
              </div>
              <div className="field">
                <label>Google Apps Script Bridge URL (Untuk Folder/Sheet Privat di Docker)</label>
                <input
                  value={cfgForm.gdrive_apps_script_url}
                  onChange={(e) => setCfgForm({ ...cfgForm, gdrive_apps_script_url: e.target.value })}
                  placeholder="https://script.google.com/macros/s/.../exec"
                />
              </div>
              <div className="field">
                <label>Google Drive API Key (Opsional — untuk folder link-shared)</label>
                <input
                  type="password"
                  value={cfgForm.google_api_key}
                  onChange={(e) => setCfgForm({ ...cfgForm, google_api_key: e.target.value })}
                  placeholder={status.transports.has_api_key ? '•••••••• (sudah tersimpan)' : 'AIza...'}
                />
              </div>
              <button type="submit" className="btn btn-primary">Simpan Pengaturan Konektor</button>
            </div>
          </form>

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Bridge Apps Script (1 Menit untuk Docker Laptop)</h3>
                <p className="card-desc">
                  Buka <strong>script.google.com</strong> dengan akun Google KPG, tempel kode ini, klik <strong>Deploy → Web App (Anyone)</strong>, lalu tempel URL-nya di kolom kiri agar Docker di laptop Anda bisa Sync langsung ke folder & spreadsheet privat!
                </p>
              </div>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET);
                  onNotify?.('Kode Apps Script disalin ke clipboard!');
                }}
              >
                <Copy size={13} /> Salin
              </button>
            </div>
            <pre className="wa-preview" style={{ fontSize: 11.5 }}>{APPS_SCRIPT_SNIPPET}</pre>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Riwayat Sinkronisasi Google Drive & Google Sheets</h3>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Sumber</th>
                  <th>Jalur</th>
                  <th className="text-right">Baris</th>
                  <th>Status & Ringkasan</th>
                </tr>
              </thead>
              <tbody>
                {status.sync_logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono" style={{ fontSize: 12 }}>{l.synced_at}</td>
                    <td style={{ fontWeight: 600 }}>{l.source}</td>
                    <td><span className="badge badge-info mono">{l.transport}</span></td>
                    <td className="text-right mono">{l.rows_processed}</td>
                    <td>
                      <span className="badge badge-ok" style={{ marginRight: 6 }}><CheckCircle2 size={12} /> {l.status}</span>
                      <span style={{ fontSize: 12.5 }}>{l.summary}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
