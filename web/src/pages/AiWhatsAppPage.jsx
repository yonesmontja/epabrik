import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Upload,
  CheckCircle2,
  MessageSquareText,
  FileArchive,
  Send,
  SlidersHorizontal,
  ArrowRight,
  RotateCcw,
  Database,
  Image as ImageIcon,
  FolderTree,
  Plus,
  Layers,
  AlertTriangle,
  Film,
  X,
  Calendar,
  User,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  inspectWhatsAppZipClientSide,
  extractZipEntryBytes,
  classifyZipEntry,
  guessMimeType,
  uint8ArrayToBase64,
} from '../utils/smartZipReader';

const MODULE_META = {
  production_logs: { badge: 'badge-ok', navId: 'produksi', navLabel: 'Buka Log Produksi' },
  purchase_requests: { badge: 'badge-warn', navId: 'penjualan', navLabel: 'Buka FORM_PR' },
  pln_outages: { badge: 'badge-danger', navId: 'mesin', navLabel: 'Buka Log PLN' },
  stock_receipts: { badge: 'badge-info', navId: 'stok', navLabel: 'Buka Gudang Stok' },
  sales_transactions: { badge: 'badge-ok', navId: 'penjualan', navLabel: 'Buka Buku Kas' },
  machine_maintenance: { badge: 'badge-warn', navId: 'mesin', navLabel: 'Buka PM Mesin' },
  safety_incidents: { badge: 'badge-danger', navId: 'mesin', navLabel: 'Buka Insiden K3' },
  tasks_4w1h: { badge: 'badge-info', navId: 'tugas', navLabel: 'Buka Papan 4W1H' },
  hr_attendance_notes: { badge: 'badge-warn', navId: 'sdm', navLabel: 'Buka Pemberdayaan SDM' },
  dynamic_records: { badge: 'badge-info', navId: 'dynamic_tab', navLabel: 'Lihat Database Dinamis' },
  media_assets: { badge: 'badge-ok', navId: 'dynamic_tab', navLabel: 'Lihat Galeri Media' },
};

const FIELD_LABELS = {
  prod_date: 'Tanggal Produksi',
  session: 'Sesi',
  variant: 'Varian Pakan',
  output_sak25: 'Hasil Sak 25 kg',
  output_sak50: 'Hasil Sak 50 kg',
  weighed_kg: 'Berat Timbang (kg)',
  jagung_kg: 'Est. Jagung (kg)',
  dedak_kg: 'Est. Dedak (kg)',
  tepung_ikan_kg: 'Est. Tepung Ikan (kg)',
  moisture_dry_pct: 'Kadar Air Kering (%)',
  operator_name: 'Operator',
  outage_date: 'Tanggal Padam',
  start_time: 'Jam Mulai',
  end_time: 'Jam Selesai',
  duration_minutes: 'Durasi Padam (menit)',
  affected_machines: 'Mesin / Area Terdampak',
  reported_by: 'Pelapor',
  req_date: 'Tanggal Pengajuan',
  item_name: 'Nama Barang / Kebutuhan',
  category: 'Kategori',
  quantity: 'Jumlah',
  unit: 'Satuan',
  estimated_cost: 'Estimasi Biaya (Rp)',
  supplier: 'Toko / Pemasok',
  requested_by: 'Pengaju',
  status: 'Status',
  receipt_date: 'Tanggal Masuk',
  material_code: 'Kode Bahan',
  weight_kg: 'Berat Masuk (kg)',
  tx_date: 'Tanggal Transaksi',
  customer_name: 'Pelanggan / Keterangan',
  tx_type: 'Jenis Transaksi',
  sak_25kg: 'Sak 25 kg',
  sak_50kg: 'Sak 50 kg',
  total_amount: 'Nominal (Rp)',
  pic_name: 'PIC',
  machine_code: 'Kode Mesin',
  task_name: 'Tugas Perawatan',
  priority: 'Prioritas',
  phase: 'Fase 4W1H',
  what_task: 'Deskripsi Tugas (WHAT)',
  who_pj: 'PJ',
  who_executor: 'Pelaksana',
  where_loc: 'Lokasi',
  log_date: 'Tanggal Kehadiran',
  member_name: 'Nama Personel',
  shift: 'Shift',
  overtime_hours: 'Lembur (jam)',
  schema_key: 'Kode Skema Dinamis',
  record_date: 'Tanggal Catatan',
  title: 'Judul Catatan',
  summary: 'Ringkasan',
  filename: 'Nama File',
  media_type: 'Jenis Media',
  linked_date: 'Tanggal Media',
  sender: 'Pengirim',
  caption: 'Keterangan Media',
  notes: 'Catatan',
};

const NUMERIC_FIELDS = new Set([
  'output_sak25',
  'output_sak50',
  'weighed_kg',
  'jagung_kg',
  'dedak_kg',
  'tepung_ikan_kg',
  'mineral10_kg',
  'pigmix_kg',
  'lignobond_kg',
  'moisture_dry_pct',
  'moisture_dough_pct',
  'duration_minutes',
  'quantity',
  'estimated_cost',
  'weight_kg',
  'sak_25kg',
  'sak_50kg',
  'total_amount',
  'interval_hours',
  'overtime_hours',
]);

