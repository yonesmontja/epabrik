import React, { useEffect, useState } from 'react';
import {
  Bot,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FolderSync,
  Pause,
  Zap,
  History,
  ArrowRight,
  Bell,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useConfirm } from '../components/ConfirmDialog';

const BUILT_IN_KEYS = new Set([
  'gdrive_knowledge_watcher',
  'sheets_drift_sync',
  'smart_reorder_guard',
  'qms_qc_pm_watchdog',
  'sdm_stes_intelligence_pulse',
  'doc_biweekly_sync',
]);

function formatTime(iso) {
  if (!iso) return 'Belum pernah';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AutomationsPage({ onNotify, onNavigate, onCountChange }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningKey, setRunningKey] = useState('');
  const [runningAll, setRunningAll] = useState(false);
  const [tab, setTab] = useState('jobs');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [allowLive, setAllowLive] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newForm, setNewForm] = useState({
    name: '',
    description: '',
    gdrive_sources: 'Database ePabrik & GDrive 16 Folder Aktif',
    dev_impact: '',
    interval_minutes: 120,
  });

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiRequest('/automations');
      setData(res);
      if (typeof res?.summary?.total_jobs === 'number') {
        onCountChange?.(res.summary.total_jobs);
      }
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleRunSingle(jobKey) {
    setRunningKey(jobKey);
    try {
      const res = await apiRequest(`/automations/${jobKey}/run`, {
        method: 'POST',
        body: { allow_live: allowLive },
      });
      onNotify?.(`${res.code}: ${res.summary}`);
      await loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setRunningKey('');
    }
  }

  async function handleRunAll() {
    setRunningAll(true);
    try {
      const res = await apiRequest('/automations/run-all', {
        method: 'POST',
        body: { allow_live: allowLive },
      });
      onNotify?.(`Semua ${res.succeeded}/${res.total_executed} background automations selesai dijalankan!`);
      await loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setRunningAll(false);
    }
  }

  async function handleToggleJob(job) {
    try {
      await apiRequest(`/automations/${job.job_key}`, {
        method: 'PATCH',
        body: { enabled: job.enabled !== 1 },
      });
      onNotify?.(`${job.code} ${job.enabled === 1 ? 'dijeda' : 'diaktifkan kembali'}.`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleChangeInterval(job, minutes) {
    try {
      await apiRequest(`/automations/${job.job_key}`, {
        method: 'PATCH',
        body: { interval_minutes: Number(minutes) },
      });
      onNotify?.(`Interval ${job.code} diubah menjadi setiap ${minutes} menit.`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreateJob(e) {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    setSavingNew(true);
    try {
      const res = await apiRequest('/automations', { method: 'POST', body: newForm });
      onNotify?.(`Otomasi baru ${res.job.code} ("${res.job.name}") berhasil ditambahkan! Seluruh indikator jumlah otomasi diperbarui otomatis.`);
      setShowAddModal(false);
      setNewForm({
        name: '',
        description: '',
        gdrive_sources: 'Database ePabrik & GDrive 16 Folder Aktif',
        dev_impact: '',
        interval_minutes: 120,
      });
      await loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingNew(false);
    }
  }

  async function handleDeleteJob(job) {
    const ok = await confirm({
      title: 'Hapus Otomasi Kustom?',
      highlight: `${job.code} — ${job.name}`,
      message: 'Otomasi kustom ini akan dihapus dari daftar penjadwalan latar belakang.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Otomasi',
    });
    if (!ok) return;
    try {
      await apiRequest(`/automations/${job.job_key}`, { method: 'DELETE' });
      onNotify?.(`Otomasi ${job.code} dihapus.`);
      await loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleAlertStatus(alertId, status) {
    try {
      await apiRequest(`/automations/alerts/${alertId}`, {
        method: 'PATCH',
        body: { status },
      });
      onNotify?.(`Status temuan diperbarui ke "${status}".`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (loading && !data) {
    return (
      <div className="card">
        <div className="card-title">Memuat Pusat Background Automations MARTEN...</div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const scheduler = data?.scheduler || {};
  const jobs = data?.jobs || [];
  const totalJobs = summary.total_jobs ?? jobs.length;
  const alerts = (data?.alerts || []).filter(
    (a) => severityFilter === 'ALL' || a.severity === severityFilter
  );
  const runs = data?.recent_runs || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Scheduler Control Hero Banner */}
      <div className="card" style={{ borderLeft: '4px solid var(--primary, #15803d)' }}>
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Bot size={20} />
              Pusat Otomasi Belakang Layar — {totalJobs} Background Automations MARTEN
              <span className={`badge ${scheduler.running ? 'badge-ok' : 'badge-info'}`}>
                {scheduler.running ? '● Scheduler Aktif (60s heartbeat)' : '● Siap / Mode Manual & CLI'}
              </span>
            </div>
            <div className="card-desc">
              Bekerja otomatis di belakang layar memantau 16 folder aktif Google Drive internal (+ 99_Arsip_Non_ePabrik diisolasi),
              menyinkronkan data operasional, menjaga stok 32 hari, menerbitkan NCR/CAPA otomatis (SOP v1.4), memandu kemandirian SDM OAP,
              serta memperbarui Dokumen Teknis &amp; Disertasi S3 minimal 2× seminggu.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={allowLive}
                onChange={(e) => setAllowLive(e.target.checked)}
              />
              Mode Live GDrive/Sheets
            </label>
            <button
              id="btn-add-automation"
              type="button"
              className="btn btn-amber btn-sm"
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={14} /> Tambah Otomasi
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={handleRunAll}
              disabled={runningAll}
            >
              <Zap size={14} /> {runningAll ? `Menjalankan ${totalJobs} Automations...` : `Jalankan Semua ${totalJobs} Automations`}
            </button>
            <button className="btn btn-outline btn-sm" onClick={loadData}>
              <RefreshCw size={14} /> Muat Ulang
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Automations Aktif</span>
            <Bot size={18} />
          </div>
          <div className="kpi-value">{summary.active_jobs || 0} / {totalJobs}</div>
          <div className="kpi-meta">Terjadwal otomatis + CLI `npm run automations:run`</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Eksekusi</span>
            <History size={18} />
          </div>
          <div className="kpi-value">{summary.total_runs || 0}×</div>
          <div className="kpi-meta">{summary.total_actions_taken || 0} aksi otomatis tercipta (PR, NCR, STES)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Temuan / Alert Terbuka</span>
            <Bell size={18} />
          </div>
          <div className="kpi-value">{summary.open_alerts || 0}</div>
          <div className="kpi-meta">{summary.high_priority_alerts || 0} prioritas Tinggi/Kritis</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Cakupan Sumber GDrive</span>
            <FolderSync size={18} />
          </div>
          <div className="kpi-value">16 Aktif</div>
          <div className="kpi-meta">Proyek Marten (+ 99_Arsip_Non_ePabrik diisolasi)</div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="tabs">
        <button className={`tab-btn ${tab === 'jobs' ? 'active' : ''}`} onClick={() => setTab('jobs')}>
          <Bot size={15} /> Background Automations ({totalJobs})
        </button>
        <button className={`tab-btn ${tab === 'alerts' ? 'active' : ''}`} onClick={() => setTab('alerts')}>
          <AlertTriangle size={15} /> Inbox Temuan & Backlog ({summary.open_alerts || 0})
        </button>
        <button className={`tab-btn ${tab === 'runs' ? 'active' : ''}`} onClick={() => setTab('runs')}>
          <History size={15} /> Riwayat Eksekusi ({runs.length})
        </button>
      </div>

      {/* TAB 1: DYNAMIC BACKGROUND AUTOMATION CARDS */}
      {tab === 'jobs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {jobs.map((job) => (
            <div key={job.job_key} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="badge badge-info" style={{ fontWeight: 700 }}>{job.code}</span>
                    <strong style={{ fontSize: 15.5 }}>{job.name}</strong>
                    <span className={`badge ${job.enabled ? (job.status === 'Gagal' ? 'badge-danger' : 'badge-ok') : 'badge-neutral'}`}>
                      {job.enabled ? job.status : 'Dijeda'}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: 13.5, opacity: 0.9 }}>{job.description}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
                    <div>
                      <strong>Sumber Subfolder GDrive:</strong>{' '}
                      <span style={{ opacity: 0.85 }}>{job.gdrive_sources}</span>
                    </div>
                    <div>
                      <strong>Penguatan Pengembangan Aplikasi:</strong>{' '}
                      <span style={{ opacity: 0.85 }}>{job.dev_impact}</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 220 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleRunSingle(job.job_key)}
                      disabled={runningKey === job.job_key || runningAll}
                    >
                      <Play size={13} /> {runningKey === job.job_key ? 'Berjalan...' : 'Jalankan Sekarang'}
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => handleToggleJob(job)}
                    >
                      {job.enabled ? <><Pause size={13} /> Jeda</> : <><Play size={13} /> Aktifkan</>}
                    </button>
                    {!BUILT_IN_KEYS.has(job.job_key) && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: 'var(--status-danger)' }}
                        onClick={() => handleDeleteJob(job)}
                        title="Hapus otomasi kustom"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <Clock size={13} />
                    <span>Interval:</span>
                    <select
                      value={job.interval_minutes}
                      onChange={(e) => handleChangeInterval(job, e.target.value)}
                      style={{ padding: '4px 8px', borderRadius: 6, fontSize: 12 }}
                    >
                      <option value={15}>Setiap 15 menit</option>
                      <option value={30}>Setiap 30 menit</option>
                      <option value={60}>Setiap 60 menit</option>
                      <option value={120}>Setiap 2 jam</option>
                      <option value={240}>Setiap 4 jam</option>
                      <option value={360}>Setiap 6 jam</option>
                      <option value={1440}>Setiap 24 jam (Harian)</option>
                      <option value={5040}>Setiap 3,5 hari (2×/Minggu)</option>
                      <option value={10080}>Setiap 7 hari (Mingguan)</option>
                    </select>
                  </div>
                  <div style={{ fontSize: 11.5, opacity: 0.78 }}>
                    Eksekusi: <strong>{job.run_count}×</strong> · Terakhir: {formatTime(job.last_run_at)}
                    {job.last_duration_ms ? ` (${job.last_duration_ms} ms)` : ''}
                  </div>
                </div>
              </div>

              {job.last_summary && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'rgba(21, 128, 61, 0.07)',
                    fontSize: 12.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  <span><strong>Hasil Terakhir:</strong> {job.last_summary}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: INBOX TEMUAN & REKOMENDASI OTOMATIS */}
      {tab === 'alerts' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Inbox Temuan, Draft Aksi & Backlog Pengembangan Otomatis</div>
              <div className="card-desc">
                Dihasilkan otomatis oleh seluruh {totalJobs} Background Automations (AUTO-01 s/d {jobs[jobs.length - 1]?.code || `AUTO-${String(totalJobs).padStart(2, '0')}`}) dari sumber internal GDrive &amp; database operasional.
              </div>
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 8 }}
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="Kritis">Kritis</option>
              <option value="Tinggi">Tinggi</option>
              <option value="Sedang">Sedang</option>
              <option value="Info">Info</option>
            </select>
          </div>

          {alerts.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', opacity: 0.75 }}>
              Belum ada temuan. Klik <strong>&quot;Jalankan Semua {totalJobs} Automations&quot;</strong> di atas untuk memindai seluruh 16 folder aktif GDrive &amp; database sekarang.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {alerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    opacity: a.status === 'Selesai' || a.status === 'Diabaikan' ? 0.65 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
                        <span
                          className={`badge ${
                            a.severity === 'Kritis' || a.severity === 'Tinggi'
                              ? 'badge-danger'
                              : a.severity === 'Sedang'
                                ? 'badge-warn'
                                : 'badge-info'
                          }`}
                        >
                          {a.severity}
                        </span>
                        <span className="badge badge-neutral">{a.category}</span>
                        <span style={{ fontSize: 11.5, opacity: 0.75 }}>{a.source_folder}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{a.title}</div>
                      <div style={{ fontSize: 12.5, opacity: 0.88 }}>{a.message}</div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={`badge ${a.status === 'Selesai' ? 'badge-ok' : 'badge-warn'}`}>{a.status}</span>
                      {a.target_module && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => onNavigate?.(a.target_module)}
                        >
                          Buka Modul <ArrowRight size={12} />
                        </button>
                      )}
                      {a.status !== 'Selesai' && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAlertStatus(a.id, 'Selesai')}
                        >
                          Tandai Selesai
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RIWAYAT EKSEKUSI BACKGROUND */}
      {tab === 'runs' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Log Audit Eksekusi Background Automations</div>
              <div className="card-desc">Menampilkan 30 eksekusi terbaru (scheduled, startup, manual, dan CLI cron).</div>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Job</th>
                  <th>Pemicu</th>
                  <th>Status</th>
                  <th>Dipindai</th>
                  <th>Aksi / Alert</th>
                  <th>Durasi</th>
                  <th>Ringkasan</th>
                </tr>
              </thead>
              <tbody>
                {runs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', opacity: 0.7 }}>
                      Belum ada riwayat eksekusi.
                    </td>
                  </tr>
                ) : (
                  runs.map((r) => (
                    <tr key={r.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{formatTime(r.started_at)}</td>
                      <td><strong>{r.job_key}</strong></td>
                      <td><span className="badge badge-neutral">{r.trigger_type}</span></td>
                      <td>
                        <span className={`badge ${r.status === 'Sukses' ? 'badge-ok' : 'badge-danger'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td>{r.items_scanned}</td>
                      <td>{r.actions_taken} / {r.alerts_created}</td>
                      <td>{r.duration_ms} ms</td>
                      <td style={{ fontSize: 12 }}>{r.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH OTOMASI BARU */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleCreateJob}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Tambah Background Automation Baru (AUTO-{String(totalJobs + 1).padStart(2, '0')})</h3>
                <p className="card-desc">
                  Otomasi baru langsung masuk penjadwalan otomatis dan seluruh angka indikator di aplikasi ikut terbarui.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddModal(false)} aria-label="Tutup">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Nama Otomasi *</label>
                <input
                  required
                  placeholder="Mis. Pengingat Evaluasi FCR Mingguan & Harga Jagung Lokal"
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Deskripsi Tugas Latar Belakang</label>
                <textarea
                  rows={2}
                  placeholder="Jelaskan apa yang dipantau secara otomatis..."
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Sumber Folder / Data</label>
                  <input
                    value={newForm.gdrive_sources}
                    onChange={(e) => setNewForm({ ...newForm, gdrive_sources: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Interval Jadwal</label>
                  <select
                    value={newForm.interval_minutes}
                    onChange={(e) => setNewForm({ ...newForm, interval_minutes: Number(e.target.value) })}
                  >
                    <option value={30}>Setiap 30 menit</option>
                    <option value={60}>Setiap 60 menit</option>
                    <option value={120}>Setiap 2 jam</option>
                    <option value={240}>Setiap 4 jam</option>
                    <option value={1440}>Setiap 24 jam (Harian)</option>
                    <option value={5040}>Setiap 3,5 hari (2×/Minggu)</option>
                    <option value={10080}>Setiap 7 hari (Mingguan)</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Dampak Penguatan Operasional / Aplikasi</label>
                <input
                  placeholder="Mis. Memastikan harga beli jagung & FCR kandang selalu terpantau..."
                  value={newForm.dev_impact}
                  onChange={(e) => setNewForm({ ...newForm, dev_impact: e.target.value })}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowAddModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={savingNew}>
                <Plus size={14} /> {savingNew ? 'Menyimpan...' : 'Simpan & Aktifkan Otomasi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
