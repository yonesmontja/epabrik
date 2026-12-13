import React, { useEffect, useState } from 'react';
import {
  Zap,
  ShieldAlert,
  Wrench,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Flame,
  Plus,
  ShoppingCart,
  Image as ImageIcon,
  Edit3,
  Trash2,
  Clock,
} from 'lucide-react';
import { apiRequest, formatRp } from '../api/client';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';
import MaintenanceCompliancePanel from '../components/MaintenanceCompliancePanel';

const SOP_STEPS = [
  {
    title: 'Tahap 1: Pencampuran Kering di Mixer AGR-MVT100 (Tanpa Air)',
    detail: 'Masukkan jagung kuning, dedak custom, tepung ikan, Mineral-10, Pigmix, serta 100 gram Lignobond bubuk per 50 kg. Aduk kering 5–10 menit hingga homogen.',
  },
  {
    title: 'Tahap 2: Persiapan Air Panas Mendidih (85°C – 95°C)',
    detail: 'Siapkan 7,5 – 9 liter air panas mendidih per 50 kg adonan kering. JANGAN larutkan Lignobond di air karena sudah tercampur kering di Tahap 1.',
  },
  {
    title: 'Tahap 3: Pengadukan Basah di Luar Mixer',
    detail: 'Tuang bahan kering ke bak pengadukan. Siram air panas bertahap sedikit demi sedikit sambil aduk cepat dengan sekop/cangkul agar panas merata ke pati jagung.',
  },
  {
    title: 'Tahap 4: Cek Seed Moisture Meter Adonan (Target 26% – 30%)',
    detail: 'Hentikan penambahan air saat meter membaca 26% – 30% (hangat & bisa dikepal padat tanpa menetes air). Jangan dikejar sampai 42%!',
  },
  {
    title: 'Tahap 5: Pendiaman / Pemeraman (Conditioning 15 – 20 Menit)',
    detail: 'Tutup rapat tumpukan adonan hangat memakai terpal/plastik selama 15–20 menit agar pati jagung mengalami gelatinisasi sempurna & Lignobond aktif maksimal.',
  },
  {
    title: 'Tahap 6: Pencetakan Pelet & Penjemuran Green House (10% – 11%)',
    detail: 'Cetak di mesin LET180B/LET160B, tampung di nampan jaring, jemur hingga kadar air 10% – 11% (batas jual ≤14%), lalu dinginkan sebelum dikemas.',
  },
];

