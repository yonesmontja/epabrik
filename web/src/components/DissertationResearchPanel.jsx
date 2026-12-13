import React, { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  FileCode2,
  Download,
  RefreshCw,
  Copy,
  Check,
  Sparkles,
  Scale,
  Briefcase,
  GraduationCap,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest, buildAuthUrl } from '../api/client';
import { useConfirm } from './ConfirmDialog';

const AI_PLATFORMS = [
  'Claude.ai',
  'Claude Code',
  'Perplexity',
  'DeepSeek',
  'ChatGPT / OpenAI',
  'Promotor / Ko-Promotor S3',
  'Catatan Peneliti Lapangan',
];

const CHAPTER_OPTIONS = [
  'Bab I — Pendahuluan & Novelty',
  'Bab II — Kerangka Teori (PBPM/PALM/STES)',
  'Bab III — Metodologi & Instrumen Pengukuran',
  'Bab IV — Arsitektur & Rekayasa Sistem',
  'Bab V — Evaluasi Konsultan SE, Ekonomi & Pasar',
  'Bab VI — Triangulasi & Diskusi Empiris',
  'Bab VII — Kesimpulan & Daftar Pustaka',
];

function formatBytes(bytes) {
  const b = Number(bytes || 0);
  if (!b) return 'Siap dibuat';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DissertationResearchPanel({ onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savingFb, setSavingFb] = useState(false);
  const [fbForm, setFbForm] = useState({
    source_platform: 'Claude.ai',
    target_chapter: 'Bab II — Kerangka Teori (PBPM/PALM/STES)',
    title: '',
    tags: 'PBPM, PALM, ASSET+STES=Abad21',
    content_md: '',
  });

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest('/dissertation');
      setData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await apiRequest('/docs/spesifikasi-awal/sync', { method: 'POST' });
      onNotify?.(res.summary || 'Naskah Disertasi S3 & Dokumen Teknis berhasil disinkronkan!');
      await load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSyncing(false);
    }
  }

  async function handleCopyCrossAiPrompt() {
    if (!data) return;
    const promptText = `Anda adalah Ko-Promotor & Reviewer Disertasi S3 bidang Rekayasa Sistem Sosio-Teknis, Pembangunan Wilayah 3T (Papua), dan AI-Augmented Software Engineering.

Judul Riset: ${data.title}
Paradigma Utama: PBPM (Pengkajian Budaya Papua dan Modernisasi) + PALM (Pengkajian Aset Lokal dan Modernisasi) -> ASSET (Alam-Manusia-Budaya) + STES = Abad21.
Artefak Live ePabrik MARTEN (Nabire, Papua Tengah): ${data.snapshot?.sqlite_table_count || 38} tabel SQLite WAL, ${data.snapshot?.automations_count || 6} automations, 16 folder aktif GDrive, Web React + Android Offline-First Idempoten.

Tugas Anda:
1. Perkuat landasan teori & sitasi terbaru (2020-2026, jurnal bereputasi) untuk PBPM, PALM, ASSET+STES=Abad21, Useful Knowledge (Joel Mokyr, Nobel 2025), Design Science Research (Hevner), dan AI-Augmented SE.
2. Tajamkan variabel, hipotesis, dan instrumen pengukuran empiris di Pabrik Pakan MARTEN Wonorejo, Nabire.
3. Akhiri jawaban Anda dengan blok [FEEDBACK_EPABRIK] (Sumber, Bab Target, Judul Kajian, Temuan Utama, Sitasi Baru) agar saya bisa langsung mengimpornya kembali ke aplikasi ePabrik MARTEN.`;

    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      onNotify?.('Prompt & ringkasan konteks Disertasi S3 tersalin — siap tempel ke Claude / Perplexity / DeepSeek!');
      setTimeout(() => setCopiedPrompt(false), 2600);
    } catch {
      onNotify?.('Gagal menyalin otomatis. Silakan unduh file AI-Handoff (.md) untuk diunggah langsung.', true);
    }
  }

  function handleImportMarkdownFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setFbForm((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.(md|txt)$/i, ''),
        content_md: text,
      }));
      onNotify?.(`File "${file.name}" dimuat ke form umpan balik kajian. Klik Simpan untuk menyerap ke Living Dissertation.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    if (!fbForm.title.trim() || !fbForm.content_md.trim()) {
      onNotify?.('Judul kajian dan konten umpan balik wajib diisi.', true);
      return;
    }
    setSavingFb(true);
    try {
      await apiRequest('/dissertation/feedback', {
        method: 'POST',
        body: { ...fbForm, auto_sync: true },
      });
      onNotify?.('Umpan balik kajian tersimpan & otomatis disinkronkan ke naskah Disertasi S3 (.docx & .md)!');
      setFbForm((prev) => ({ ...prev, title: '', content_md: '' }));
      await load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingFb(false);
    }
  }

  async function handleDeleteFeedback(fb) {
    const ok = await confirm({
      title: 'Hapus Catatan Kajian Disertasi?',
      highlight: fb.title,
      message: 'Catatan umpan balik kajian ini akan dihapus dari log Living Dissertation.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Catatan',
    });
    if (!ok) return;
    try {
      await apiRequest(`/dissertation/feedback/${fb.id}`, { method: 'DELETE' });
      onNotify?.('Catatan kajian dihapus.');
      await load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (loading || !data) {
    return <div className="card">Memuat Living Dissertation S3 (PBPM · PALM · ASSET+STES=Abad21)...</div>;
  }

  const se = data.consultant_assessment || {};
  const cd = se.cost_and_duration || {};
  const aiEth = se.ai_paradigm_and_ethics || {};
  const um = se.uniqueness_and_market || {};
  const dr = se.dissertation_readiness || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Dissertation Header + Download & Cross-AI Handoff */}
      <div className="card">
        <div style={{ borderBottom: '2px solid var(--brand-forest)', paddingBottom: 14, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className="badge badge-warn mono">DISERTASI S3 LIVING MONOGRAPH</span>
                <span className="badge badge-ok">PBPM · PALM</span>
                <span className="badge badge-info">ASSET (Alam–Manusia–Budaya) + STES = Abad21</span>
              </div>
              <h2 style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.35, marginTop: 4 }}>{data.title}</h2>
              <p className="card-desc" style={{ marginTop: 6 }}>
                Sinkronisasi otomatis <strong>{data.sync_schedule}</strong> · Commit{' '}
                <code className="mono">{data.snapshot?.git_commit || 'local'}</code> ·{' '}
                <strong>{data.snapshot?.sqlite_table_count || 0} tabel SQLite</strong> ·{' '}
                <strong>{data.snapshot?.automations_count || 6} automations</strong>.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSyncNow} disabled={syncing}>
                <RefreshCw size={14} className={syncing ? 'spin' : ''} />
                {syncing ? 'Menyinkronkan...' : 'Sinkron & Update Naskah'}
              </button>
              <button type="button" className="btn btn-amber btn-sm" onClick={handleCopyCrossAiPrompt}>
                {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                {copiedPrompt ? 'Prompt Tersalin!' : 'Salin Prompt ke AI Lain'}
              </button>
            </div>
          </div>
        </div>

        {/* Download Cards: DOCX & AI-Handoff MD */}
        <div className="grid-2">
          {(data.files || []).map((f) => {
            const isDocx = f.format === 'DOCX';
            return (
              <div key={f.filename} className="sub-box-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div
                    className="tech-spec-icon"
                    style={{
                      background: isDocx ? '#dbeafe' : '#f3e8ff',
                      color: isDocx ? '#1d4ed8' : '#7c3aed',
                    }}
                  >
                    {isDocx ? <BookOpenCheck size={18} /> : <FileCode2 size={18} />}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="badge badge-info">{f.format}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {formatBytes(f.size_bytes)}
                      </span>
                    </div>
                    <div className="sub-box-title" style={{ marginTop: 4 }}>{f.label}</div>
                    <p className="tech-spec-desc" style={{ marginTop: 4 }}>{f.description}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
                  <a className="btn btn-primary btn-sm" href={buildAuthUrl(f.download_url)} download={f.filename}>
                    <Download size={14} /> Unduh {f.format}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 Pillars: PBPM, PALM, ASSET + STES = Abad21 & Epistemological Justification */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} /> Kerangka Konseptual &amp; Justifikasi Pemilihan Konsep Ilmiah
            </h3>
            <p className="card-desc">
              Penjelasan epistemologis mengapa PBPM, PALM, dan rumus <strong>ASSET (Alam–Manusia–Budaya) + STES = Abad21</strong> diadopsi sebagai fondasi disertasi.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(data.conceptual_pillars || []).map((pillar) => (
            <div key={pillar.code} className="sub-box-card">
              <div className="sub-box-head">
                <div className="sub-box-title">{pillar.title}</div>
                <span className="badge badge-ok mono">{pillar.code}</span>
              </div>
              <p style={{ fontSize: 13, margin: '6px 0', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
                <strong>Tesis Inti:</strong> {pillar.core_thesis}
              </p>
              <p style={{ fontSize: 12.5, margin: '6px 0', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                <strong>Mengapa Konsep Ini Dipilih:</strong> {pillar.why_adopted}
              </p>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ink-muted)' }}>
                <strong>Indikator Empiris Terukur di Aplikasi:</strong>
                <ul style={{ margin: '4px 0 0 18px', padding: 0, lineHeight: 1.55 }}>
                  {(pillar.empirical_proxies || []).map((px, idx) => (
                    <li key={idx}>{px}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Research Measurement Matrix */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GraduationCap size={17} /> Matriks Instrumen Pengukuran Empiris Disertasi (Data Live ePabrik)
            </h3>
            <p className="card-desc">
              Seluruh modul ePabrik MARTEN dipetakan langsung menjadi instrumen pengumpulan data primer penelitian S3.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Pilar</th>
                <th>Instrumen / Tool Aplikasi</th>
                <th>Variabel Penelitian</th>
                <th>Snapshot Live</th>
                <th>Metode Uji</th>
              </tr>
            </thead>
            <tbody>
              {(data.measurement_instruments || []).map((ins) => (
                <tr key={ins.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{ins.id}</td>
                  <td><span className="badge badge-info">{ins.pillar}</span></td>
                  <td style={{ fontWeight: 600 }}>{ins.app_tool}</td>
                  <td>{ins.variable}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{ins.metric}</td>
                  <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{ins.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Software Engineering Consultant Assessment */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Briefcase size={17} /> Penilaian Konsultan Software Engineering, Ekonomi, Etika AI &amp; Kelayakan S3
            </h3>
            <p className="card-desc">
              Evaluasi objektif mengenai kebutuhan tim SE, estimasi ongkos/investasi, durasi, tingkat kesulitan, AI-Augmented SE, anti-plagiarisme, peluang pasar, dan kredit peneliti.
            </p>
          </div>
        </div>

        <div className="kpi-grid" style={{ marginBottom: 14 }}>
          <div className="kpi-card">
            <span className="kpi-label">Estimasi Biaya Tradisional (ID)</span>
            <div className="kpi-value" style={{ fontSize: 16 }}>{cd.traditional_indonesia_idr}</div>
            <div className="kpi-meta">{cd.traditional_duration}</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Model AI-Augmented</span>
            <div className="kpi-value" style={{ fontSize: 16 }}>{cd.ai_augmented_duration}</div>
            <div className="kpi-meta">{cd.ai_augmented_cost_savings_pct}</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Tingkat Kesulitan Teknis</span>
            <div className="kpi-value" style={{ fontSize: 16 }}>7,8 / 10</div>
            <div className="kpi-meta">Industrial ERP 3T + Offline-First + AI Hub</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Status Etika &amp; Plagiarisme</span>
            <div className="kpi-value" style={{ fontSize: 16, color: 'var(--status-ok)' }}>Bukan Plagiarisme</div>
            <div className="kpi-meta">Wajib AI Disclosure (Standar COPE / IEEE)</div>
          </div>
        </div>

        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Peran Tim SE (Skenario Tradisional)</th>
                <th>Level Skill</th>
                <th>Cakupan Tanggung Jawab</th>
              </tr>
            </thead>
            <tbody>
              {(se.team_profile || []).map((row) => (
                <tr key={row.role}>
                  <td style={{ fontWeight: 700 }}>{row.role}</td>
                  <td><span className="badge badge-neutral">{row.level}</span></td>
                  <td style={{ fontSize: 12.5 }}>{row.scope}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid-2">
          <div className="sub-box-card">
            <div className="sub-box-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Scale size={15} /> Tren Global, Anti-Plagiarisme &amp; Kredit Anda
            </div>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55 }}>
              <strong>Model Global:</strong> {aiEth.global_term}
            </p>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55 }}>
              <strong>Verifikasi Plagiarisme:</strong> {aiEth.plagiarism_verdict}
            </p>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55 }}>
              <strong>Posisi &amp; Kredit Anda:</strong> {aiEth.researcher_credit}
            </p>
          </div>
          <div className="sub-box-card">
            <div className="sub-box-title">Keunikan, Peluang Pasar &amp; Syarat Lulus S3</div>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55 }}>
              <strong>UVP:</strong> {um.unique_value_proposition}
            </p>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55 }}>
              <strong>Peluang Pasar:</strong> {um.market_opportunity}
            </p>
            <p style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.55, color: 'var(--brand-amber)', fontWeight: 700 }}>
              Kelayakan S3: {dr.verdict}
            </p>
            <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: 12, lineHeight: 1.5 }}>
              {(dr.required_to_complete_phd || []).map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Multi-AI Feedback Ingestion & Living Study Log */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Fitur Pengkajian &amp; Umpan Balik Multi-AI (Claude · Perplexity · DeepSeek · Promotor)</h3>
            <p className="card-desc">
              Tempelkan atau unggah file <code>.md</code>/<code>.txt</code> hasil pengembangan disertasi dari platform AI lain. Setiap entri tersimpan permanen di SQLite dan otomatis diserap saat naskah <code>.docx</code> &amp; <code>.md</code> disinkronkan.
            </p>
          </div>
          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Muat File .md / .txt
            <input type="file" accept=".md,.txt,text/markdown,text/plain" style={{ display: 'none' }} onChange={handleImportMarkdownFile} />
          </label>
        </div>

        <form onSubmit={handleSubmitFeedback} className="sub-box-card" style={{ marginBottom: 14 }}>
          <div className="form-grid-3" style={{ marginBottom: 10 }}>
            <div className="form-group">
              <label>Sumber Platform AI / Reviewer</label>
              <select
                value={fbForm.source_platform}
                onChange={(e) => setFbForm({ ...fbForm, source_platform: e.target.value })}
              >
                {AI_PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Bab Target Disertasi</label>
              <select
                value={fbForm.target_chapter}
                onChange={(e) => setFbForm({ ...fbForm, target_chapter: e.target.value })}
              >
                {CHAPTER_OPTIONS.map((ch) => (
                  <option key={ch} value={ch}>{ch}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Kata Kunci / Tag</label>
              <input
                value={fbForm.tags}
                onChange={(e) => setFbForm({ ...fbForm, tags: e.target.value })}
                placeholder="PBPM, PALM, Sitasi Scopus..."
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <label>Judul Kajian / Hasil Pengembangan *</label>
            <input
              required
              value={fbForm.title}
              onChange={(e) => setFbForm({ ...fbForm, title: e.target.value })}
              placeholder="Mis. Penguatan Literatur Indigenous Knowledge & Indeks PAMI dari Claude.ai"
            />
          </div>

          <div className="form-group" style={{ marginBottom: 10 }}>
            <label>Isi Umpan Balik / Blok [FEEDBACK_EPABRIK] (Markdown) *</label>
            <textarea
              required
              rows={4}
              value={fbForm.content_md}
              onChange={(e) => setFbForm({ ...fbForm, content_md: e.target.value })}
              placeholder="Tempelkan hasil sintesis, kritik metodologis, hipotesis baru, atau sitasi APA 7th dari Claude / Perplexity / DeepSeek..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingFb}>
              <Plus size={14} /> {savingFb ? 'Menyimpan & Menyinkronkan...' : 'Serap Umpan Balik & Update Disertasi'}
            </button>
          </div>
        </form>

        {(data.feedback_logs || []).length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '10px 4px' }}>
            Belum ada catatan umpan balik kajian dari AI lain. Unduh file <strong>AI-Handoff (.md)</strong> di atas, kembangkan di Claude/Perplexity/DeepSeek, lalu simpan hasilnya di sini.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.feedback_logs.map((fb) => (
              <div key={fb.id} className="sub-box-card">
                <div className="sub-box-head">
                  <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span className="badge badge-info">{fb.source_platform}</span>
                      <span className="badge badge-neutral">{fb.target_chapter}</span>
                      <span className="badge badge-ok">{fb.status}</span>
                    </div>
                    <div className="sub-box-title">{fb.title}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--status-danger)' }}
                    onClick={() => handleDeleteFeedback(fb)}
                    title="Hapus catatan kajian"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'inherit',
                    fontSize: 12.5,
                    color: 'var(--ink-secondary)',
                    margin: '6px 0 4px',
                    lineHeight: 1.5,
                  }}
                >
                  {fb.content_md}
                </pre>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                  Oleh: {fb.submitted_by} · {fb.created_at} {fb.tags ? `· Tag: ${fb.tags}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