export default function AiWhatsAppPage({ initialTab = 'wa', onNavigate, onNotify }) {
  const [activeTab, setActiveTab] = useState(initialTab);

  // TAB 1: WA Parser state
  const [rawText, setRawText] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [sampleInfo, setSampleInfo] = useState(null);
  const [showLlmSettings, setShowLlmSettings] = useState(false);
  const [aiProvider, setAiProvider] = useState('gemini');
  const [aiApiKey, setAiApiKey] = useState('');
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [commitReport, setCommitReport] = useState(null);
  const [zipProgress, setZipProgress] = useState('');
  const [zipArchiveInfo, setZipArchiveInfo] = useState(null);
  const [uploadingZipMedia, setUploadingZipMedia] = useState(false);

  // TAB 2: Dynamic Schemas & Media Gallery state
  const [schemas, setSchemas] = useState([]);
  const [activeSchemaKey, setActiveSchemaKey] = useState('ALL');
  const [dynRecords, setDynRecords] = useState([]);
  const [mediaItems, setMediaItems] = useState([]);
  const [showNewSchemaModal, setShowNewSchemaModal] = useState(false);
  const [newSchemaForm, setNewSchemaForm] = useState({
    title: '',
    description: '',
    pillar_stes: 'Teknologi',
    fields_csv: 'Kategori, Lokasi, Hasil / Temuan, Tindak Lanjut',
  });
  const [showNewRecordModal, setShowNewRecordModal] = useState(false);
  const [newRecordForm, setNewRecordForm] = useState({
    schema_key: 'aktivitas_harian_pabrik',
    record_date: new Date().toISOString().slice(0, 10),
    title: '',
    summary: '',
    fields: {},
  });
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaTags, setMediaTags] = useState('lapangan,dokumentasi');

  // TAB 3: AI Google Drive Analyzer state
  const [analyzingDrive, setAnalyzingDrive] = useState(false);
  const [driveReport, setDriveReport] = useState(null);
  const [createdTaskIndices, setCreatedTaskIndices] = useState(new Set());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    apiRequest('/ai/wa-sample')
      .then((res) => setSampleInfo(res))
      .catch(() => {});
    loadDynamicAndMedia();
  }, []);

  async function loadDynamicAndMedia(schemaFilter = activeSchemaKey) {
    try {
      const [sRes, rRes, mRes] = await Promise.all([
        apiRequest('/dynamic/schemas'),
        apiRequest(`/dynamic/records?schema_key=${encodeURIComponent(schemaFilter)}`),
        apiRequest('/media'),
      ]);
      setSchemas(sRes.schemas || []);
      setDynRecords(rRes.records || []);
      setMediaItems(mRes.items || []);
    } catch {
      // ignore initial errors
    }
  }

  async function runParse(payload) {
    setParsing(true);
    setCommitReport(null);
    try {
      const res = await apiRequest('/ai/wa-parse', {
        method: 'POST',
        body: {
          ...payload,
          provider: aiProvider,
          api_key: aiApiKey.trim(),
        },
      });
      setResult(res);
      setSelectedIds(new Set((res.candidates || []).map((c) => c.id)));
      onNotify?.(res.summary || 'Analisis AI WhatsApp selesai!');
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setParsing(false);
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedName(`${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
    setZipArchiveInfo(null);
    setZipProgress('');

    if (/\.zip$/i.test(file.name)) {
      setParsing(true);
      try {
        // Smart streaming client-side ZIP extraction: supports 468 MB – 4 GB+ archives
        // without loading the whole file into RAM or hitting 25 MB / 100 MB HTTP limits.
        const inspected = await inspectWhatsAppZipClientSide(file, (msg) => setZipProgress(msg));
        const MAX_SINGLE_MEDIA_BYTES = 12 * 1024 * 1024;
        const uploadableMedia = inspected.mediaEntries.filter(
          (m) => m.uncompressedSize > 0 && m.uncompressedSize <= MAX_SINGLE_MEDIA_BYTES
        );
        const skippedLargeMedia = inspected.mediaEntries.filter(
          (m) => m.uncompressedSize > MAX_SINGLE_MEDIA_BYTES
        );

        setZipArchiveInfo({
          file,
          filename: file.name,
          sizeMb: (file.size / (1024 * 1024)).toFixed(1),
          totalEntries: inspected.totalEntries,
          chatFilename: inspected.chatFilename,
          photoCount: inspected.photoCount,
          videoCount: inspected.videoCount,
          docCount: inspected.docCount,
          uploadableMedia,
          skippedLargeCount: skippedLargeMedia.length,
          uploadedCount: 0,
        });

        if (!inspected.chatText.trim()) {
          setParsing(false);
          setZipProgress('');
          onNotify?.(
            `Arsip ZIP terbaca (${inspected.totalEntries} file, ${inspected.photoCount} foto, ${inspected.videoCount} video), namun tidak ditemukan file teks chat (.txt/.md) di dalamnya.`,
            true
          );
          return;
        }

        // Keep chat text safely under server/proxy JSON limit (~8 MB max of latest lines)
        let textToParse = inspected.chatText;
        let truncatedNote = '';
        if (textToParse.length > 8_000_000) {
          textToParse = textToParse.slice(-8_000_000);
          truncatedNote = ' (8 MB pesan terbaru)';
        }

        setRawText(textToParse.length > 250_000 ? textToParse.slice(-250_000) : textToParse);
        setZipProgress(`Mengirim teks chat "${inspected.chatFilename}" ke Engine AI...`);
        await runParse({
          raw_text: textToParse,
          filename: `${file.name} → ${inspected.chatFilename}${truncatedNote}`,
        });
        setZipProgress('');
      } catch (err) {
        setParsing(false);
        setZipProgress('');
        onNotify?.(`Gagal membaca file ZIP: ${err.message}`, true);
      }
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const txt = String(reader.result || '');
        setRawText(txt);
        runParse({ raw_text: txt, filename: file.name });
      };
      reader.readAsText(file, 'utf-8');
    }
    e.target.value = '';
  }

  async function handleUploadMediaFromZip(maxItems = 25) {
    if (!zipArchiveInfo?.file || !zipArchiveInfo.uploadableMedia?.length) return;
    setUploadingZipMedia(true);
    const list = zipArchiveInfo.uploadableMedia.slice(0, maxItems);
    let okCount = 0;
    try {
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        setZipProgress(`Mengunggah media ${i + 1}/${list.length}: ${entry.baseName}...`);
        const bytes = await extractZipEntryBytes(zipArchiveInfo.file, entry);
        const b64 = uint8ArrayToBase64(bytes);
        const mime = guessMimeType(entry.baseName);
        await apiRequest('/media/upload', {
          method: 'POST',
          body: {
            filename: entry.baseName,
            mime_type: mime,
            file_base64: `data:${mime};base64,${b64}`,
            caption: `Ekstrak dari ${zipArchiveInfo.filename} (${classifyZipEntry(entry)})`,
            tags: 'whatsapp,zip-import',
          },
        });
        okCount += 1;
      }
      setZipArchiveInfo((prev) => (prev ? { ...prev, uploadedCount: okCount } : prev));
      onNotify?.(`${okCount} media dari arsip ZIP berhasil diunggah ke Galeri Media!`);
      loadDynamicAndMedia(activeSchemaKey);
    } catch (err) {
      onNotify?.(`Berhasil ${okCount}/${list.length} media. Terhenti: ${err.message}`, true);
    } finally {
      setUploadingZipMedia(false);
      setZipProgress('');
    }
  }

  function handleLoadSample() {
    const txt = sampleInfo?.sample_text || '';
    if (!txt) return;
    setRawText(txt);
    setUploadedName('Contoh Chat Operasional Theo Nabire (03–05 Des 2026)');
    runParse({ raw_text: txt, filename: 'Theo_Timika_Sample.txt' });
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function updateCandidateField(candId, fieldKey, newValue, isDynamicSubfield = false) {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        candidates: prev.candidates.map((c) => {
          if (c.id !== candId) return c;
          if (isDynamicSubfield) {
            return {
              ...c,
              data: {
                ...c.data,
                fields: { ...(c.data.fields || {}), [fieldKey]: newValue },
              },
            };
          }
          const val = NUMERIC_FIELDS.has(fieldKey)
            ? newValue === ''
              ? ''
              : Number(newValue)
            : newValue;
          return { ...c, data: { ...c.data, [fieldKey]: val } };
        }),
      };
    });
  }

  async function handleCommitSelected() {
    if (!result?.candidates?.length) return;
    const chosen = result.candidates.filter((c) => selectedIds.has(c.id));
    if (!chosen.length) {
      onNotify?.('Centang minimal 1 data hasil terjemahan AI terlebih dahulu.', true);
      return;
    }
    setCommitting(true);
    try {
      const outcome = await apiRequest('/ai/wa-commit', {
        method: 'POST',
        body: { candidates: chosen },
      });
      setCommitReport(outcome);
      loadDynamicAndMedia(activeSchemaKey);
      onNotify?.(
        `Berhasil menyimpan ${outcome.committed} dari ${chosen.length} data (termasuk skema dinamis & media jika terpilih)!`,
        outcome.failed > 0
      );
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setCommitting(false);
    }
  }

  async function handleCreateSchema(e) {
    e.preventDefault();
    const fields = newSchemaForm.fields_csv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label) => ({
        key: label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        label,
        type: 'text',
      }));
    try {
      const res = await apiRequest('/dynamic/schemas', {
        method: 'POST',
        body: {
          title: newSchemaForm.title,
          description: newSchemaForm.description,
          pillar_stes: newSchemaForm.pillar_stes,
          fields,
        },
      });
      onNotify?.(`Skema dinamis "${res.schema.title}" berhasil dibuat!`);
      setShowNewSchemaModal(false);
      setNewSchemaForm({ title: '', description: '', pillar_stes: 'Teknologi', fields_csv: 'Kategori, Lokasi, Hasil / Temuan, Tindak Lanjut' });
      loadDynamicAndMedia(activeSchemaKey);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreateDynamicRecord(e) {
    e.preventDefault();
    try {
      await apiRequest('/dynamic/records', {
        method: 'POST',
        body: newRecordForm,
      });
      onNotify?.('Catatan dinamis berhasil disimpan!');
      setShowNewRecordModal(false);
      setNewRecordForm({
        schema_key: schemas[0]?.schema_key || 'aktivitas_harian_pabrik',
        record_date: new Date().toISOString().slice(0, 10),
        title: '',
        summary: '',
        fields: {},
      });
      loadDynamicAndMedia(activeSchemaKey);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  function handleDirectMediaUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiRequest('/media/upload', {
          method: 'POST',
          body: {
            filename: file.name,
            mime_type: file.type,
            file_base64: String(reader.result || ''),
            caption: mediaCaption || `Dokumentasi lapangan (${file.name})`,
            tags: mediaTags || 'lapangan',
          },
        });
        onNotify?.(`Media "${file.name}" berhasil diunggah ke Galeri ePabrik!`);
        setMediaCaption('');
        loadDynamicAndMedia(activeSchemaKey);
      } catch (err) {
        onNotify?.(err.message, true);
      } finally {
        setUploadingMedia(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleAnalyzeGDrive() {
    setAnalyzingDrive(true);
    try {
      const res = await apiRequest('/ai/gdrive-analyze', {
        method: 'POST',
        body: { provider: aiProvider, api_key: aiApiKey.trim() },
      });
      setDriveReport(res);
      setCreatedTaskIndices(new Set());
      onNotify?.(`Analisis AI selesai atas ${res.total_files} file Google Drive!`);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setAnalyzingDrive(false);
    }
  }

  async function handleConvertRecommendationToTask(rec, idx) {
    if (!rec.suggested_task) return;
    try {
      const res = await apiRequest('/tasks', {
        method: 'POST',
        body: rec.suggested_task,
      });
      setCreatedTaskIndices((prev) => new Set([...prev, idx]));
      onNotify?.(`Rekomendasi diubah menjadi Tugas 4W1H #${res.task.task_no}!`);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  const activeSchemaObj = schemas.find((s) => s.schema_key === newRecordForm.schema_key);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Hero */}
      <div
        className="card"
        style={{
          borderLeft: '4px solid var(--brand-forest)',
          background: 'linear-gradient(135deg, rgba(27, 77, 62, 0.08), rgba(217, 119, 6, 0.06))',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Sparkles size={20} style={{ color: 'var(--brand-forest)' }} />
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                AI Hub ePabrik — WhatsApp Dinamis, Galeri Media & Analisis Folder GDrive
              </h2>
            </div>
            <div className="muted" style={{ fontSize: '0.88rem', maxWidth: 860 }}>
              Terjemahkan chat & media WA (<code>.zip</code>/<code>.txt</code>) secara <strong>dinamis & adaptif</strong> (otomatis mengusulkan struktur pencatatan baru jika data tidak muat pada tabel baku), kelola bukti foto/video lapangan, serta analisis seluruh file di Google Drive <code>03_Pabrik_Pakan</code> menjadi taksonomi & rekomendasi berdampak proses.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowLlmSettings((v) => !v)}
          >
            <SlidersHorizontal size={15} /> Engine AI ({aiApiKey ? aiProvider.toUpperCase() : 'Offline + Dinamis'})
          </button>
        </div>

        {showLlmSettings && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
            }}
          >
            <div className="form-group">
              <label>Provider LLM Opsional</label>
              <select value={aiProvider} onChange={(e) => setAiProvider(e.target.value)}>
                <option value="gemini">Google Gemini (gemini-2.0-flash)</option>
                <option value="openai">OpenAI (gpt-4o-mini)</option>
              </select>
            </div>
            <div className="form-group">
              <label>API Key Opsional (kosongkan = Mode Offline NLP Dinamis 100% gratis)</label>
              <input
                type="password"
                placeholder="AIza... atau sk-..."
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3-Tab Hub Navigation */}
      <div className="tabs">
        <button type="button" className={`tab-btn ${activeTab === 'wa' ? 'active' : ''}`} onClick={() => setActiveTab('wa')}>
          <MessageSquareText size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          1. Terjemahkan WA & Media (.zip/.txt)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'dynamic' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('dynamic');
            loadDynamicAndMedia(activeSchemaKey);
          }}
        >
          <Database size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          2. Database Dinamis ({schemas.length}) & Galeri Media ({mediaItems.length})
        </button>
        <button type="button" className={`tab-btn ${activeTab === 'gdrive_ai' ? 'active' : ''}`} onClick={() => setActiveTab('gdrive_ai')}>
          <FolderTree size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          3. Analisis AI Folder GDrive
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: DYNAMIC WHATSAPP + MEDIA PARSER                            */}
      {/* ================================================================= */}
      {activeTab === 'wa' && (
        <>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageSquareText size={18} style={{ color: 'var(--brand-forest)' }} />
                <strong>Input Pesan / Ekspor WhatsApp (Chat + Foto/Video)</strong>
                {uploadedName && <span className="badge badge-info">{uploadedName}</span>}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLoadSample} disabled={parsing}>
                  <FileArchive size={14} /> Muat Contoh Chat Theo + SDM + Dinamis
                </button>
                <label className="btn btn-amber btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                  <Upload size={14} /> Unggah .ZIP (Hingga 2 GB+) / .TXT
                  <input
                    type="file"
                    accept=".zip,.txt,.md"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                    disabled={parsing || uploadingZipMedia}
                  />
                </label>
              </div>
            </div>

            {zipProgress && (
              <div
                style={{
                  marginBottom: 10,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'var(--status-info-bg)',
                  border: '1px solid rgba(3, 105, 161, 0.2)',
                  color: 'var(--status-info)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                ⏳ {zipProgress}
              </div>
            )}

            {zipArchiveInfo && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '12px 14px',
                  borderRadius: 11,
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: '0.83rem', minWidth: 220, flex: 1 }}>
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>
                    <FileArchive size={14} style={{ display: 'inline', marginRight: 6, verticalAlign: -2 }} />
                    Arsip Besar Terbaca Lokal di Browser ({zipArchiveInfo.sizeMb} MB · {zipArchiveInfo.totalEntries} file)
                  </div>
                  <div className="muted">
                    Teks chat: <strong>{zipArchiveInfo.chatFilename || '—'}</strong> · Media terdeteksi:{' '}
                    <strong>{zipArchiveInfo.photoCount} foto</strong>, <strong>{zipArchiveInfo.videoCount} video</strong>,{' '}
                    <strong>{zipArchiveInfo.docCount} PDF</strong>
                    {zipArchiveInfo.skippedLargeCount > 0
                      ? ` (${zipArchiveInfo.skippedLargeCount} video/file >12 MB dilewati otomatis agar aman dari batas upload server/Cloudflare).`
                      : '.'}
                  </div>
                </div>
                {zipArchiveInfo.uploadableMedia.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={uploadingZipMedia || parsing}
                    onClick={() => handleUploadMediaFromZip(25)}
                  >
                    <Upload size={13} />{' '}
                    {uploadingZipMedia
                      ? 'Mengunggah Media...'
                      : zipArchiveInfo.uploadedCount > 0
                        ? `Terunggah (${zipArchiveInfo.uploadedCount} Media)`
                        : `Unggah Foto/PDF Aman (${Math.min(25, zipArchiveInfo.uploadableMedia.length)} dari ${zipArchiveInfo.uploadableMedia.length})`}
                  </button>
                )}
              </div>
            )}

            <textarea
              rows={7}
              placeholder="Tempelkan chat WhatsApp grup/pribadi (laporan produksi, aktivitas harian, kehadiran tim, temuan/diskusi lapangan, gangguan PLN, atau unggah .zip ekspor WA beserta foto/videonya)..."
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              style={{
                width: '100%',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '0.84rem',
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                resize: 'vertical',
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                Cakupan: 8 tabel baku + Kehadiran SDM + <strong>Skema Dinamis (otomatis diusulkan AI)</strong> + Ekstrak Foto/Video <code>.zip</code>.
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {result && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setRawText('');
                      setUploadedName('');
                      setResult(null);
                      setCommitReport(null);
                    }}
                  >
                    <RotateCcw size={14} /> Reset
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={parsing || !rawText.trim()}
                  onClick={() => runParse({ raw_text: rawText, filename: uploadedName || 'paste_wa.txt' })}
                >
                  <Sparkles size={16} /> {parsing ? 'Menganalisis Pesan...' : 'Analisis & Terjemahkan Dinamis'}
                </button>
              </div>
            </div>
          </div>

          {/* Recommended Dynamic Schemas Banner */}
          {result?.recommended_schemas?.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid var(--brand-amber)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Layers size={18} style={{ color: 'var(--brand-amber)' }} />
                <strong>Rekomendasi Struktur Pencatatan Dinamis oleh AI ({result.recommended_schemas.length} Skema)</strong>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                {result.recommended_schemas.map((rs) => (
                  <div
                    key={rs.schema_key}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-muted)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <strong style={{ fontSize: '0.9rem' }}>{rs.title}</strong>
                      <span className={`badge ${rs.exists_in_db ? 'badge-info' : 'badge-warn'}`}>
                        {rs.exists_in_db ? 'Skema Tersedia' : 'USULAN BARU'}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 6 }}>
                      Pilar STES: <strong>{rs.pillar_stes}</strong> · {rs.source_reason}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {(rs.fields || []).map((f) => (
                        <span key={f.key} className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                          {f.label}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Omitted Media Alert */}
          {result?.media_omitted_count > 0 && result?.media_extracted_count === 0 && (
            <div className="card" style={{ borderLeft: '4px solid #d97706', padding: '12px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
                  <AlertTriangle size={17} style={{ color: '#d97706', flexShrink: 0 }} />
                  <span>
                    Terdeteksi <strong>{result.media_omitted_count} referensi foto/video tidak disertakan</strong> (<code>&lt;gambar/video tidak disertakan&gt;</code>). Ekspor ulang WA dengan memilih <strong>"Lampirkan Media"</strong> (.zip) atau unggah foto/videonya langsung di Tab 2.
                  </span>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('dynamic')}>
                  <ImageIcon size={14} /> Buka Galeri Media
                </button>
              </div>
            </div>
          )}

          {/* Parsed Candidates */}
          {result && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.04rem' }}>
                    Hasil Terjemahan AI ({result.candidates?.length || 0} Entitas Terdeteksi)
                  </h3>
                  <div className="muted" style={{ fontSize: '0.84rem', marginTop: 2 }}>
                    {result.summary} · Engine: <strong>{result.engine}</strong>
                  </div>
                </div>
                {result.candidates?.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={committing || selectedIds.size === 0}
                    onClick={handleCommitSelected}
                  >
                    <Send size={15} /> {committing ? 'Menyimpan...' : `Simpan ${selectedIds.size} Data Terpilih`}
                  </button>
                )}
              </div>

              {commitReport && (
                <div
                  style={{
                    marginBottom: 14,
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(22, 163, 74, 0.1)',
                    border: '1px solid rgba(22, 163, 74, 0.35)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, marginBottom: 6 }}>
                    <CheckCircle2 size={17} style={{ color: '#16a34a' }} />
                    <span>{commitReport.committed} data berhasil masuk ke database ePabrik (gagal: {commitReport.failed}).</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {commitReport.results.map((r) => {
                      const meta = MODULE_META[r.target_table];
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            if (meta?.navId === 'dynamic_tab') setActiveTab('dynamic');
                            else if (meta?.navId) onNavigate?.(meta.navId);
                          }}
                        >
                          {r.ok ? '✓' : '✕'} {r.label || r.error} <ArrowRight size={13} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(result.candidates || []).map((cand) => {
                  const checked = selectedIds.has(cand.id);
                  const meta = MODULE_META[cand.target_table] || { badge: 'badge-info' };
                  const isDynamic = cand.target_table === 'dynamic_records';
                  const isMedia = cand.target_table === 'media_assets';
                  const editableKeys = Object.keys(cand.data || {}).filter(
                    (k) => !['fields', 'media', 'source_type', 'source_ref', 'stored_name', 'public_url', 'mime_type', 'size_bytes', 'source_channel'].includes(k)
                  );
                  const dynFields = isDynamic && cand.data?.fields ? Object.entries(cand.data.fields) : [];

                  return (
                    <div
                      key={cand.id}
                      style={{
                        border: `1.5px solid ${checked ? 'var(--brand-forest)' : 'var(--border-subtle)'}`,
                        borderRadius: 12,
                        padding: 14,
                        opacity: checked ? 1 : 0.62,
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 600 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelect(cand.id)}
                            style={{ width: 17, height: 17 }}
                          />
                          <span className={`badge ${meta.badge}`}>{cand.target_label}</span>
                          {cand.recommended_schema && !cand.recommended_schema.exists_in_db && (
                            <span className="badge badge-warn">Buat Skema Baru Otomatis</span>
                          )}
                          <span className="muted" style={{ fontSize: '0.82rem', fontWeight: 400 }}>
                            {cand.source_date} · {cand.source_sender}
                          </span>
                        </label>
                        <span className="badge badge-info">Keyakinan {Math.round((cand.confidence || 0.9) * 100)}%</span>
                      </div>

                      <div
                        style={{
                          fontSize: '0.82rem',
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-muted)',
                          marginBottom: 10,
                        }}
                      >
                        <div className="muted" style={{ fontStyle: 'italic' }}>"{cand.source_quote}"</div>
                        <div style={{ marginTop: 4 }}><strong>Analisis AI:</strong> {cand.reasoning}</div>
                      </div>

                      {isMedia && cand.data?.public_url && (
                        <div style={{ marginBottom: 10 }}>
                          {cand.data.media_type === 'photo' ? (
                            <img src={cand.data.public_url} alt={cand.data.filename} style={{ maxHeight: 160, borderRadius: 8 }} />
                          ) : cand.data.media_type === 'video' ? (
                            <video src={cand.data.public_url} controls style={{ maxHeight: 180, borderRadius: 8 }} />
                          ) : null}
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
                        {editableKeys.map((k) => (
                          <div className="form-group" key={k} style={{ margin: 0 }}>
                            <label style={{ fontSize: '0.75rem' }}>{FIELD_LABELS[k] || k}</label>
                            <input
                              type={NUMERIC_FIELDS.has(k) ? 'number' : 'text'}
                              step={NUMERIC_FIELDS.has(k) ? 'any' : undefined}
                              value={cand.data[k] ?? ''}
                              onChange={(e) => updateCandidateField(cand.id, k, e.target.value, false)}
                              style={{ padding: '6px 8px', fontSize: '0.84rem' }}
                            />
                          </div>
                        ))}
                        {dynFields.map(([fk, fv]) => (
                          <div className="form-group" key={`dyn-${fk}`} style={{ margin: 0 }}>
                            <label style={{ fontSize: '0.75rem', color: 'var(--brand-forest)' }}>
                              [Dinamis] {fk.replace(/_/g, ' ')}
                            </label>
                            <input
                              type="text"
                              value={fv ?? ''}
                              onChange={(e) => updateCandidateField(cand.id, fk, e.target.value, true)}
                              style={{ padding: '6px 8px', fontSize: '0.84rem' }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: DYNAMIC DATABASE & MEDIA GALLERY                           */}
      {/* ================================================================= */}
      {activeTab === 'dynamic' && (
        <>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.02rem' }}>Database Pencatatan Dinamis (Schema-Evolving)</h3>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Skema ini bertambah secara otomatis dari temuan WA maupun dapat Anda buat langsung untuk kebutuhan lapangan baru.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowNewSchemaModal(true)}>
                  <Plus size={14} /> Buat Skema Baru
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const targetKey = activeSchemaKey !== 'ALL' ? activeSchemaKey : schemas[0]?.schema_key || 'aktivitas_harian_pabrik';
                    setNewRecordForm((prev) => ({ ...prev, schema_key: targetKey, fields: {} }));
                    setShowNewRecordModal(true);
                  }}
                >
                  <Plus size={14} /> Tambah Catatan
                </button>
              </div>
            </div>

            {/* Schema Filter Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`btn btn-sm ${activeSchemaKey === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setActiveSchemaKey('ALL');
                  loadDynamicAndMedia('ALL');
                }}
              >
                Semua Skema ({dynRecords.length})
              </button>
              {schemas.map((s) => (
                <button
                  key={s.schema_key}
                  type="button"
                  className={`btn btn-sm ${activeSchemaKey === s.schema_key ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setActiveSchemaKey(s.schema_key);
                    loadDynamicAndMedia(s.schema_key);
                  }}
                >
                  {s.title} ({s.record_count})
                </button>
              ))}
            </div>

            {/* Dynamic Records Grid */}
            <div className="dyn-records-grid">
              {dynRecords.map((r) => {
                const sc = schemas.find((s) => s.schema_key === r.schema_key);
                const entries = Object.entries(r.data || {}).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
                return (
                  <article key={r.id} className="dyn-record-card">
                    <div className="dyn-record-head">
                      <span className="badge badge-info dyn-record-badge" title={sc?.title || r.schema_key}>
                        {sc?.title || r.schema_key}
                      </span>
                      <span className="dyn-record-date mono">
                        <Calendar size={12} />
                        {r.record_date || '—'}
                      </span>
                    </div>

                    <h4 className="dyn-record-title">{r.title}</h4>

                    {r.summary && <p className="dyn-record-summary">{r.summary}</p>}

                    {entries.length > 0 && (
                      <dl className="dyn-record-kv">
                        {entries.map(([k, v]) => (
                          <div key={k} className="dyn-record-kv-row">
                            <dt>{k.replace(/_/g, ' ')}</dt>
                            <dd>{String(v)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    <footer className="dyn-record-foot">
                      <span className="dyn-record-source" title={r.source_ref || r.source_type}>
                        Sumber: {r.source_ref || r.source_type}
                      </span>
                      <span className="dyn-record-author">
                        <User size={11} /> {r.created_by}
                      </span>
                    </footer>
                  </article>
                );
              })}
              {!dynRecords.length && (
                <div className="dyn-records-empty muted">
                  Belum ada catatan pada skema ini. Coba terjemahkan chat WA di Tab 1 atau klik "+ Tambah Catatan".
                </div>
              )}
            </div>
          </div>

          {/* Media Gallery Card */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.02rem' }}>
                  <ImageIcon size={17} style={{ marginRight: 6, verticalAlign: -3 }} />
                  Galeri Foto & Video Operasional Lapangan ({mediaItems.length})
                </h3>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Bukti visual dari ekspor <code>.zip</code> WhatsApp atau unggahan langsung (foto kondisi mesin, nota belanja, sampel pelet, video uji coba).
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  placeholder="Keterangan foto/video..."
                  value={mediaCaption}
                  onChange={(e) => setMediaCaption(e.target.value)}
                  style={{ padding: '7px 11px', borderRadius: 9, border: '1px solid var(--border-strong)', fontSize: '0.84rem' }}
                />
                <label className="btn btn-amber btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                  <Upload size={14} /> {uploadingMedia ? 'Mengunggah...' : 'Unggah Foto / Video'}
                  <input
                    type="file"
                    accept="image/*,video/*,.pdf"
                    style={{ display: 'none' }}
                    onChange={handleDirectMediaUpload}
                    disabled={uploadingMedia}
                  />
                </label>
              </div>
            </div>

            {mediaItems.length === 0 ? (
              <div className="muted" style={{ padding: 20, textAlign: 'center', border: '1px dashed var(--border-strong)', borderRadius: 12 }}>
                Belum ada foto/video tersimpan. Unggah foto/video langsung di atas atau impor file <code>.zip</code> ekspor WhatsApp (dengan opsi "Lampirkan Media").
              </div>
            ) : (
              <div className="media-gallery-grid">
                {mediaItems.map((m) => (
                  <div key={m.id} className="media-gallery-card">
                    <div className="media-gallery-thumb">
                      {m.media_type === 'photo' ? (
                        <img src={m.public_url} alt={m.filename} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : m.media_type === 'video' ? (
                        <video src={m.public_url} controls style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <Film size={32} className="muted" />
                      )}
                    </div>
                    <div className="media-gallery-body">
                      <div className="dyn-record-head" style={{ marginBottom: 6 }}>
                        <span className="badge badge-info">{m.media_type}</span>
                        <span className="dyn-record-date mono">{m.linked_date || '—'}</span>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', overflowWrap: 'anywhere' }}>{m.filename}</div>
                      {m.caption && <div className="muted" style={{ fontSize: '0.77rem', marginTop: 4, overflowWrap: 'anywhere' }}>{m.caption}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 3: AI GOOGLE DRIVE FOLDER ANALYZER                            */}
      {/* ================================================================= */}
      {activeTab === 'gdrive_ai' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Analisis AI Folder Google Drive — 03_Pabrik_Pakan</h3>
                <div className="muted" style={{ fontSize: '0.85rem', marginTop: 3 }}>
                  AI memindai seluruh file yang sudah terindeks di Google Drive, mengorganisasinya ke dalam taksonomi 7 klaster STES, mendeteksi duplikasi versi (<em>version sprawl</em>), dan mengaitkannya dengan KPI pabrik live (yield, stok, PLN, PM mesin, SDM).
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAnalyzeGDrive}
                disabled={analyzingDrive}
              >
                <Sparkles size={16} /> {analyzingDrive ? 'Menganalisis Folder GDrive...' : 'Jalankan Analisis AI Folder GDrive'}
              </button>
            </div>
          </div>

          {driveReport && (
            <>
              {/* Executive Synthesis + KPIs */}
              <div className="card" style={{ borderLeft: '4px solid var(--brand-forest)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong>Ringkasan Eksekutif AI ({driveReport.total_files} File Dianalisis)</strong>
                  <span className="badge badge-info">Engine: {driveReport.engine}</span>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.9rem', lineHeight: 1.55 }}>{driveReport.executive_summary}</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-muted)' }}>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>Google Sheets / Excel</div>
                    <strong style={{ fontSize: '1.1rem' }}>
                      {(driveReport.mime_stats?.spreadsheets || 0) + (driveReport.mime_stats?.excel || 0)}
                    </strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-muted)' }}>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>PDF & Dokumen</div>
                    <strong style={{ fontSize: '1.1rem' }}>
                      {(driveReport.mime_stats?.pdfs || 0) + (driveReport.mime_stats?.docs || 0)}
                    </strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-muted)' }}>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>Duplikasi Versi</div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--brand-amber)' }}>
                      {driveReport.version_sprawl?.length || 0} Kelompok
                    </strong>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-muted)' }}>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>Rekomendasi Proses</div>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--brand-forest)' }}>
                      {driveReport.recommendations?.length || 0} Aksi
                    </strong>
                  </div>
                </div>
                <div style={{ fontSize: '0.8rem', padding: 10, borderRadius: 8, background: 'var(--bg-muted)' }}>
                  <div><strong>Standar Penamaan:</strong> <code>{driveReport.organization_blueprint?.naming_standard}</code></div>
                  <div><strong>Aturan Kanonik:</strong> {driveReport.organization_blueprint?.canonical_rule}</div>
                  <div><strong>Aturan Bukti Visual:</strong> {driveReport.organization_blueprint?.evidence_rule}</div>
                </div>
              </div>

              {/* Actionable Process-Impact Recommendations (1-click to 4W1H) */}
              <div className="card">
                <h3 style={{ marginTop: 0, fontSize: '1rem' }}>
                  Rekomendasi Berdampak Proses Operasional (Konversi 1-Klik ke Papan 4W1H)
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(driveReport.recommendations || []).map((rec, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 260 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                          <span className={`badge ${rec.priority === 'Tinggi' ? 'badge-danger' : 'badge-warn'}`}>
                            Prioritas {rec.priority}
                          </span>
                          <span className="badge badge-info">Pilar {rec.pillar_stes}</span>
                          <strong>{rec.title}</strong>
                        </div>
                        <div className="muted" style={{ fontSize: '0.84rem' }}>{rec.impact}</div>
                        <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                          <strong>Aksi Disarankan:</strong> {rec.action}
                        </div>
                      </div>
                      {rec.suggested_task && (
                        <button
                          type="button"
                          className={`btn btn-sm ${createdTaskIndices.has(idx) ? 'btn-outline' : 'btn-primary'}`}
                          disabled={createdTaskIndices.has(idx)}
                          onClick={() => handleConvertRecommendationToTask(rec, idx)}
                        >
                          {createdTaskIndices.has(idx) ? (
                            <>
                              <CheckCircle2 size={14} /> Masuk 4W1H
                            </>
                          ) : (
                            <>
                              <Plus size={14} /> Jadikan Tugas 4W1H
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Taxonomy Organization */}
              <div className="card">
                <h3 style={{ marginTop: 0, fontSize: '1rem' }}>
                  Rekomendasi Organisasi Struktur Folder (Taksonomi STES — {driveReport.taxonomy?.length || 0} Klaster)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 12 }}>
                  {(driveReport.taxonomy || []).map((t) => (
                    <div key={t.folder_code} className="sub-box-card">
                      <div className="sub-box-head">
                        <strong className="sub-box-title" title={t.folder_code}>{t.folder_code}</strong>
                        <span className="badge badge-ok" style={{ flexShrink: 0 }}>{t.file_count} file</span>
                      </div>
                      <div style={{ marginBottom: 6 }}>
                        <span className="badge badge-info" style={{ fontSize: '0.72rem' }}>Pilar {t.pillar_stes}</span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 8, overflowWrap: 'break-word' }}>{t.purpose}</div>
                      {t.key_files?.length > 0 && (
                        <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.77rem' }}>
                          {t.key_files.slice(0, 4).map((kf, kIdx) => (
                            <li key={kIdx} style={{ marginBottom: 3, overflowWrap: 'anywhere', wordBreak: 'break-word' }} title={kf.name}>
                              {kf.name}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Version Sprawl Table */}
              {driveReport.version_sprawl?.length > 0 && (
                <div className="card">
                  <h3 style={{ marginTop: 0, fontSize: '1rem' }}>
                    Deteksi Duplikasi Versi (Single Source of Truth vs Kandidat Arsip)
                  </h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Kelompok Dokumen</th>
                          <th>Jumlah Versi</th>
                          <th>File Kanonik (Aktif)</th>
                          <th>Kandidat Dipindahkan ke 99_Arsip_Lama</th>
                        </tr>
                      </thead>
                      <tbody>
                        {driveReport.version_sprawl.map((v, idx) => (
                          <tr key={idx}>
                            <td><strong>{v.stem}</strong></td>
                            <td><span className="badge badge-warn">{v.total_versions} file</span></td>
                            <td style={{ color: 'var(--brand-forest)', fontWeight: 600 }}>{v.canonical_file?.name}</td>
                            <td style={{ fontSize: '0.8rem' }}>
                              {(v.archive_candidates || []).map((a) => a.name).join(', ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODAL: CREATE NEW DYNAMIC SCHEMA */}
      {showNewSchemaModal && (
        <div className="modal-backdrop" onClick={() => setShowNewSchemaModal(false)}>
          <form className="modal-card" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()} onSubmit={handleCreateSchema}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Buat Skema Pencatatan Dinamis Baru</h3>
                <p className="card-desc">Bentuk tabel pencatatan fleksibel baru untuk data lapangan non-standar.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNewSchemaModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="field">
                <label>Nama Skema *</label>
                <input
                  placeholder="Mis. Evaluasi Uji Coba Pakan di Kandang"
                  value={newSchemaForm.title}
                  onChange={(e) => setNewSchemaForm({ ...newSchemaForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Pilar STES</label>
                <select
                  value={newSchemaForm.pillar_stes}
                  onChange={(e) => setNewSchemaForm({ ...newSchemaForm, pillar_stes: e.target.value })}
                >
                  <option value="Sains">Sains</option>
                  <option value="Teknologi">Teknologi</option>
                  <option value="Entrepreneurship">Entrepreneurship</option>
                  <option value="Sosial">Sosial</option>
                </select>
              </div>
              <div className="field">
                <label>Deskripsi</label>
                <textarea
                  rows={2}
                  value={newSchemaForm.description}
                  onChange={(e) => setNewSchemaForm({ ...newSchemaForm, description: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Daftar Kolom (pisahkan dengan koma)</label>
                <input
                  value={newSchemaForm.fields_csv}
                  onChange={(e) => setNewSchemaForm({ ...newSchemaForm, fields_csv: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowNewSchemaModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Skema</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD DYNAMIC RECORD */}
      {showNewRecordModal && (
        <div className="modal-backdrop" onClick={() => setShowNewRecordModal(false)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleCreateDynamicRecord}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Tambah Catatan Dinamis</h3>
                <p className="card-desc">Input catatan terstruktur pada skema dinamis terpilih.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNewRecordModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Pilih Skema</label>
                  <select
                    value={newRecordForm.schema_key}
                    onChange={(e) => setNewRecordForm({ ...newRecordForm, schema_key: e.target.value, fields: {} })}
                  >
                    {schemas.map((s) => (
                      <option key={s.schema_key} value={s.schema_key}>{s.title}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tanggal *</label>
                  <input
                    type="date"
                    value={newRecordForm.record_date}
                    onChange={(e) => setNewRecordForm({ ...newRecordForm, record_date: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label>Judul Catatan *</label>
                <input
                  value={newRecordForm.title}
                  onChange={(e) => setNewRecordForm({ ...newRecordForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Ringkasan</label>
                <textarea
                  rows={2}
                  value={newRecordForm.summary}
                  onChange={(e) => setNewRecordForm({ ...newRecordForm, summary: e.target.value })}
                />
              </div>
              {(activeSchemaObj?.fields || []).map((f) => (
                <div className="field" key={f.key}>
                  <label>{f.label}</label>
                  <input
                    value={newRecordForm.fields[f.key] || ''}
                    onChange={(e) =>
                      setNewRecordForm({
                        ...newRecordForm,
                        fields: { ...newRecordForm.fields, [f.key]: e.target.value },
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowNewRecordModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Catatan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
