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
} from 'lucide-react';
import { apiRequest } from '../api/client';

const MODULE_META = {
  production_logs: { badge: 'badge-ok', navId: 'produksi', navLabel: 'Buka Log Produksi' },
  purchase_requests: { badge: 'badge-warn', navId: 'penjualan', navLabel: 'Buka FORM_PR' },
  pln_outages: { badge: 'badge-danger', navId: 'mesin', navLabel: 'Buka Log PLN' },
  stock_receipts: { badge: 'badge-info', navId: 'stok', navLabel: 'Buka Gudang Stok' },
  sales_transactions: { badge: 'badge-ok', navId: 'penjualan', navLabel: 'Buka Buku Kas' },
  machine_maintenance: { badge: 'badge-warn', navId: 'mesin', navLabel: 'Buka PM Mesin' },
  safety_incidents: { badge: 'badge-danger', navId: 'mesin', navLabel: 'Buka Insiden K3' },
  tasks_4w1h: { badge: 'badge-info', navId: 'tugas', navLabel: 'Buka Papan 4W1H' },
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
]);

export default function AiWhatsAppPage({ onNavigate, onNotify }) {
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

  useEffect(() => {
    apiRequest('/ai/wa-sample')
      .then((res) => setSampleInfo(res))
      .catch(() => {});
  }, []);

  async function runParse(payload) {
    setParsing(true);
    setCommitReport(null);
    try {
      const res = await apiRequest('/ai/wa-parse', {
        method: 'POST',
        body: {
          ...payload,
          provider: aiProvider,
          api_key: aiApiKey.trim() || undefined,
        },
      });
      setResult(res);
      setSelectedIds(new Set((res.candidates || []).map((c) => c.id)));
      onNotify?.(res.summary);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setParsing(false);
    }
  }

  function handleLoadSample() {
    if (!sampleInfo?.sample_text) return;
    setRawText(sampleInfo.sample_text);
    setUploadedName('Contoh: Theo_Timika.zip (03–05 Des 2026)');
    runParse({ raw_text: sampleInfo.sample_text, filename: 'Theo_Timika.zip' });
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedName(file.name);

    if (file.name.toLowerCase().endsWith('.zip')) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setRawText(`[File ZIP diunggah: ${file.name} — mengekstrak & menerjemahkan otomatis...]`);
        runParse({ zip_base64: base64, filename: file.name });
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        setRawText(text);
        runParse({ raw_text: text, filename: file.name });
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function updateCandidateField(candId, key, rawValue) {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        candidates: prev.candidates.map((c) => {
          if (c.id !== candId) return c;
          const val = NUMERIC_FIELDS.has(key) ? (rawValue === '' ? '' : Number(rawValue)) : rawValue;
          return { ...c, data: { ...c.data, [key]: val } };
        }),
      };
    });
  }

  async function handleCommitSelected() {
    if (!result?.candidates?.length) return;
    const chosen = result.candidates.filter((c) => selectedIds.has(c.id));
    if (!chosen.length) {
      onNotify?.('Centang minimal 1 kandidat data untuk disimpan.', true);
      return;
    }
    setCommitting(true);
    try {
      const res = await apiRequest('/ai/wa-commit', {
        method: 'POST',
        body: { candidates: chosen },
      });
      setCommitReport(res);
      onNotify?.(`Berhasil menyimpan ${res.committed} data dari WhatsApp ke database ePabrik!`);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setCommitting(false);
    }
  }

  return (
    <>
      {/* Hero Banner */}
      <div className="card" style={{ background: 'linear-gradient(125deg, var(--brand-forest) 0%, var(--brand-forest-mid) 100%)', color: '#ffffff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ maxWidth: 740 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="badge badge-warn">AI-Assisted WhatsApp Translator</span>
              <span className="badge badge-ok">Bisa Offline di Docker + Opsional Gemini/OpenAI</span>
            </div>
            <h2 style={{ color: '#ffffff', fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="#ffd799" /> Terjemahkan Pesan WhatsApp → Data Terstruktur ePabrik
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.84)', fontSize: 13, marginTop: 6 }}>
              Tempel pesan WA dari tim lapangan (Theo, Gabriel, Pit, Jidon) atau unggah langsung file ekspor WhatsApp (<code>.zip</code> / <code>.txt</code> / <code>.md</code>). AI otomatis menyaring obrolan non-operasional dan memetakan laporan ke <strong>Log Produksi</strong>, <strong>FORM_PR</strong>, <strong>Log Padam PLN</strong>, <strong>Stok Masuk</strong>, <strong>Buku Kas</strong>, <strong>PM Mesin</strong>, dan <strong>4W1H</strong> — siap ditinjau &amp; disimpan 1 klik.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-amber btn-sm"
              onClick={handleLoadSample}
              disabled={parsing || !sampleInfo}
            >
              <MessageSquareText size={14} /> Muat Contoh WA Theo (03–05 Des)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowLlmSettings((v) => !v)}
              style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.32)' }}
            >
              <SlidersHorizontal size={14} /> Engine AI
            </button>
          </div>
        </div>
      </div>

      {/* Optional External LLM Settings */}
      {showLlmSettings && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Pengaturan Engine AI (Opsional)</h3>
              <p className="card-desc">
                Tanpa API key, sistem otomatis menggunakan <strong>MARTEN Domain NLP AI</strong> bawaan (berjalan 100% offline di Docker). Isi API key jika ingin mengaktifkan LLM Gemini 2.0 Flash / OpenAI.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Provider LLM (bila memakai API Key)</label>
              <select value={aiProvider} onChange={(e) => setAiProvider(e.target.value)}>
                <option value="gemini">Google Gemini (gemini-2.0-flash)</option>
                <option value="openai">OpenAI (gpt-4o-mini)</option>
              </select>
            </div>
            <div className="field">
              <label>API Key Opsional (tidak disimpan permanen jika hanya di sesi ini)</label>
              <input
                type="password"
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
                placeholder="Kosongkan untuk mode MARTEN Domain AI lokal (gratis & offline)"
              />
            </div>
          </div>
        </div>
      )}

      {/* Input Card: Paste WA or Upload .zip/.txt */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">1. Masukkan Pesan atau File Ekspor WhatsApp</h3>
            <p className="card-desc">
              {uploadedName ? `Sumber aktif: ${uploadedName}` : 'Mendukung salin-tempel langsung dari WA Web/HP atau file ekspor .zip / .txt / .md (seperti Theo_Timika.zip).'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              <FileArchive size={14} /> Unggah .ZIP / .TXT / .MD
              <input type="file" accept=".zip,.txt,.md" onChange={handleFileUpload} style={{ display: 'none' }} />
            </label>
            {rawText && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setRawText('');
                  setUploadedName('');
                  setResult(null);
                  setCommitReport(null);
                }}
              >
                <RotateCcw size={14} /> Bersihkan
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Tempel pesan WhatsApp di sini... Contoh:&#10;Nabire 03-12-2026&#10;Produksi hari ini karung 25 ada 6 sak 15 kilo dan giling jagung dapat 7 karung. Benang jahit kita habis.&#10;Atau klik tombol 'Unggah .ZIP / .TXT / .MD' di kanan atas."
            style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.5 }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Prinsip <em>Human-in-the-Loop</em>: semua hasil terjemahan AI selalu ditinjau &amp; bisa diedit dulu sebelum masuk database.
          </span>
          <button
            type="button"
            className="btn btn-primary"
            disabled={parsing || !rawText.trim()}
            onClick={() => runParse({ raw_text: rawText, filename: uploadedName || 'paste-wa.txt' })}
          >
            <Sparkles size={15} /> {parsing ? 'Menganalisis Pesan WA...' : 'Terjemahkan dengan AI → Pratinjau Data'}
          </button>
        </div>
      </div>

      {/* Commit Result Confirmation Banner */}
      {commitReport && (
        <div className="card" style={{ borderColor: 'var(--status-ok)', background: 'var(--status-ok-bg)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <CheckCircle2 size={20} color="var(--status-ok)" />
            <strong style={{ fontSize: 15, color: 'var(--status-ok)' }}>
              {commitReport.committed} data berhasil disimpan ke database ePabrik!
              {commitReport.failed > 0 ? ` (${commitReport.failed} gagal)` : ''}
            </strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {commitReport.results.map((r) => {
              const meta = MODULE_META[r.target_table];
              return (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 9, background: 'var(--bg-surface)' }}>
                  <div style={{ fontSize: 13 }}>
                    <span className={`badge ${r.ok ? 'badge-ok' : 'badge-danger'}`} style={{ marginRight: 8 }}>
                      {r.ok ? 'Tersimpan' : 'Gagal'}
                    </span>
                    <strong>{r.label || r.error}</strong>
                  </div>
                  {r.ok && meta && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate?.(meta.navId)}>
                      {meta.navLabel} <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AI Extracted Candidates Review & Edit */}
      {result && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                2. Tinjau &amp; Sunting Data Hasil Terjemahan AI ({result.candidates.length} Temuan)
              </h3>
              <p className="card-desc">
                {result.summary} · Engine: <code className="mono">{result.engine}</code> · Total pesan dipindai: <strong>{result.messages_total}</strong> (disaring non-operasional: <strong>{result.messages_ignored}</strong>)
              </p>
            </div>
            <button
              type="button"
              className="btn btn-amber"
              disabled={committing || selectedIds.size === 0}
              onClick={handleCommitSelected}
            >
              <Send size={15} /> {committing ? 'Menyimpan...' : `Simpan ${selectedIds.size} Data Terpilih ke ePabrik`}
            </button>
          </div>

          {result.candidates.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--ink-muted)', fontSize: 13 }}>
              Tidak ditemukan data operasional pabrik yang bisa diekstrak dari teks tersebut.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {result.candidates.map((cand) => {
                const checked = selectedIds.has(cand.id);
                const meta = MODULE_META[cand.target_table] || { badge: 'badge-neutral' };
                const editableKeys = Object.keys(cand.data || {}).filter((k) => FIELD_LABELS[k]);

                return (
                  <div
                    key={cand.id}
                    style={{
                      border: `1.5px solid ${checked ? 'var(--brand-forest)' : 'var(--border-subtle)'}`,
                      borderRadius: 12,
                      padding: 15,
                      background: checked ? 'var(--bg-surface-subtle)' : 'var(--bg-surface)',
                      opacity: checked ? 1 : 0.62,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(cand.id)}
                          style={{ width: 18, height: 18, accentColor: 'var(--brand-forest)' }}
                        />
                        <span className={`badge ${meta.badge}`}>{cand.target_label}</span>
                        <span className="badge badge-neutral mono">Akurasi AI: {Math.round((cand.confidence || 0.85) * 100)}%</span>
                        <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {cand.source_date} · {cand.source_sender}
                        </span>
                      </label>
                    </div>

                    {/* Source quote & AI reasoning */}
                    <div style={{ marginTop: 10, padding: '9px 12px', borderRadius: 9, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', fontSize: 12 }}>
                      <div style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                        &ldquo;{cand.source_quote}&rdquo;
                      </div>
                      <div style={{ color: 'var(--ink-secondary)', marginTop: 4 }}>
                        <strong>Alasan AI:</strong> {cand.reasoning}
                      </div>
                    </div>

                    {/* Editable structured fields */}
                    <div className="form-grid-3" style={{ marginTop: 12 }}>
                      {editableKeys.map((k) => {
                        const isWide = k === 'notes' || k === 'what_task' || k === 'affected_machines' || k === 'task_name';
                        return (
                          <div key={k} className="field" style={isWide ? { gridColumn: '1 / -1' } : undefined}>
                            <label>{FIELD_LABELS[k]}</label>
                            <input
                              type={NUMERIC_FIELDS.has(k) ? 'number' : k.endsWith('_date') ? 'date' : 'text'}
                              step={NUMERIC_FIELDS.has(k) ? 'any' : undefined}
                              value={cand.data[k] ?? ''}
                              onChange={(e) => updateCandidateField(cand.id, k, e.target.value)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