export default function MesinK3Page({ currentUser, onEmergencyChange, onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [pmData, setPmData] = useState({ summary: { total: 0, overdue: 0, due_soon: 0 }, items: [] });
  const [catalogCat, setCatalogCat] = useState('ALL');
  const [lightboxImg, setLightboxImg] = useState(null);
  const [tab, setTab] = useState('machines');

  // Interactive SOP & Conditioning Timer (default 15 minutes = 900s)
  const [checkedSteps, setCheckedSteps] = useState({});
  const [timerSec, setTimerSec] = useState(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Modals
  const [showOutageModal, setShowOutageModal] = useState(false);
  const [editingOutageId, setEditingOutageId] = useState(null);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [editingMachine, setEditingMachine] = useState(null);

  const canManage = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'].includes(currentUser?.role);
  const canDelete = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(currentUser?.role);

  const [outageForm, setOutageForm] = useState({
    outage_date: new Date().toISOString().slice(0, 10),
    start_time: '11:00',
    end_time: '12:30',
    duration_minutes: 90,
    affected_machines: 'LET180B',
    notes: '',
  });

  const [incForm, setIncForm] = useState({
    incident_date: new Date().toISOString().slice(0, 10),
    severity: 'Sedang',
    area: 'Area Mixer & Conveyor',
    machine_code: 'CONV-FLEX',
    description: '',
    action_taken: '',
    trigger_stop: false,
  });

  async function load() {
    try {
      const [mRes, cRes, pmRes] = await Promise.all([
        apiRequest('/machines'),
        apiRequest('/machine-catalog'),
        apiRequest('/maintenance').catch(() => ({ summary: { total: 0, overdue: 0, due_soon: 0 }, items: [] })),
      ]);
      setData(mRes);
      setCatalog(cRes);
      setPmData(pmRes);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleLogPmHours(item, addHours) {
    try {
      await apiRequest(`/maintenance/${item.id}`, {
        method: 'PATCH',
        body: { add_hours: addHours },
      });
      onNotify?.(`+${addHours} jam operasi dicatat untuk ${item.machine_code}.`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCompletePm(item) {
    try {
      await apiRequest(`/maintenance/${item.id}`, {
        method: 'PATCH',
        body: { mark_serviced: true },
      });
      onNotify?.(`Servis ${item.machine_code} ditandai selesai & jadwal berikutnya diperbarui!`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleRequestMachinePr(item) {
    try {
      const res = await apiRequest('/purchase-requests', {
        method: 'POST',
        body: {
          item_name: `${item.name} (${item.code})`,
          category: 'Mesin Pakan',
          quantity: 1,
          unit: 'unit',
          estimated_cost: item.price_rp,
          supplier: item.vendor_name || 'Toko Mesin Maksindo Cakung (Mas Edi)',
          notes: `Kapasitas ${item.capacity_spec} · Daya ${item.power_spec} ${item.voltage} · ${item.detail_spec}`,
        },
      });
      onNotify?.(`PR ${res.request.pr_number} dibuat untuk ${item.code} (jalur: ${res.request.approval_tier})`);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          onNotify?.('Waktu pemeraman (conditioning) 15 menit SELESAI — adonan siap masuk mesin pelet!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  async function toggleEmergencyStop() {
    const nextState = !data.emergency_stop;
    if (nextState) {
      const ok = await confirm({
        title: 'Aktifkan STOP PRODUKSI K3?',
        highlight: 'PROSEDUR DARURAT K3 PABRIK',
        message:
          'Seluruh pencatatan batch produksi akan dikunci sementara hingga area mesin dinyatakan aman oleh penanggung jawab.',
        note: 'Segera eskalasi laporan ke Theo → Dion → Pak Eng Go dalam 1 jam.',
        variant: 'warning',
        confirmLabel: 'Aktifkan STOP K3',
      });
      if (!ok) return;
    }
    try {
      await apiRequest('/emergency-stop', { method: 'POST', body: { active: nextState } });
      onEmergencyChange?.(nextState);
      onNotify?.(
        nextState
          ? 'STOP PRODUKSI K3 DIAKTIFKAN! Segera lapor Theo -> Dion -> Pak Eng Go dalam 1 jam.'
          : 'Status STOP PRODUKSI K3 dicabut. Produksi dapat dilanjutkan sesuai SOP.',
        nextState
      );
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function submitOutage(e) {
    e.preventDefault();
    try {
      if (editingOutageId) {
        await apiRequest(`/pln-outages/${editingOutageId}`, { method: 'PATCH', body: outageForm });
        onNotify?.('Log pemadaman PLN diperbarui & analisis genset disesuaikan.');
      } else {
        await apiRequest('/pln-outages', { method: 'POST', body: outageForm });
        onNotify?.('Log pemadaman PLN tercatat dan analisis genset diperbarui.');
      }
      setShowOutageModal(false);
      setEditingOutageId(null);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  function openEditOutage(o) {
    setEditingOutageId(o.id);
    setOutageForm({
      outage_date: o.outage_date || new Date().toISOString().slice(0, 10),
      start_time: o.start_time || '11:00',
      end_time: o.end_time || '12:30',
      duration_minutes: o.duration_minutes || 60,
      affected_machines: o.affected_machines || '',
      notes: o.notes || '',
    });
    setShowOutageModal(true);
  }

  async function deleteOutage(o) {
    const ok = await confirm({
      title: 'Hapus Log Pemadaman PLN',
      highlight: `${o.outage_date} · ${o.duration_minutes} menit`,
      message: 'Catatan pemadaman listrik ini akan dihapus dari riwayat analisis kebutuhan genset.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Log',
    });
    if (!ok) return;
    try {
      await apiRequest(`/pln-outages/${o.id}`, { method: 'DELETE' });
      onNotify?.('Log padam PLN dihapus.');
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function submitEditMachine(e) {
    e.preventDefault();
    if (!editingMachine) return;
    try {
      await apiRequest(`/machines/${editingMachine.id}`, {
        method: 'PATCH',
        body: {
          status: editingMachine.status,
          phase_assignment: editingMachine.phase_assignment,
          schedule_slot: editingMachine.schedule_slot,
          measured_amp_start: editingMachine.measured_amp_start === '' ? null : Number(editingMachine.measured_amp_start),
          measured_amp_idle: editingMachine.measured_amp_idle === '' ? null : Number(editingMachine.measured_amp_idle),
          measured_amp_load: editingMachine.measured_amp_load === '' ? null : Number(editingMachine.measured_amp_load),
          notes: editingMachine.notes,
        },
      });
      onNotify?.(`Status & parameter mesin ${editingMachine.code} diperbarui!`);
      setEditingMachine(null);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function submitIncident(e) {
    e.preventDefault();
    try {
      await apiRequest('/safety-incidents', { method: 'POST', body: incForm });
      onNotify?.('Laporan insiden K3 tercatat & diekalasi ke Theo, Dion, dan Pak Eng Go.', incForm.trigger_stop);
      setShowIncidentModal(false);
      setIncForm({ ...incForm, description: '', action_taken: '' });
      if (incForm.trigger_stop || incForm.severity === 'Tinggi' || incForm.severity === 'Kritis') {
        onEmergencyChange?.(true);
      }
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function resolveIncident(id) {
    try {
      await apiRequest(`/safety-incidents/${id}`, { method: 'PATCH', body: { status: 'Selesai' } });
      onNotify?.('Insiden K3 ditandai Selesai.');
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function deleteIncident(inc) {
    const ok = await confirm({
      title: 'Hapus Catatan Insiden K3',
      highlight: `${inc.incident_date} · ${inc.area}`,
      message: 'Laporan insiden keselamatan kerja ini akan dihapus secara permanen dari log K3 pabrik.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Insiden',
    });
    if (!ok) return;
    try {
      await apiRequest(`/safety-incidents/${inc.id}`, { method: 'DELETE' });
      onNotify?.('Catatan insiden K3 dihapus.');
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (!data) return <div className="card">Memuat data mesin, listrik PLN & K3...</div>;

  const mins = String(Math.floor(timerSec / 60)).padStart(2, '0');
  const secs = String(timerSec % 60).padStart(2, '0');
  const catalogItems = (catalog?.items || []).filter((item) => catalogCat === 'ALL' || item.category === catalogCat);

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Daya Listrik PLN Aktif</span>
          <div className="kpi-value mono">{data.pln_power_va.toLocaleString('id-ID')} VA</div>
          <div className="kpi-meta">Target upgrade 23 kVA 3-fasa ({data.pln_target_date})</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Padam PLN Tercatat</span>
          <div className="kpi-value mono">{data.outage_stats.total_hours} jam</div>
          <div className="kpi-meta">{data.outage_stats.total_events} kejadian ({data.outage_stats.total_minutes} menit)</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Status Kelayakan Genset 11 kVA</span>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: data.outage_stats.total_hours >= 9 ? 'var(--status-warn)' : 'var(--brand-forest)', marginTop: 4 }}>
            {data.outage_stats.genset_recommendation}
          </div>
          <div className="kpi-meta">Titik impas: padam ≥ 9–12 jam/bulan</div>
        </div>
        <div className="kpi-card" style={{ borderColor: data.emergency_stop ? 'var(--status-danger)' : undefined }}>
          <span className="kpi-label">Keselamatan Kerja (K3)</span>
          <div style={{ marginTop: 6 }}>
            <button
              className={`btn ${data.emergency_stop ? 'btn-primary' : 'btn-danger'} btn-sm`}
              onClick={toggleEmergencyStop}
              style={{ width: '100%' }}
            >
              <ShieldAlert size={15} />
              {data.emergency_stop ? 'Cabut STOP PRODUKSI' : 'STOP PRODUKSI (K3)'}
            </button>
          </div>
          <div className="kpi-meta">Keselamatan di atas target (Wewenang Theo)</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="tabs">
          <button className={`tab-btn ${tab === 'machines' ? 'active' : ''}`} onClick={() => setTab('machines')}>
            Mesin Aktif ({data.machines.length})
          </button>
          <button className={`tab-btn ${tab === 'pm' ? 'active' : ''}`} onClick={() => setTab('pm')}>
            Perawatan Mesin / PM ({pmData.items.length}{pmData.summary.overdue > 0 ? ` · ${pmData.summary.overdue} Lewat!` : ''})
          </button>
          <button className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
            Katalog Mesin &amp; Line ({catalog?.items?.length || 21})
          </button>
          <button className={`tab-btn ${tab === 'sop' ? 'active' : ''}`} onClick={() => setTab('sop')}>
            SOP Air Panas &amp; Timer
          </button>
          <button className={`tab-btn ${tab === 'pln' ? 'active' : ''}`} onClick={() => setTab('pln')}>
            Log Padam PLN ({data.outages.length})
          </button>
          <button className={`tab-btn ${tab === 'k3' ? 'active' : ''}`} onClick={() => setTab('k3')}>
            Insiden K3 ({data.incidents.length})
          </button>
          <button className={`tab-btn ${tab === 'cal_parts' ? 'active' : ''}`} onClick={() => setTab('cal_parts')}>
            Kalibrasi &amp; Sparepart
          </button>
          <button className={`tab-btn ${tab === 'loto_bio' ? 'active' : ''}`} onClick={() => setTab('loto_bio')}>
            LOTO Shift &amp; Biosecurity ASF
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={() => setShowOutageModal(true)}>
            <Zap size={14} /> Catat PLN Padam
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => setShowIncidentModal(true)}>
            <Plus size={14} /> Lapor Insiden K3
          </button>
        </div>
      </div>

      {tab === 'cal_parts' && (
        <MaintenanceCompliancePanel mode="cal_parts" user={currentUser} onNotify={onNotify} />
      )}

      {tab === 'loto_bio' && (
        <MaintenanceCompliancePanel mode="loto_bio" user={currentUser} onNotify={onNotify} />
      )}

      {tab === 'pm' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Wrench size={17} color="var(--brand-amber)" /> Jadwal Preventive Maintenance (PM) &amp; Jam Operasi Mesin
              </h2>
              <p className="card-desc">
                Pemantauan jam pakai mesin &amp; tindak lanjut gangguan mesin 4-roller LET180B (catatan 30 Nov).
                {' '}Lewat jadwal: <strong style={{ color: 'var(--status-danger)' }}>{pmData.summary.overdue}</strong> · Mendekati: <strong style={{ color: 'var(--status-warn)' }}>{pmData.summary.due_soon}</strong>
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mesin</th>
                  <th>Tugas Perawatan &amp; Catatan</th>
                  <th className="text-right">Jam Pakai / Interval</th>
                  <th>Status &amp; Jatuh Tempo</th>
                  <th>Aksi Lapangan</th>
                </tr>
              </thead>
              <tbody>
                {pmData.items.map((item) => {
                  const isOverdue = item.computed_status === 'Lewat Jadwal';
                  const isSoon = item.computed_status === 'Mendekati Jadwal';
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="mono" style={{ fontWeight: 800, color: 'var(--brand-forest)' }}>{item.machine_code}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{item.machine_name}</div>
                      </td>
                      <td style={{ maxWidth: 340 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{item.task_name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>{item.notes || '—'}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink-secondary)', marginTop: 2 }}>PIC: {item.performed_by} · Servis terakhir: {item.last_service_date || '—'}</div>
                      </td>
                      <td style={{ minWidth: 165 }}>
                        <div className="mono" style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'right' }}>
                          {item.hours_since_service} / {item.interval_hours} jam ({item.usage_pct}%)
                        </div>
                        <div className="progress-track" style={{ marginTop: 6 }}>
                          <div
                            className={`progress-fill ${isOverdue ? 'danger' : isSoon ? 'amber' : ''}`}
                            style={{ width: `${Math.min(100, item.usage_pct)}%` }}
                          />
                        </div>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)', textAlign: 'right', marginTop: 3 }}>
                          Total HM: {item.current_hours} jam
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${isOverdue ? 'badge-danger' : isSoon ? 'badge-warn' : 'badge-ok'}`}>
                          {item.computed_status}
                        </span>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 4 }}>
                          Due: {item.next_due_date || '—'}
                        </div>
                      </td>
                      <td className="text-right">
                        <RowActionMenu
                          items={[
                            {
                              label: '+4 Jam Operasi',
                              icon: <Clock size={14} />,
                              onClick: () => handleLogPmHours(item, 4),
                            },
                            {
                              label: 'Tandai Selesai Servis',
                              icon: <CheckCircle2 size={14} />,
                              onClick: () => handleCompletePm(item),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'machines' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Wrench size={17} color="#173b2d" /> Daftar Mesin Pabrik MARTEN & Jadwal Giliran PLN
              </h2>
              <p className="card-desc">
                Pada daya 7.700 VA hanya 1 motor besar boleh menyala sekaligus (LET180B prioritas). Klik <strong>⋮</strong> di ujung kanan untuk mengubah status/arus mesin atau perbesar brosur teknis.
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode & Mesin</th>
                  <th>Alokasi Fasa</th>
                  <th className="text-right">Arus (Start / Kosong / Beban)</th>
                  <th>Operator Diizinkan</th>
                  <th>Jadwal Giliran</th>
                  <th>Status</th>
                  <th className="text-right" style={{ width: 52 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.machines.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {m.image_path ? (
                          <img
                            src={m.image_path}
                            alt={m.name}
                            onClick={() => setLightboxImg({ src: m.image_path, title: m.name })}
                            style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)', cursor: 'pointer', flexShrink: 0 }}
                          />
                        ) : null}
                        <div>
                          <div className="mono" style={{ fontWeight: 700 }}>{m.code} · {m.rated_kw} kW</div>
                          <div style={{ fontWeight: 600 }}>{m.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{m.notes}</div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 12 }}>{m.phase_assignment}</td>
                    <td className="text-right mono">
                      {m.measured_amp_load ? `${m.measured_amp_start}A / ${m.measured_amp_idle}A / ${m.measured_amp_load}A` : 'Belum diukur'}
                    </td>
                    <td><strong>{m.allowed_operators}</strong></td>
                    <td style={{ fontSize: 12.5 }}>{m.schedule_slot}</td>
                    <td>
                      <span className={`badge ${m.status === 'Aktif' ? 'badge-ok' : m.status.includes('Perhatian') ? 'badge-danger' : 'badge-warn'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="text-right">
                      <RowActionMenu
                        items={[
                          {
                            label: 'Edit Status & Parameter',
                            icon: <Edit3 size={14} />,
                            onClick: () =>
                              setEditingMachine({
                                id: m.id,
                                code: m.code,
                                name: m.name,
                                status: m.status || 'Aktif',
                                phase_assignment: m.phase_assignment || '',
                                schedule_slot: m.schedule_slot || '',
                                measured_amp_start: m.measured_amp_start ?? '',
                                measured_amp_idle: m.measured_amp_idle ?? '',
                                measured_amp_load: m.measured_amp_load ?? '',
                                notes: m.notes || '',
                              }),
                          },
                          ...(m.image_path
                            ? [
                                {
                                  label: 'Perbesar Foto / Brosur',
                                  icon: <ImageIcon size={14} />,
                                  onClick: () => setLightboxImg({ src: m.image_path, title: m.name }),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'catalog' && catalog && (
        <>
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ImageIcon size={17} color="#173b2d" /> Matriks Stasiun S0–S3 (Line Babi & Line Ayam) — Tabel Kompilasi
                </h2>
                <p className="card-desc">
                  Sumber: paket spesifikasi `mesin_pakan.zip` · Vendor: <strong>{catalog.vendor_info.name}</strong> ({catalog.vendor_info.contact_person} — <span className="mono">{catalog.vendor_info.phone}</span>)
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-outline btn-sm" onClick={() => setLightboxImg({ src: catalog.vendor_card_image, title: 'Kontak Showroom Maksindo Cakung (Mas Edi)' })}>
                  Info Showroom Maksindo
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => setLightboxImg({ src: catalog.compilation_table_image, title: 'Tabel Kompilasi Mesin Line Babi & Ayam' })}>
                  Perbesar Tabel
                </button>
              </div>
            </div>
            <img
              src={catalog.compilation_table_image}
              alt="Tabel Kompilasi Mesin Pakan Line Babi dan Ayam"
              onClick={() => setLightboxImg({ src: catalog.compilation_table_image, title: 'Tabel Kompilasi Mesin Line Babi & Ayam' })}
              style={{ width: '100%', borderRadius: 10, border: '1px solid var(--border-subtle)', cursor: 'zoom-in' }}
            />
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Katalog 21 Spesifikasi Mesin Agrowindo / Maksindo</h3>
                <p className="card-desc">Klik foto brosur untuk melihat spesifikasi detail; klik Ajukan FORM_PR untuk membuat pengajuan pembelian otomatis.</p>
              </div>
              <select
                value={catalogCat}
                onChange={(e) => setCatalogCat(e.target.value)}
                style={{ padding: '7px 11px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13 }}
              >
                <option value="ALL">Semua Kategori ({catalog.items.length})</option>
                <option value="Hammer Mill">Hammer Mill (Penepung)</option>
                <option value="Mixer">Mixer (Vertikal & Horizontal)</option>
                <option value="Pelet Listrik">Pelet Listrik 220V</option>
                <option value="Pelet Listrik 3-Fasa">Pelet Listrik 380V (3-Fasa)</option>
                <option value="Pelet Diesel">Pelet Diesel</option>
              </select>
            </div>

            <div className="grid-3">
              {catalogItems.map((item) => (
                <div
                  key={item.code}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    onClick={() => setLightboxImg({ src: item.image_path, title: `${item.name} — ${formatRp(item.price_rp)}` })}
                    style={{ height: 190, background: '#faf8f4', display: 'grid', placeItems: 'center', cursor: 'zoom-in', borderBottom: '1px solid var(--border-subtle)', position: 'relative' }}
                  >
                    <img src={item.image_path} alt={item.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                    {item.in_use_factory === 1 && (
                      <span className="badge badge-ok" style={{ position: 'absolute', top: 8, right: 8 }}>
                        Terpasang di Pabrik
                      </span>
                    )}
                  </div>
                  <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
                    <div className="sub-box-head">
                      <span className="mono" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brand-forest)', overflowWrap: 'anywhere', minWidth: 0 }}>{item.code}</span>
                      <span className="badge badge-neutral" style={{ flexShrink: 0 }}>{item.category}</span>
                    </div>
                    <strong style={{ fontSize: 13.5, lineHeight: 1.35, overflowWrap: 'break-word' }}>{item.name}</strong>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 800, color: 'var(--brand-amber)' }}>
                      {formatRp(item.price_rp)}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 2, overflowWrap: 'break-word' }}>
                      <div>Kapasitas: <strong>{item.capacity_spec}</strong></div>
                      <div>Daya: <strong>{item.power_spec}</strong> ({item.voltage})</div>
                      <div>Dimensi / Berat: {item.dimensions} · {item.weight_kg}</div>
                      <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{item.detail_spec}</div>
                    </div>
                    <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                      <button className="btn btn-outline btn-sm" style={{ width: '100%' }} onClick={() => handleRequestMachinePr(item)}>
                        <ShoppingCart size={13} /> Ajukan FORM_PR
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {lightboxImg && (
        <div className="modal-backdrop" onClick={() => setLightboxImg(null)}>
          <div className="modal-card" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">{lightboxImg.title}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLightboxImg(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ alignItems: 'center', background: '#faf8f4' }}>
              <img src={lightboxImg.src} alt={lightboxImg.title} style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain', borderRadius: 8 }} />
            </div>
          </div>
        </div>
      )}

      {tab === 'sop' && (
        <div className="grid-asymmetric">
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Flame size={18} color="#c67a19" /> Checklist 6 Tahap Pengadukan Basah & Lignobond (50 kg/Batch)
                </h2>
                <p className="card-desc">Optimasi gelatinisasi pati jagung (56,69%) dengan air panas 85–95°C tanpa tapioka.</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {SOP_STEPS.map((st, idx) => {
                const done = Boolean(checkedSteps[idx]);
                return (
                  <div
                    key={idx}
                    className={`sop-step ${done ? 'done' : ''}`}
                    onClick={() => setCheckedSteps({ ...checkedSteps, [idx]: !done })}
                  >
                    <div className="sop-step-num">{done ? '✓' : idx + 1}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{st.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>{st.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="timer-box">
              <div>
                <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 600 }}>TIMER PEMERAMAN (CONDITIONING TAHAP 5)</div>
                <div className="timer-digits">{mins}:{secs}</div>
                <div style={{ fontSize: 11.5, opacity: 0.8 }}>Tutup rapat terpal 15–20 menit sebelum masuk mesin pelet</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-amber btn-sm" onClick={() => setTimerRunning(!timerRunning)}>
                  {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                  {timerRunning ? 'Jeda' : 'Mulai'}
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => { setTimerRunning(false); setTimerSec(15 * 60); }}>
                  <RotateCcw size={14} /> 15 mnt
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => { setTimerRunning(false); setTimerSec(20 * 60); }}>
                  20 mnt
                </button>
              </div>
            </div>

            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>Perbandingan Cara Lama vs Cara Baru</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      <th>Cara Lama</th>
                      <th>SOP Baru (Aktif)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>Campur Lignobond</td><td>Larut air dingin</td><td><strong>Kering di mixer</strong></td></tr>
                    <tr><td>Suhu Air</td><td>Dingin biasa</td><td><strong>Panas 85–95°C</strong></td></tr>
                    <tr><td>Moisture Adonan</td><td>42% (lembek)</td><td><strong>26% – 30% (kalis)</strong></td></tr>
                    <tr><td>Waktu Tunggu</td><td>Langsung cetak</td><td><strong>Peram 15–20 mnt</strong></td></tr>
                    <tr><td>Moisture Kering</td><td>12% – 14%</td><td><strong>10% – 11% (kokoh)</strong></td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'pln' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Log Pemadaman PLN & MCB Trip</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Waktu</th>
                  <th className="text-right">Durasi</th>
                  <th>Mesin Terhenti</th>
                  <th>Catatan & Pelapor</th>
                  <th className="text-right" style={{ width: 52 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.outages.map((o) => (
                  <tr key={o.id}>
                    <td className="mono">{o.outage_date}</td>
                    <td className="mono">{o.start_time} – {o.end_time} WIT</td>
                    <td className="text-right mono"><strong>{o.duration_minutes} menit</strong></td>
                    <td>{o.affected_machines}</td>
                    <td>{o.notes} <span style={{ color: 'var(--ink-muted)' }}>({o.reported_by})</span></td>
                    <td className="text-right">
                      <RowActionMenu
                        items={[
                          ...(canManage
                            ? [
                                {
                                  label: 'Edit Log Padam',
                                  icon: <Edit3 size={14} />,
                                  onClick: () => openEditOutage(o),
                                },
                              ]
                            : []),
                          ...(canDelete
                            ? [
                                { divider: true },
                                {
                                  label: 'Hapus Log Padam',
                                  icon: <Trash2 size={14} />,
                                  danger: true,
                                  onClick: () => deleteOutage(o),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'k3' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Log Insiden Keselamatan Kerja (K3) & Eskalasi</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal & Area</th>
                  <th>Tingkat</th>
                  <th>Deskripsi & Tindakan</th>
                  <th>Eskalasi</th>
                  <th>Status</th>
                  <th className="text-right" style={{ width: 52 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.incidents.map((inc) => (
                  <tr key={inc.id}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{inc.incident_date}</div>
                      <div style={{ fontSize: 12 }}>{inc.area} ({inc.machine_code || '-'})</div>
                    </td>
                    <td>
                      <span className={`badge ${inc.severity === 'Tinggi' || inc.severity === 'Kritis' ? 'badge-danger' : 'badge-warn'}`}>
                        {inc.severity}
                      </span>
                    </td>
                    <td>
                      <strong>{inc.description}</strong>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>{inc.action_taken}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>{inc.escalated_to}</td>
                    <td>
                      <span className={`badge ${inc.status === 'Selesai' ? 'badge-ok' : 'badge-danger'}`}>{inc.status}</span>
                    </td>
                    <td className="text-right">
                      <RowActionMenu
                        items={[
                          ...(inc.status !== 'Selesai' && canManage
                            ? [
                                {
                                  label: 'Tandai Selesai',
                                  icon: <CheckCircle2 size={14} />,
                                  onClick: () => resolveIncident(inc.id),
                                },
                              ]
                            : []),
                          ...(canDelete
                            ? [
                                ...(inc.status !== 'Selesai' && canManage ? [{ divider: true }] : []),
                                {
                                  label: 'Hapus Insiden',
                                  icon: <Trash2 size={14} />,
                                  danger: true,
                                  onClick: () => deleteIncident(inc),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Machine Modal */}
      {editingMachine && (
        <div className="modal-backdrop" onClick={() => setEditingMachine(null)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitEditMachine}>
            <div className="modal-header">
              <h3 className="card-title">Edit Status & Parameter — {editingMachine.code}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingMachine(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 4 }}>
                Mesin: <strong>{editingMachine.name}</strong>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Status Mesin</label>
                  <select value={editingMachine.status} onChange={(e) => setEditingMachine({ ...editingMachine, status: e.target.value })}>
                    <option value="Aktif">Aktif</option>
                    <option value="Perhatian (Servis)">Perhatian (Servis)</option>
                    <option value="Standby">Standby</option>
                    <option value="Nonaktif / Rusak">Nonaktif / Rusak</option>
                  </select>
                </div>
                <div className="field">
                  <label>Alokasi Fasa</label>
                  <input value={editingMachine.phase_assignment} onChange={(e) => setEditingMachine({ ...editingMachine, phase_assignment: e.target.value })} />
                </div>
                <div className="field">
                  <label>Arus Start (A)</label>
                  <input type="number" step="0.1" value={editingMachine.measured_amp_start} onChange={(e) => setEditingMachine({ ...editingMachine, measured_amp_start: e.target.value })} />
                </div>
                <div className="field">
                  <label>Arus Kosong (A)</label>
                  <input type="number" step="0.1" value={editingMachine.measured_amp_idle} onChange={(e) => setEditingMachine({ ...editingMachine, measured_amp_idle: e.target.value })} />
                </div>
                <div className="field">
                  <label>Arus Beban (A)</label>
                  <input type="number" step="0.1" value={editingMachine.measured_amp_load} onChange={(e) => setEditingMachine({ ...editingMachine, measured_amp_load: e.target.value })} />
                </div>
                <div className="field">
                  <label>Jadwal Giliran PLN</label>
                  <input value={editingMachine.schedule_slot} onChange={(e) => setEditingMachine({ ...editingMachine, schedule_slot: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Catatan Teknis & Verifikasi</label>
                <textarea rows="3" value={editingMachine.notes} onChange={(e) => setEditingMachine({ ...editingMachine, notes: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setEditingMachine(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Perubahan Mesin</button>
            </div>
          </form>
        </div>
      )}

      {/* PLN Outage Modal */}
      {showOutageModal && (
        <div className="modal-backdrop" onClick={() => { setShowOutageModal(false); setEditingOutageId(null); }}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitOutage}>
            <div className="modal-header">
              <h3 className="card-title">{editingOutageId ? 'Edit Log Pemadaman PLN' : 'Catat Pemadaman PLN / MCB Trip'}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowOutageModal(false); setEditingOutageId(null); }}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Tanggal</label><input type="date" value={outageForm.outage_date} onChange={(e) => setOutageForm({ ...outageForm, outage_date: e.target.value })} required /></div>
                <div className="field"><label>Durasi (menit)</label><input type="number" min="1" value={outageForm.duration_minutes} onChange={(e) => setOutageForm({ ...outageForm, duration_minutes: e.target.value })} required /></div>
                <div className="field"><label>Jam Mulai</label><input type="time" value={outageForm.start_time} onChange={(e) => setOutageForm({ ...outageForm, start_time: e.target.value })} /></div>
                <div className="field"><label>Jam Selesai</label><input type="time" value={outageForm.end_time} onChange={(e) => setOutageForm({ ...outageForm, end_time: e.target.value })} /></div>
              </div>
              <div className="field"><label>Mesin Terhenti</label><input value={outageForm.affected_machines} onChange={(e) => setOutageForm({ ...outageForm, affected_machines: e.target.value })} /></div>
              <div className="field"><label>Catatan</label><input value={outageForm.notes} onChange={(e) => setOutageForm({ ...outageForm, notes: e.target.value })} /></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => { setShowOutageModal(false); setEditingOutageId(null); }}>Batal</button>
              <button type="submit" className="btn btn-primary">{editingOutageId ? 'Simpan Perubahan' : 'Simpan Log PLN'}</button>
            </div>
          </form>
        </div>
      )}

      {/* K3 Incident Modal */}
      {showIncidentModal && (
        <div className="modal-backdrop" onClick={() => setShowIncidentModal(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitIncident}>
            <div className="modal-header">
              <h3 className="card-title">Lapor Insiden Keselamatan Kerja (K3)</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowIncidentModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field"><label>Tanggal</label><input type="date" value={incForm.incident_date} onChange={(e) => setIncForm({ ...incForm, incident_date: e.target.value })} required /></div>
                <div className="field">
                  <label>Tingkat Keparahan</label>
                  <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })}>
                    <option value="Ringan">Ringan / Near Miss</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi (Auto STOP Produksi)</option>
                    <option value="Kritis">Kritis (Auto STOP Produksi)</option>
                  </select>
                </div>
                <div className="field"><label>Area Kejadian</label><input value={incForm.area} onChange={(e) => setIncForm({ ...incForm, area: e.target.value })} /></div>
                <div className="field"><label>Kode Mesin</label><input value={incForm.machine_code} onChange={(e) => setIncForm({ ...incForm, machine_code: e.target.value })} /></div>
              </div>
              <div className="field"><label>Kronologi Insiden</label><textarea rows="3" value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} required /></div>
              <div className="field"><label>Tindakan Pengamanan Segera</label><input value={incForm.action_taken} onChange={(e) => setIncForm({ ...incForm, action_taken: e.target.value })} /></div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={incForm.trigger_stop} onChange={(e) => setIncForm({ ...incForm, trigger_stop: e.target.checked })} />
                <span>Aktifkan kunci <strong>STOP PRODUKSI</strong> segera</span>
              </label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowIncidentModal(false)}>Batal</button>
              <button type="submit" className="btn btn-danger">Kirim & Eskalasi K3</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
