import React, { useEffect, useState } from 'react';
import { Phone, Shield, Clock, Plus, History, Edit3, Trash2, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';

const PHASES = [
  'ALL',
  'A. Serah Terima',
  'B. Produksi & Tambal Sulam',
  'C. Listrik & PLN',
  'D. Penjualan & Keuangan',
  'E. Ritme Komunikasi',
  'F. Masa Dion Off',
];

const EMPTY_TASK = {
  phase: 'B. Produksi & Tambal Sulam',
  what_task: '',
  who_pj: 'Theo',
  who_executor: 'Gabriel',
  when_start: new Date().toISOString().slice(0, 10),
  when_end: new Date().toISOString().slice(0, 10),
  where_loc: 'Pabrik Wonorejo',
  why_reason: '',
  how_method: '',
  evidence: '',
  status: 'Belum',
};

export default function Tugas4W1HPage({ currentUser, onNotify }) {
  const confirm = useConfirm();
  const [tasks, setTasks] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [phase, setPhase] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [form, setForm] = useState(EMPTY_TASK);

  const canDelete = ['manajer_proyek', 'pj_pabrik', 'direktur'].includes(currentUser?.role);

  async function load() {
    try {
      const qs = `?phase=${encodeURIComponent(phase)}&status=${encodeURIComponent(statusFilter)}`;
      const [res, auditRes] = await Promise.all([
        apiRequest(`/tasks${qs}`),
        apiRequest('/audit-logs?limit=40').catch(() => ({ logs: [] })),
      ]);
      setTasks(res.tasks || []);
      setContacts(res.contacts || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    load();
  }, [phase, statusFilter]);

  async function cycleStatus(task, explicitStatus = null) {
    const order = ['Belum', 'Proses', 'Selesai'];
    const next = explicitStatus || order[(order.indexOf(task.status) + 1) % order.length];
    try {
      await apiRequest(`/tasks/${task.id}`, { method: 'PATCH', body: { status: next } });
      onNotify?.(`Tugas #${task.task_no} diperbarui -> ${next}`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  function openEditTask(t) {
    setEditingTaskId(t.id);
    setForm({
      phase: t.phase || EMPTY_TASK.phase,
      what_task: t.what_task || '',
      who_pj: t.who_pj || 'Theo',
      who_executor: t.who_executor || 'Gabriel',
      when_start: t.when_start || EMPTY_TASK.when_start,
      when_end: t.when_end || EMPTY_TASK.when_end,
      where_loc: t.where_loc || 'Pabrik Wonorejo',
      why_reason: t.why_reason || '',
      how_method: t.how_method || '',
      evidence: t.evidence || '',
      status: t.status || 'Belum',
    });
    setShowAdd(true);
  }

  async function handleAddTask(e) {
    e.preventDefault();
    try {
      if (editingTaskId) {
        await apiRequest(`/tasks/${editingTaskId}`, { method: 'PATCH', body: form });
        onNotify?.('Tugas 4W1H diperbarui.');
      } else {
        await apiRequest('/tasks', { method: 'POST', body: form });
        onNotify?.('Tugas 4W1H baru ditambahkan.');
      }
      setShowAdd(false);
      setEditingTaskId(null);
      setForm(EMPTY_TASK);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteTask(t) {
    const ok = await confirm({
      title: `Hapus Tugas 4W1H #${t.task_no}?`,
      highlight: t.what_task,
      message: 'Tugas ini akan dihapus permanen dari papan serah terima 4W1H.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Tugas',
    });
    if (!ok) return;
    try {
      await apiRequest(`/tasks/${t.id}`, { method: 'DELETE' });
      onNotify?.(`Tugas #${t.task_no} dihapus.`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  const doneCount = tasks.filter((t) => t.status === 'Selesai').length;
  const procCount = tasks.filter((t) => t.status === 'Proses').length;

  return (
    <>
      {/* Authority Matrix & Communication Rhythm */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Shield size={17} color="#173b2d" /> Batas Wewenang Serah Terima (Dion → Theo)
              </h3>
              <p className="card-desc">Periode Serah Terima 13 Nov–5 Des 2026 · Dion Off (Bogor) 5 Des 2026–5 Jan 2027</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div style={{ padding: 11, borderRadius: 9, background: 'var(--status-ok-bg)' }}>
              <strong>Theo Putuskan Sendiri:</strong> Jadwal giliran mesin & jam kerja, lembur dalam anggaran (≤ Rp 2,5 jt), piket libur, <strong>STOP PRODUKSI demi K3</strong>, terima pesanan harga baku, pesan ulang bahan saat menyentuh titik pesan.
            </div>
            <div style={{ padding: 11, borderRadius: 9, background: 'var(--status-warn-bg)' }}>
              <strong>Konsultasi Dion via WA:</strong> Ubah prioritas varian pakan, harga/diskon khusus, ganti/tambah staf, ubah formula aktif, ubah urutan tambal sulam.
            </div>
            <div style={{ padding: 11, borderRadius: 9, background: 'var(--status-danger-bg)' }}>
              <strong>Eskalasi Pak Eng Go (Tembusan Dion):</strong> Pembelian di atas batas anggaran, genset, urusan PLN 23 kVA, kontrak pemasok, kecelakaan serius, perubahan harga resmi.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={17} color="#c67a19" /> Ritme Komunikasi Pabrik MARTEN
              </h3>
              <p className="card-desc">Disiplin harian & mingguan menjaga akuntabilitas jarak jauh</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Agenda</th>
                  <th>Alur</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className="mono"><strong>07:30 WIT</strong></td><td>Briefing pagi (10 mnt): target, mesin, staf, bahan, cuaca</td><td>Gabriel ↔ Theo</td></tr>
                <tr><td className="mono"><strong>17:00 WIT</strong></td><td>Laporan sore WhatsApp (sak, kadar air, PLN, stok, jual)</td><td>Gabriel → Theo → Dion & Pak Eng</td></tr>
                <tr><td className="mono"><strong>Jumat 15:00</strong></td><td>Review mingguan vs jalur TARGET, 3 masalah & 3 keputusan</td><td>Theo, Gabriel, Jidon, Shanti</td></tr>
                <tr><td className="mono"><strong>&lt; 1 Jam</strong></td><td>Insiden K3, PLN padam &gt;2 jam, bahan kritis, mesin rusak</td><td>Siapa saja → Theo → Dion/Pak Eng</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4W1H Task Board */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daftar Tugas 4W1H Operasional & Serah Terima ({doneCount} Selesai · {procCount} Proses / {tasks.length} Total)</h2>
            <p className="card-desc">Klik tombol status untuk mengganti status tugas secara cepat (Belum → Proses → Selesai).</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={phase}
              onChange={(e) => setPhase(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13 }}
            >
              {PHASES.map((p) => (
                <option key={p} value={p}>{p === 'ALL' ? 'Semua Fase (A–F)' : p}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13 }}
            >
              <option value="ALL">Semua Status</option>
              <option value="Belum">Belum</option>
              <option value="Proses">Proses</option>
              <option value="Selesai">Selesai</option>
            </select>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <Plus size={14} /> Tambah Tugas 4W1H
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Fase & WHAT (Tugas)</th>
                <th>WHO (PJ / Pelaksana)</th>
                <th>WHEN & WHERE</th>
                <th>HOW & Bukti Selesai</th>
                <th>Status</th>
                <th style={{ width: 48, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{t.task_no}</td>
                  <td style={{ maxWidth: 300 }}>
                    <span className="badge badge-neutral" style={{ marginBottom: 4 }}>{t.phase}</span>
                    <div style={{ fontWeight: 700 }}>{t.what_task}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>Why: {t.why_reason}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>PJ: {t.who_pj}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>Pelaksana: {t.who_executor}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div className="mono" style={{ fontSize: 11.5 }}>{t.when_start} → {t.when_end}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{t.where_loc}</div>
                  </td>
                  <td style={{ maxWidth: 260, fontSize: 12 }}>
                    <div>{t.how_method}</div>
                    {t.evidence && <div style={{ color: 'var(--status-ok)', fontWeight: 600, marginTop: 2 }}>Bukti: {t.evidence}</div>}
                  </td>
                  <td>
                    <button
                      className={`badge ${t.status === 'Selesai' ? 'badge-ok' : t.status === 'Proses' ? 'badge-warn' : 'badge-neutral'}`}
                      style={{ border: 'none', cursor: 'pointer', padding: '5px 11px' }}
                      onClick={() => cycleStatus(t)}
                      title="Klik untuk ubah status"
                    >
                      {t.status}
                    </button>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <RowActionMenu
                      label={`Aksi tugas #${t.task_no}`}
                      items={[
                        {
                          label: 'Edit Tugas 4W1H',
                          icon: Edit3,
                          onClick: () => openEditTask(t),
                        },
                        {
                          label: t.status === 'Selesai' ? 'Kembalikan ke Proses' : 'Tandai Selesai',
                          icon: CheckCircle2,
                          onClick: () => cycleStatus(t, t.status === 'Selesai' ? 'Proses' : 'Selesai'),
                        },
                        {
                          label: 'Hapus Tugas',
                          icon: Trash2,
                          danger: true,
                          divider: true,
                          hidden: !canDelete,
                          onClick: () => handleDeleteTask(t),
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contacts Directory */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Phone size={17} color="#173b2d" /> Direktori Kontak Penting & Pemasok Pabrik MARTEN
            </h3>
            <p className="card-desc">Satu lembar kontak cepat untuk tim lapangan, pemasok lokal Nabire, teknisi listrik, dan PLN.</p>
          </div>
        </div>
        <div className="grid-3">
          {contacts.map((c) => (
            <div key={c.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)', background: 'var(--bg-surface-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{c.name}</strong>
                <span className="badge badge-info">{c.category}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>{c.role}</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand-forest)', marginTop: 6 }}>{c.phone}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>{c.notes}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Trail Keamanan & Aktivitas */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <History size={17} color="var(--brand-amber)" /> Audit Trail Keamanan &amp; Tata Kelola ({auditLogs.length})
            </h3>
            <p className="card-desc">Jejak kronologis otomatis seluruh mutasi sistem, login, ganti PIN, persetujuan PR, kontrol K3, dan sinkronisasi.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={load}>
            Muat Ulang Log
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu (UTC)</th>
                <th>Pengguna &amp; Peran</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>Detail Aktivitas</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((a) => (
                <tr key={a.id}>
                  <td className="mono" style={{ fontSize: 11.5 }}>{a.created_at}</td>
                  <td>
                    <strong>{a.full_name}</strong>{' '}
                    <span className="badge badge-neutral mono" style={{ fontSize: 10.5 }}>{a.role}</span>
                  </td>
                  <td><span className="badge badge-info mono">{a.action}</span></td>
                  <td className="mono" style={{ fontSize: 12 }}>{a.entity}{a.entity_id ? ` #${a.entity_id}` : ''}</td>
                  <td style={{ fontSize: 12.5 }}>{a.details}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Belum ada catatan audit.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => { setShowAdd(false); setEditingTaskId(null); }}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleAddTask}>
            <div className="modal-header">
              <h3 className="card-title">{editingTaskId ? 'Edit Tugas 4W1H' : 'Tambah Tugas 4W1H Baru'}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowAdd(false); setEditingTaskId(null); }}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Fase</label>
                  <select value={form.phase} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                    {PHASES.filter((p) => p !== 'ALL').map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="field"><label>Lokasi (WHERE)</label><input value={form.where_loc} onChange={(e) => setForm({ ...form, where_loc: e.target.value })} /></div>
                <div className="field"><label>PJ (WHO - PJ)</label><input value={form.who_pj} onChange={(e) => setForm({ ...form, who_pj: e.target.value })} /></div>
                <div className="field"><label>Pelaksana</label><input value={form.who_executor} onChange={(e) => setForm({ ...form, who_executor: e.target.value })} /></div>
                <div className="field"><label>Tanggal Mulai</label><input type="date" value={form.when_start} onChange={(e) => setForm({ ...form, when_start: e.target.value })} /></div>
                <div className="field"><label>Target Selesai</label><input type="date" value={form.when_end} onChange={(e) => setForm({ ...form, when_end: e.target.value })} /></div>
              </div>
              <div className="field"><label>Tugas (WHAT)</label><input value={form.what_task} onChange={(e) => setForm({ ...form, what_task: e.target.value })} required /></div>
              <div className="field"><label>Alasan (WHY)</label><input value={form.why_reason} onChange={(e) => setForm({ ...form, why_reason: e.target.value })} /></div>
              <div className="field"><label>Cara Pelaksanaan (HOW)</label><input value={form.how_method} onChange={(e) => setForm({ ...form, how_method: e.target.value })} /></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => { setShowAdd(false); setEditingTaskId(null); }}>Batal</button>
              <button type="submit" className="btn btn-primary">{editingTaskId ? 'Simpan Perubahan' : 'Simpan Tugas'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
