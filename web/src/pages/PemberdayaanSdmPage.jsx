import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Award,
  GraduationCap,
  CalendarCheck2,
  CalendarDays,
  GanttChartSquare,
  BookMarked,
  ClipboardCheck,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Star,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';

const SKILL_DOMAINS = [
  { key: 'skill_formulasi', avgKey: 'formulasi', label: 'Formulasi & Nutrisi' },
  { key: 'skill_sop_air_panas', avgKey: 'sop_air_panas', label: 'SOP Air Panas & Lignobond' },
  { key: 'skill_mesin', avgKey: 'mesin', label: 'Operasi & Kalibrasi Mesin' },
  { key: 'skill_k3_listrik', avgKey: 'k3_listrik', label: 'K3 & Manajemen Listrik' },
  { key: 'skill_qc_yield', avgKey: 'qc_yield', label: 'QC Kadar Air & Yield' },
  { key: 'skill_manajemen', avgKey: 'manajemen', label: 'Kepemimpinan & Laporan' },
];

const DEPARTMENTS = [
  'Produksi & QC',
  'Mesin & Listrik',
  'Manajemen & K3',
  'Gudang & Logistik',
  'Komersial & Kas',
  'Riset & Formulasi',
];

const EVENT_COLORS = {
  'Shift Produksi': '#1b4d3e',
  'Evaluasi TDU': '#7c3aed',
  Pelatihan: '#0284c7',
  Maintenance: '#d97706',
  Koordinasi: '#0f766e',
  'Libur / Standby': '#64748b',
};

const ATTENDANCE_BADGE = {
  Hadir: 'badge-ok',
  Lembur: 'badge-info',
  'Tugas Luar': 'badge-info',
  Izin: 'badge-warn',
  Sakit: 'badge-danger',
  'Tidak Hadir': 'badge-danger',
};

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function defaultSkillRelevance(enabled = true) {
  return {
    skill_formulasi: enabled,
    skill_sop_air_panas: enabled,
    skill_mesin: enabled,
    skill_k3_listrik: enabled,
    skill_qc_yield: enabled,
    skill_manajemen: enabled,
  };
}

function emptyStaffForm(defaultMentor = 'Theo') {
  return {
    isNew: true,
    username: '',
    full_name: '',
    role_title: '',
    department: 'Produksi & QC',
    phone: '',
    join_date: new Date().toISOString().slice(0, 10),
    employment_stage: 'Aktif',
    career_target: '',
    certified_operator: 0,
    functions_text: '',
    role_responsibilities: '',
    skill_assessment_enabled: 1,
    skill_relevance: defaultSkillRelevance(true),
    skill_formulasi: 60,
    skill_sop_air_panas: 60,
    skill_mesin: 60,
    skill_k3_listrik: 60,
    skill_qc_yield: 60,
    skill_manajemen: 60,
    mentor_name: defaultMentor,
    empowerment_notes: '',
  };
}

function calcTduPreview(teori, praktik, sikap) {
  const t = Math.max(0, Math.min(100, Number(teori || 0)));
  const p = Math.max(0, Math.min(100, Number(praktik || 0)));
  const s = Math.max(0, Math.min(100, Number(sikap || 0)));
  const total = Math.round((t * 0.3 + p * 0.5 + s * 0.2) * 10) / 10;
  const grade =
    total >= 85
      ? 'A — Kompeten Unggul'
      : total >= 75
      ? 'B — Kompeten'
      : total >= 60
      ? 'C — Perlu Pembinaan'
      : 'D — Belum Kompeten';
  const pass = total >= 75 ? 'Lulus' : 'Remedial';
  return { total, grade, pass };
}

export default function PemberdayaanSdmPage({ currentUser, onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('staff');
  const [loading, setLoading] = useState(true);

  // Staff CRUD modal
  const [staffModal, setStaffModal] = useState(null);
  const [savingStaff, setSavingStaff] = useState(false);

  // Role & Function mapping modal
  const [roleModal, setRoleModal] = useState(null);

  // Calendar state
  const [calMonth, setCalMonth] = useState({ year: 2026, month: 11 }); // 0-indexed: 11 = Desember 2026
  const [calModal, setCalModal] = useState(null);

  // Gantt modal
  const [ganttModal, setGanttModal] = useState(null);

  // Log Book filter & modal
  const [lbStaffFilter, setLbStaffFilter] = useState('ALL');
  const [lbModal, setLbModal] = useState(null);

  // TDU modal
  const [tduModal, setTduModal] = useState(null);

  // Training & Attendance modals
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [trainingForm, setTrainingForm] = useState({
    training_date: new Date().toISOString().slice(0, 10),
    trainee_name: '',
    topic: '',
    skill_domain: 'SOP & Teknis',
    trainer_name: currentUser?.full_name || 'Dion',
    duration_hours: 2,
    score: 85,
    outcome: 'Lulus',
    notes: '',
  });
  const [showAttModal, setShowAttModal] = useState(false);
  const [attForm, setAttForm] = useState({
    log_date: new Date().toISOString().slice(0, 10),
    member_name: '',
    status: 'Hadir',
    shift: 'Pagi',
    overtime_hours: 0,
    notes: '',
  });

  async function loadHr() {
    setLoading(true);
    try {
      const res = await apiRequest('/hr');
      setData(res);
      if (res.profiles?.length && !trainingForm.trainee_name) {
        setTrainingForm((prev) => ({ ...prev, trainee_name: res.profiles[0].full_name }));
        setAttForm((prev) => ({ ...prev, member_name: res.profiles[0].full_name }));
      }
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHr();
  }, []);

  const kpi = data?.kpi || {};
  const domainAvg = data?.domain_averages || {};
  const profiles = data?.profiles || [];
  const roleMappings = data?.role_mappings || [];
  const calendar = data?.calendar || [];
  const gantt = data?.gantt || [];
  const logbook = data?.logbook || [];
  const tdu = data?.tdu || [];
  const trainings = data?.trainings || [];
  const attendance = data?.attendance || [];

  const staffNameByUser = useMemo(() => {
    const map = {};
    profiles.forEach((p) => {
      map[p.username] = p.full_name;
    });
    return map;
  }, [profiles]);

  // ========== STAFF CRUD ==========
  async function handleSaveStaff(e) {
    e.preventDefault();
    if (!staffModal) return;
    setSavingStaff(true);
    try {
      const payload = {
        full_name: staffModal.full_name,
        role_title: staffModal.role_title,
        department: staffModal.department,
        phone: staffModal.phone,
        join_date: staffModal.join_date,
        employment_stage: staffModal.employment_stage,
        career_target: staffModal.career_target,
        certified_operator: Boolean(staffModal.certified_operator),
        functions: staffModal.functions_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        role_responsibilities: staffModal.role_responsibilities,
        skill_assessment_enabled: Number(staffModal.skill_assessment_enabled ?? 1) !== 0,
        skill_relevance: staffModal.skill_relevance || defaultSkillRelevance(Number(staffModal.skill_assessment_enabled ?? 1) !== 0),
        skill_formulasi: Number(staffModal.skill_formulasi),
        skill_sop_air_panas: Number(staffModal.skill_sop_air_panas),
        skill_mesin: Number(staffModal.skill_mesin),
        skill_k3_listrik: Number(staffModal.skill_k3_listrik),
        skill_qc_yield: Number(staffModal.skill_qc_yield),
        skill_manajemen: Number(staffModal.skill_manajemen),
        mentor_name: staffModal.mentor_name,
        empowerment_notes: staffModal.empowerment_notes,
      };
      if (staffModal.isNew) {
        await apiRequest('/hr/profiles', { method: 'POST', body: payload });
        onNotify?.(`Staf baru "${payload.full_name}" berhasil ditambahkan!`);
      } else {
        await apiRequest(`/hr/profiles/${staffModal.username}`, { method: 'PATCH', body: payload });
        onNotify?.(`Data & fungsi staf "${payload.full_name}" berhasil diperbarui!`);
      }
      setStaffModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingStaff(false);
    }
  }

  async function handleDeleteStaff(p) {
    const ok = await confirm({
      title: 'Hapus Profil Staf SDM',
      highlight: p.full_name,
      message: 'Profil staf beserta seluruh pemetaan fungsi dan perannya akan dihapus dari daftar SDM pabrik.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Staf',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/profiles/${p.username}`, { method: 'DELETE' });
      onNotify?.(`Staf "${p.full_name}" telah dihapus.`);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== ROLE MAPPING CRUD ==========
  async function handleSaveRoleMapping(e) {
    e.preventDefault();
    try {
      if (roleModal.id) {
        await apiRequest(`/hr/role-mappings/${roleModal.id}`, { method: 'PATCH', body: roleModal });
        onNotify?.('Pemetaan fungsi & peran diperbarui!');
      } else {
        await apiRequest('/hr/role-mappings', { method: 'POST', body: roleModal });
        onNotify?.('Pemetaan fungsi & peran ditambahkan!');
      }
      setRoleModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteRoleMapping(id) {
    const ok = await confirm({
      title: 'Hapus Pemetaan Fungsi & Peran',
      message: 'Baris pemetaan fungsi dan tanggung jawab peran SDM ini akan dihapus secara permanen.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Pemetaan',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/role-mappings/${id}`, { method: 'DELETE' });
      onNotify?.('Pemetaan peran dihapus.');
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== WORK CALENDAR CRUD ==========
  async function handleSaveCalendar(e) {
    e.preventDefault();
    try {
      if (calModal.id) {
        await apiRequest(`/hr/calendar/${calModal.id}`, { method: 'PATCH', body: calModal });
        onNotify?.('Agenda kalender kerja diperbarui!');
      } else {
        await apiRequest('/hr/calendar', { method: 'POST', body: calModal });
        onNotify?.('Agenda kalender kerja ditambahkan!');
      }
      setCalModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCycleCalendarStatus(ev) {
    const order = ['Terjadwal', 'Berjalan', 'Selesai'];
    const next = order[(order.indexOf(ev.status) + 1) % order.length];
    try {
      await apiRequest(`/hr/calendar/${ev.id}`, { method: 'PATCH', body: { status: next } });
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteCalendar(id) {
    const ok = await confirm({
      title: 'Hapus Agenda Kalender Kerja',
      message: 'Agenda kerja yang dipilih akan dihapus permanen dari kalender operasional SDM.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Agenda',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/calendar/${id}`, { method: 'DELETE' });
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== GANTT CHART CRUD ==========
  async function handleSaveGantt(e) {
    e.preventDefault();
    try {
      if (ganttModal.id) {
        await apiRequest(`/hr/gantt/${ganttModal.id}`, { method: 'PATCH', body: ganttModal });
        onNotify?.('Item Gantt Chart diperbarui!');
      } else {
        await apiRequest('/hr/gantt', { method: 'POST', body: ganttModal });
        onNotify?.('Program baru ditambahkan ke Gantt Chart!');
      }
      setGanttModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteGantt(id) {
    const ok = await confirm({
      title: 'Hapus Program Gantt Chart',
      message: 'Baris program ini akan dihapus permanen dari jadwal Gantt Chart pemberdayaan SDM.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Program',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/gantt/${id}`, { method: 'DELETE' });
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== LOG BOOK CRUD ==========
  async function handleSaveLogbook(e) {
    e.preventDefault();
    try {
      if (lbModal.id) {
        await apiRequest(`/hr/logbook/${lbModal.id}`, { method: 'PATCH', body: lbModal });
        onNotify?.('Log Book diperbarui!');
      } else {
        await apiRequest('/hr/logbook', { method: 'POST', body: lbModal });
        onNotify?.('Catatan Log Book disimpan!');
      }
      setLbModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleApproveLogbook(entry) {
    try {
      await apiRequest(`/hr/logbook/${entry.id}`, {
        method: 'PATCH',
        body: { supervisor_signoff: `${currentUser?.full_name || 'PJ'} (Disetujui)` },
      });
      onNotify?.('Log Book diverifikasi supervisor!');
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteLogbook(id) {
    const ok = await confirm({
      title: 'Hapus Catatan Log Book',
      message: 'Entri Log Book harian SDM ini akan dihapus secara permanen.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Catatan',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/logbook/${id}`, { method: 'DELETE' });
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== TDU CRUD ==========
  async function handleSaveTdu(e) {
    e.preventDefault();
    try {
      if (tduModal.id) {
        await apiRequest(`/hr/tdu/${tduModal.id}`, { method: 'PATCH', body: tduModal });
        onNotify?.('Hasil Test & Ukur (TDU) diperbarui!');
      } else {
        await apiRequest('/hr/tdu', { method: 'POST', body: tduModal });
        onNotify?.('Hasil Test & Ukur (TDU) berhasil disimpan!');
      }
      setTduModal(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDeleteTdu(id) {
    const ok = await confirm({
      title: 'Hapus Evaluasi Test & Ukur (TDU)',
      message: 'Data hasil evaluasi kompetensi TDU ini akan dihapus secara permanen.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Evaluasi',
    });
    if (!ok) return;
    try {
      await apiRequest(`/hr/tdu/${id}`, { method: 'DELETE' });
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== TRAINING & ATTENDANCE ==========
  async function handleAddTraining(e) {
    e.preventDefault();
    try {
      await apiRequest('/hr/trainings', { method: 'POST', body: trainingForm });
      onNotify?.(`Pelatihan untuk ${trainingForm.trainee_name} berhasil dicatat!`);
      setShowTrainingModal(false);
      setTrainingForm((prev) => ({ ...prev, topic: '', notes: '' }));
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleAddAttendance(e) {
    e.preventDefault();
    try {
      await apiRequest('/hr/attendance', { method: 'POST', body: attForm });
      onNotify?.(`Kehadiran ${attForm.member_name} (${attForm.status}) berhasil dicatat!`);
      setShowAttModal(false);
      setAttForm((prev) => ({ ...prev, notes: '' }));
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  // ========== CALENDAR GRID COMPUTATION ==========
  const calendarDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(calMonth.year, calMonth.month, 1));
    const daysInMonth = new Date(Date.UTC(calMonth.year, calMonth.month + 1, 0)).getUTCDate();
    // Monday-first offset (Mon=0 ... Sun=6)
    const startOffset = (firstDay.getUTCDay() + 6) % 7;
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = calendar.filter((ev) => ev.event_date <= iso && (ev.end_date || ev.event_date) >= iso);
      cells.push({ day: d, iso, events: dayEvents });
    }
    return cells;
  }, [calMonth, calendar]);

  const monthPrefix = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}`;
  const monthEvents = useMemo(
    () => calendar.filter((ev) => (ev.event_date || '').startsWith(monthPrefix) || (ev.end_date || '').startsWith(monthPrefix)),
    [calendar, monthPrefix]
  );

  // ========== GANTT TIMELINE COMPUTATION ==========
  const ganttBounds = useMemo(() => {
    if (!gantt.length) {
      const min = new Date('2026-11-01T00:00:00Z').getTime();
      const max = new Date('2027-01-31T00:00:00Z').getTime();
      return { min, max, span: max - min, ticks: [] };
    }
    const starts = gantt.map((g) => new Date(`${g.start_date}T00:00:00Z`).getTime()).filter((n) => !Number.isNaN(n));
    const ends = gantt.map((g) => new Date(`${g.end_date}T00:00:00Z`).getTime()).filter((n) => !Number.isNaN(n));
    const min = Math.min(...starts);
    const max = Math.max(...ends, min + 86400000 * 14);
    const span = Math.max(86400000, max - min);

    const ticks = [];
    const cur = new Date(min);
    cur.setUTCDate(1);
    while (cur.getTime() <= max + 86400000 * 15) {
      const pct = Math.max(0, Math.min(100, ((cur.getTime() - min) / span) * 100));
      ticks.push({
        label: `${MONTH_NAMES[cur.getUTCMonth()].slice(0, 3)} ${cur.getUTCFullYear()}`,
        pct,
      });
      cur.setUTCMonth(cur.getUTCMonth() + 1);
      if (ticks.length > 14) break;
    }
    return { min, max, span, ticks };
  }, [gantt]);

  const filteredLogbook = useMemo(
    () => (lbStaffFilter === 'ALL' ? logbook : logbook.filter((l) => l.staff_name === lbStaffFilter)),
    [logbook, lbStaffFilter]
  );

  if (loading && !data) {
    return (
      <div className="card">
        <div className="muted">Memuat modul Pemberdayaan SDM & TDU Pabrik MARTEN...</div>
      </div>
    );
  }

  const tduPreview = tduModal
    ? calcTduPreview(tduModal.score_teori, tduModal.score_praktik, tduModal.score_sikap)
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Banner */}
      <div
        className="card"
        style={{
          borderLeft: '4px solid var(--brand-forest)',
          background: 'linear-gradient(135deg, rgba(27, 77, 62, 0.08), rgba(217, 119, 6, 0.06))',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Users size={20} style={{ color: 'var(--brand-forest)' }} />
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                Pemberdayaan SDM, Pemetaan Peran & Sistem Test-Ukur (TDU)
              </h2>
            </div>
            <div className="muted" style={{ fontSize: '0.86rem', maxWidth: 850 }}>
              Seluruh data staf bersifat <strong>dinamis (bisa ditambah, diubah, dihapus, & dipetakan fungsi/perannya)</strong> — dilengkapi <strong>Kalender Kerja</strong>, <strong>Gantt Chart</strong>, <strong>Log Book Harian</strong>, dan <strong>Sistem Test &amp; Ukur (TDU)</strong> berbobot otomatis yang terhubung ke Matriks Kompetensi.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setStaffModal(emptyStaffForm(currentUser?.full_name || 'Theo'))}
            >
              <Plus size={15} /> Tambah Staf Baru
            </button>
            <button
              type="button"
              className="btn btn-amber btn-sm"
              onClick={() =>
                setTduModal({
                  test_date: new Date().toISOString().slice(0, 10),
                  staff_name: profiles[0]?.full_name || '',
                  test_title: '',
                  category: 'Praktik Mesin Pelet',
                  evaluator_name: currentUser?.full_name || 'Dion',
                  score_teori: 80,
                  score_praktik: 85,
                  score_sikap: 85,
                  target_metric: '',
                  actual_metric: '',
                  feedback_notes: '',
                  follow_up_plan: '',
                  sync_to_profile: true,
                })
              }
            >
              <ClipboardCheck size={15} /> Input Test &amp; Ukur (TDU)
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Staf Aktif &amp; Peran</div>
          <div className="kpi-value">{kpi.total_team || 0} Staf</div>
          <div className="kpi-sub">{kpi.role_mappings_count || 0} pemetaan fungsi · {kpi.certified_count || 0} tersertifikasi</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Rata-Rata Skor TDU</div>
          <div className="kpi-value">{kpi.tdu_avg_score || 0} / 100</div>
          <div className="kpi-sub">{kpi.tdu_pass_count || 0}/{kpi.tdu_count || 0} lulus ({kpi.tdu_pass_rate_pct || 0}%)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Progres Gantt SDM</div>
          <div className="kpi-value">{kpi.gantt_avg_progress || 0}%</div>
          <div className="kpi-sub">{kpi.gantt_count || 0} program · {kpi.calendar_count || 0} agenda kalender</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Kompetensi &amp; Log Book</div>
          <div className="kpi-value">{kpi.team_avg_skill || 0} / 100</div>
          <div className="kpi-sub">{kpi.logbook_count || 0} entri log book · {kpi.total_training_hours || 0} jam latih</div>
        </div>
      </div>

      {/* 6 Navigation Tabs */}
      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'staff' ? 'active' : ''}`} onClick={() => setTab('staff')}>
          <Users size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          1. Staf &amp; Pemetaan Peran ({profiles.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'tdu' ? 'active' : ''}`} onClick={() => setTab('tdu')}>
          <ClipboardCheck size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          2. Test &amp; Ukur / TDU ({tdu.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'calendar' ? 'active' : ''}`} onClick={() => setTab('calendar')}>
          <CalendarDays size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          3. Kalender Kerja ({calendar.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'gantt' ? 'active' : ''}`} onClick={() => setTab('gantt')}>
          <GanttChartSquare size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          4. Gantt Chart ({gantt.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'logbook' ? 'active' : ''}`} onClick={() => setTab('logbook')}>
          <BookMarked size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          5. Log Book ({logbook.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'training_att' ? 'active' : ''}`} onClick={() => setTab('training_att')}>
          <GraduationCap size={15} style={{ marginRight: 5, verticalAlign: -2 }} />
          6. Pelatihan &amp; Kehadiran
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: DYNAMIC STAFF CRUD + ROLE & FUNCTION MAPPING (RACI)        */}
      {/* ================================================================= */}
      {tab === 'staff' && (
        <>
          {/* Collective Skill Gap Summary */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Peta Kompetensi Kolektif Tim (6 Domain)</h3>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setStaffModal(emptyStaffForm(currentUser?.full_name || 'Theo'))}
              >
                <Plus size={14} /> Tambah Staf Baru
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10 }}>
              {SKILL_DOMAINS.map((d) => {
                const score = Number(domainAvg[d.avgKey] || 0);
                const barColor = score >= 75 ? 'var(--brand-forest)' : score >= 60 ? 'var(--brand-amber)' : '#dc2626';
                return (
                  <div key={d.key} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 6 }}>
                      <strong>{d.label}</strong>
                      <span style={{ fontWeight: 700, color: barColor }}>{score}%</span>
                    </div>
                    <div style={{ height: 7, borderRadius: 99, background: 'var(--bg-muted)', overflow: 'hidden' }}>
                      <div style={{ width: `${score}%`, height: '100%', background: barColor, borderRadius: 99 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Editable Staff Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
            {profiles.map((p) => (
              <div key={p.username} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1rem' }}>{p.full_name}</strong>
                      <span className="badge badge-info">{p.department || 'Produksi & QC'}</span>
                      {p.certified_operator === 1 ? (
                        <span className="badge badge-ok">
                          <CheckCircle2 size={11} style={{ marginRight: 3 }} /> Tersertifikasi
                        </span>
                      ) : (
                        <span className="badge badge-warn">{p.employment_stage}</span>
                      )}
                    </div>
                    <div className="muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                      {p.role_title} {p.phone ? `· ${p.phone}` : ''}
                    </div>
                  </div>
                  {p.avg_skill !== null && p.avg_skill !== undefined && Number(p.skill_assessment_enabled ?? 1) !== 0 ? (
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-forest)' }}>{p.avg_skill}</div>
                      <div className="muted" style={{ fontSize: '0.72rem' }}>
                        {p.relevant_skill_count && p.relevant_skill_count < 6
                          ? `Rata² (${p.relevant_skill_count}/6 relevan)`
                          : 'Rata² Skill'}
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                        Non-Pabrik · N/A
                      </span>
                    </div>
                  )}
                </div>

                {/* Mapped Functions Chips */}
                {p.functions?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {p.functions.map((fn, idx) => (
                      <span key={idx} className="badge badge-info" style={{ fontSize: '0.72rem', fontWeight: 500 }}>
                        {fn}
                      </span>
                    ))}
                  </div>
                )}

                {/* 6 Skills (with Relevant / Not Relevant visual state) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {SKILL_DOMAINS.map((d) => {
                    const globalOn = Number(p.skill_assessment_enabled ?? 1) !== 0;
                    const isRelevant = globalOn && (p.skill_relevance ? p.skill_relevance[d.key] !== false : true);
                    const v = Number(p[d.key] || 0);
                    const c = v >= 75 ? 'var(--brand-forest)' : v >= 55 ? 'var(--brand-amber)' : '#dc2626';
                    return (
                      <div key={d.key} style={{ opacity: isRelevant ? 1 : 0.45 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 2 }}>
                          <span className="muted">{d.label}</span>
                          {isRelevant ? (
                            <strong>{v}</strong>
                          ) : (
                            <span className="muted" style={{ fontSize: '0.72rem', fontStyle: 'italic' }}>
                              Tidak Relevan
                            </span>
                          )}
                        </div>
                        <div style={{ height: 5, borderRadius: 99, background: 'var(--bg-muted)', overflow: 'hidden' }}>
                          {isRelevant && (
                            <div style={{ width: `${v}%`, height: '100%', background: c, borderRadius: 99 }} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: '0.8rem', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)' }}>
                  <div><strong>Target Karier:</strong> {p.career_target || '-'} · <strong>Mentor:</strong> {p.mentor_name || '-'}</div>
                  {p.role_responsibilities && <div style={{ marginTop: 3 }}><strong>Peran:</strong> {p.role_responsibilities}</div>}
                  {p.empowerment_notes && <div className="muted" style={{ marginTop: 3 }}>{p.empowerment_notes}</div>}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setStaffModal({
                        ...p,
                        isNew: false,
                        functions_text: (p.functions || []).join(', '),
                        skill_assessment_enabled: Number(p.skill_assessment_enabled ?? 1),
                        skill_relevance: p.skill_relevance || defaultSkillRelevance(Number(p.skill_assessment_enabled ?? 1) !== 0),
                      })
                    }
                  >
                    <Edit3 size={14} /> Ubah Staf &amp; Fungsi
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.35)' }}
                    onClick={() => handleDeleteStaff(p)}
                  >
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Role & Function Mapping Table (RACI) */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>
                  <GitBranch size={16} style={{ marginRight: 6, verticalAlign: -2 }} />
                  Pemetaan Fungsi, Peran &amp; KPI (Matriks RACI Dinamis)
                </h3>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Petakan siapa memegang tanggung jawab Accountable (A), Responsible (R), Consulted (C), atau Informed (I) di tiap proses pabrik.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  setRoleModal({
                    staff_username: profiles[0]?.username || '',
                    function_area: '',
                    role_level: 'R — Pelaksana Utama (Responsible)',
                    responsibility: '',
                    primary_kpi: '',
                  })
                }
              >
                <Plus size={14} /> Petakan Fungsi &amp; Peran
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Staf</th>
                    <th>Bidang Fungsi</th>
                    <th>Level Peran (RACI)</th>
                    <th>Uraian Tanggung Jawab</th>
                    <th>KPI Utama</th>
                    <th className="text-right" style={{ width: 52 }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {roleMappings.map((m) => (
                    <tr key={m.id}>
                      <td><strong>{staffNameByUser[m.staff_username] || m.staff_username}</strong></td>
                      <td>{m.function_area}</td>
                      <td>
                        <span className={`badge ${m.role_level.startsWith('A') ? 'badge-ok' : m.role_level.startsWith('R') ? 'badge-info' : 'badge-warn'}`}>
                          {m.role_level}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.83rem' }}>{m.responsibility}</td>
                      <td style={{ fontSize: '0.82rem' }}>{m.primary_kpi || '-'}</td>
                      <td className="text-right">
                        <RowActionMenu
                          items={[
                            {
                              label: 'Edit Pemetaan Peran',
                              icon: <Edit3 size={14} />,
                              onClick: () => setRoleModal({ ...m }),
                            },
                            { divider: true },
                            {
                              label: 'Hapus Pemetaan',
                              icon: <Trash2 size={14} />,
                              danger: true,
                              onClick: () => handleDeleteRoleMapping(m.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                  {!roleMappings.length && (
                    <tr>
                      <td colSpan={6} className="muted">Belum ada pemetaan fungsi. Klik "+ Petakan Fungsi & Peran".</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SISTEM TEST DAN UKUR (TDU) SDM                             */}
      {/* ================================================================= */}
      {tab === 'tdu' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.04rem' }}>Sistem Test dan Ukur (TDU) Kompetensi SDM</h3>
              <div className="muted" style={{ fontSize: '0.83rem', marginTop: 2 }}>
                Skor Akhir dihitung otomatis: <strong>30% Teori + 50% Praktik Lapangan + 20% Sikap/K3</strong> (Batas Lulus ≥ 75). Skor dapat disinkronkan langsung ke Matriks Kompetensi Staf.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                setTduModal({
                  test_date: new Date().toISOString().slice(0, 10),
                  staff_name: profiles[0]?.full_name || '',
                  test_title: '',
                  category: 'Praktik Mesin Pelet',
                  evaluator_name: currentUser?.full_name || 'Dion',
                  score_teori: 80,
                  score_praktik: 85,
                  score_sikap: 85,
                  target_metric: '',
                  actual_metric: '',
                  feedback_notes: '',
                  follow_up_plan: '',
                  sync_to_profile: true,
                })
              }
            >
              <Plus size={14} /> Input Evaluasi TDU Baru
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Kode &amp; Tgl</th>
                  <th>Staf</th>
                  <th>Materi Uji &amp; Kategori</th>
                  <th>Teori / Praktik / Sikap</th>
                  <th>Skor Akhir &amp; Grade</th>
                  <th>Target vs Aktual</th>
                  <th>Tindak Lanjut</th>
                  <th className="text-right" style={{ width: 52 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tdu.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <strong className="mono">{x.test_code}</strong>
                      <div className="muted" style={{ fontSize: '0.75rem' }}>{x.test_date}</div>
                    </td>
                    <td>
                      <strong>{x.staff_name}</strong>
                      <div className="muted" style={{ fontSize: '0.75rem' }}>Penguji: {x.evaluator_name}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{x.test_title}</div>
                      <span className="badge badge-info" style={{ fontSize: '0.7rem', marginTop: 3 }}>{x.category}</span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>
                      T:{x.score_teori} · P:{x.score_praktik} · S:{x.score_sikap}
                    </td>
                    <td>
                      <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{x.total_score}</div>
                      <span className={`badge ${x.pass_status === 'Lulus' ? 'badge-ok' : 'badge-danger'}`}>
                        {x.pass_status} · {x.grade.split(' — ')[0]}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      <div><strong>Target:</strong> {x.target_metric || '-'}</div>
                      <div><strong>Aktual:</strong> {x.actual_metric || '-'}</div>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      <div>{x.feedback_notes}</div>
                      {x.follow_up_plan && <div className="muted" style={{ marginTop: 2 }}>→ {x.follow_up_plan}</div>}
                    </td>
                    <td className="text-right">
                      <RowActionMenu
                        items={[
                          {
                            label: 'Edit Evaluasi TDU',
                            icon: <Edit3 size={14} />,
                            onClick: () => setTduModal({ ...x, sync_to_profile: false }),
                          },
                          { divider: true },
                          {
                            label: 'Hapus Evaluasi',
                            icon: <Trash2 size={14} />,
                            danger: true,
                            onClick: () => handleDeleteTdu(x.id),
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
      )}

      {/* ================================================================= */}
      {/* TAB 3: KALENDER KERJA SDM (INTERACTIVE MONTHLY GRID)              */}
      {/* ================================================================= */}
      {tab === 'calendar' && (
        <>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setCalMonth((prev) =>
                      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
                    )
                  }
                >
                  <ChevronLeft size={15} />
                </button>
                <h3 style={{ margin: 0, minWidth: 165, textAlign: 'center', fontSize: '1.05rem' }}>
                  {MONTH_NAMES[calMonth.month]} {calMonth.year}
                </h3>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setCalMonth((prev) =>
                      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
                    )
                  }
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {Object.entries(EVENT_COLORS).map(([lbl, col]) => (
                  <span key={lbl} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.73rem' }}>
                    <span style={{ width: 9, height: 9, borderRadius: 99, background: col, display: 'inline-block' }} />
                    {lbl}
                  </span>
                ))}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    setCalModal({
                      event_date: `${monthPrefix}-10`,
                      end_date: `${monthPrefix}-10`,
                      title: '',
                      event_type: 'Shift Produksi',
                      assigned_staff: '',
                      shift: 'Pagi',
                      status: 'Terjadwal',
                      notes: '',
                    })
                  }
                >
                  <Plus size={14} /> Tambah Agenda
                </button>
              </div>
            </div>

            {/* Scrollable 7-day Calendar Grid for Mobile Readability */}
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '0 -4px', padding: '0 4px' }}>
              <div style={{ minWidth: 540 }}>
                {/* Day Headers */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 6 }}>
                  {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
                    <div key={d} style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.78rem', padding: '4px 0' }} className="muted">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar Day Cells */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
                  {calendarDays.map((cell, idx) =>
                    !cell ? (
                      <div key={`blank-${idx}`} style={{ minHeight: 86, borderRadius: 8, background: 'var(--bg-muted)', opacity: 0.35 }} />
                    ) : (
                      <div
                        key={cell.iso}
                        onClick={() =>
                          setCalModal({
                            event_date: cell.iso,
                            end_date: cell.iso,
                            title: '',
                            event_type: 'Shift Produksi',
                            assigned_staff: '',
                            shift: 'Pagi',
                            status: 'Terjadwal',
                            notes: '',
                          })
                        }
                        style={{
                          minHeight: 86,
                          padding: 6,
                          borderRadius: 8,
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-surface)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                        title={`Klik untuk tambah agenda pada ${cell.iso}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
                          <span>{cell.day}</span>
                          {cell.events.length > 0 && (
                            <span className="muted" style={{ fontSize: '0.68rem' }}>{cell.events.length}</span>
                          )}
                        </div>
                        {cell.events.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCalModal({ ...ev });
                            }}
                            style={{
                              fontSize: '0.7rem',
                              padding: '2px 5px',
                              borderRadius: 5,
                              background: EVENT_COLORS[ev.event_type] || '#1b4d3e',
                              color: '#ffffff',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              opacity: ev.status === 'Selesai' ? 0.65 : 1,
                            }}
                            title={`${ev.title} (${ev.assigned_staff || '-'})`}
                          >
                            {ev.status === 'Selesai' ? '✓ ' : ''}{ev.title}
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* List of Events for Selected Month */}
          <div className="card">
            <h3 style={{ marginTop: 0, fontSize: '0.98rem' }}>
              Daftar Agenda {MONTH_NAMES[calMonth.month]} {calMonth.year} ({monthEvents.length})
            </h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Agenda &amp; Jenis</th>
                    <th>Staf Ditugaskan</th>
                    <th>Shift</th>
                    <th>Status</th>
                    <th className="text-right" style={{ width: 52 }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {monthEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td className="mono" style={{ fontSize: '0.82rem' }}>
                        {ev.event_date}{ev.end_date && ev.end_date !== ev.event_date ? ` → ${ev.end_date}` : ''}
                      </td>
                      <td>
                        <strong>{ev.title}</strong>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                          <span style={{ fontSize: '0.72rem', padding: '1px 7px', borderRadius: 99, background: EVENT_COLORS[ev.event_type] || '#1b4d3e', color: '#fff' }}>
                            {ev.event_type}
                          </span>
                          {ev.notes && <span className="muted" style={{ fontSize: '0.76rem' }}>{ev.notes}</span>}
                        </div>
                      </td>
                      <td>{ev.assigned_staff || '-'}</td>
                      <td>{ev.shift}</td>
                      <td>
                        <button
                          type="button"
                          className={`badge ${ev.status === 'Selesai' ? 'badge-ok' : ev.status === 'Berjalan' ? 'badge-info' : 'badge-warn'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() => handleCycleCalendarStatus(ev)}
                          title="Klik untuk ubah status (Terjadwal → Berjalan → Selesai)"
                        >
                          {ev.status}
                        </button>
                      </td>
                      <td className="text-right">
                        <RowActionMenu
                          items={[
                            {
                              label: 'Edit Agenda',
                              icon: <Edit3 size={14} />,
                              onClick: () => setCalModal({ ...ev }),
                            },
                            {
                              label: 'Ubah Status Agenda',
                              icon: <CheckCircle2 size={14} />,
                              onClick: () => handleCycleCalendarStatus(ev),
                            },
                            { divider: true },
                            {
                              label: 'Hapus Agenda',
                              icon: <Trash2 size={14} />,
                              danger: true,
                              onClick: () => handleDeleteCalendar(ev.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                  {!monthEvents.length && (
                    <tr>
                      <td colSpan={6} className="muted">Belum ada agenda pada bulan ini. Klik tanggal di kalender atau tombol "+ Tambah Agenda".</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 4: GANTT CHART PROGRAM SDM & TDU                              */}
      {/* ================================================================= */}
      {tab === 'gantt' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.04rem' }}>Gantt Chart Program Pemberdayaan &amp; Test-Ukur (TDU) SDM</h3>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Visualisasi linimasa program kaderisasi, sertifikasi operator, siklus TDU, dan kesiapan upgrade 23 kVA. Klik baris untuk mengubah progres atau tanggal.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                setGanttModal({
                  title: '',
                  category: 'Program TDU',
                  owner_name: currentUser?.full_name || 'Theo',
                  start_date: '2026-12-06',
                  end_date: '2026-12-28',
                  progress_pct: 0,
                  status: 'Rencana',
                  milestone: 0,
                  notes: '',
                })
              }
            >
              <Plus size={14} /> Tambah Program Gantt
            </button>
          </div>

          {/* Gantt Header Axis */}
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: 780 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr 90px', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.78rem', fontWeight: 700 }} className="muted">
                <div>Program / Fase &amp; PIC</div>
                <div style={{ position: 'relative', height: 20 }}>
                  {ganttBounds.ticks.map((tk, i) => (
                    <span
                      key={i}
                      style={{
                        position: 'absolute',
                        left: `${tk.pct}%`,
                        transform: 'translateX(-10%)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tk.label}
                    </span>
                  ))}
                </div>
                <div style={{ textAlign: 'right' }}>Aksi</div>
              </div>

              {gantt.map((g) => {
                const sMs = new Date(`${g.start_date}T00:00:00Z`).getTime();
                const eMs = new Date(`${g.end_date}T00:00:00Z`).getTime();
                const leftPct = Math.max(0, Math.min(96, ((sMs - ganttBounds.min) / ganttBounds.span) * 100));
                const widthPct = Math.max(4, Math.min(100 - leftPct, ((Math.max(eMs, sMs + 86400000) - sMs) / ganttBounds.span) * 100));
                const barBg =
                  g.status === 'Selesai'
                    ? '#16a34a'
                    : g.status === 'Tertunda'
                    ? '#dc2626'
                    : g.category === 'Program TDU'
                    ? '#7c3aed'
                    : 'var(--brand-forest)';

                return (
                  <div
                    key={g.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '280px 1fr 90px',
                      gap: 12,
                      alignItems: 'center',
                      padding: '10px 0',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                        {g.milestone === 1 ? '◆ ' : ''}{g.title}
                      </div>
                      <div className="muted" style={{ fontSize: '0.75rem', marginTop: 2 }}>
                        <span className="badge badge-info" style={{ fontSize: '0.68rem', marginRight: 5 }}>{g.category}</span>
                        {g.owner_name} · {g.start_date} → {g.end_date}
                      </div>
                    </div>

                    <div
                      style={{
                        position: 'relative',
                        height: 30,
                        borderRadius: 8,
                        background: 'var(--bg-muted)',
                        cursor: 'pointer',
                      }}
                      onClick={() => setGanttModal({ ...g })}
                      title={`Klik untuk ubah progres (${g.progress_pct}%)`}
                    >
                      {/* Vertical tick grid lines */}
                      {ganttBounds.ticks.map((tk, i) => (
                        <div
                          key={i}
                          style={{
                            position: 'absolute',
                            left: `${tk.pct}%`,
                            top: 0,
                            bottom: 0,
                            width: 1,
                            background: 'var(--border-subtle)',
                            opacity: 0.6,
                          }}
                        />
                      ))}
                      {/* Duration Bar */}
                      <div
                        style={{
                          position: 'absolute',
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          top: 4,
                          height: 22,
                          borderRadius: 6,
                          background: 'rgba(100, 116, 139, 0.28)',
                          overflow: 'hidden',
                          border: `1px solid ${barBg}`,
                        }}
                      >
                        <div
                          style={{
                            width: `${g.progress_pct}%`,
                            height: '100%',
                            background: barBg,
                            transition: 'width 0.25s ease',
                          }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: g.progress_pct > 45 ? '#ffffff' : 'var(--text-primary)',
                            textShadow: g.progress_pct > 45 ? '0 1px 2px rgba(0,0,0,0.4)' : 'none',
                          }}
                        >
                          {g.progress_pct}% ({g.status})
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <RowActionMenu
                        items={[
                          {
                            label: 'Edit Program Gantt',
                            icon: <Edit3 size={14} />,
                            onClick: () => setGanttModal({ ...g }),
                          },
                          { divider: true },
                          {
                            label: 'Hapus Program',
                            icon: <Trash2 size={14} />,
                            danger: true,
                            onClick: () => handleDeleteGantt(g.id),
                          },
                        ]}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: LOG BOOK HARIAN SDM                                        */}
      {/* ================================================================= */}
      {tab === 'logbook' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.04rem' }}>Log Book Harian &amp; Bukti Kinerja SDM</h3>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Rekam aktivitas lapangan, capaian output, kendala, dan paraf verifikasi supervisor sebagai dasar objektif Test &amp; Ukur (TDU).
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                value={lbStaffFilter}
                onChange={(e) => setLbStaffFilter(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-subtle)', fontSize: '0.84rem' }}
              >
                <option value="ALL">Semua Staf ({logbook.length})</option>
                {profiles.map((p) => (
                  <option key={p.username} value={p.full_name}>{p.full_name}</option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  setLbModal({
                    log_date: new Date().toISOString().slice(0, 10),
                    staff_name: profiles[0]?.full_name || currentUser?.full_name || '',
                    shift: 'Pagi',
                    activity_type: 'Operasional',
                    summary: '',
                    output_achieved: '',
                    issue_notes: '',
                    supervisor_signoff: '',
                    rating_1_5: 4,
                  })
                }
              >
                <Plus size={14} /> Tulis Log Book
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal &amp; Shift</th>
                  <th>Staf</th>
                  <th>Aktivitas &amp; Output</th>
                  <th>Kendala / Catatan</th>
                  <th>Rating</th>
                  <th>Paraf Supervisor</th>
                  <th className="text-right" style={{ width: 52 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogbook.map((l) => (
                  <tr key={l.id}>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>
                      {l.log_date}
                      <div className="muted">{l.shift}</div>
                    </td>
                    <td>
                      <strong>{l.staff_name}</strong>
                      <div><span className="badge badge-info" style={{ fontSize: '0.69rem' }}>{l.activity_type}</span></div>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>
                      <div>{l.summary}</div>
                      {l.output_achieved && (
                        <div style={{ color: 'var(--brand-forest)', fontWeight: 600, fontSize: '0.79rem', marginTop: 3 }}>
                          Output: {l.output_achieved}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem' }} className="muted">{l.issue_notes || '-'}</td>
                    <td style={{ whiteSpace: 'nowrap', color: '#d97706', fontWeight: 700 }}>
                      {'★'.repeat(Number(l.rating_1_5 || 4))} <span className="muted">({l.rating_1_5}/5)</span>
                    </td>
                    <td>
                      {l.supervisor_signoff ? (
                        <span className="badge badge-ok">{l.supervisor_signoff}</span>
                      ) : (
                        <span className="badge badge-warn">Menunggu Paraf</span>
                      )}
                    </td>
                    <td className="text-right">
                      <RowActionMenu
                        items={[
                          ...(!l.supervisor_signoff
                            ? [
                                {
                                  label: 'Paraf & Verifikasi Supervisor',
                                  icon: <CheckCircle2 size={14} />,
                                  onClick: () => handleApproveLogbook(l),
                                },
                              ]
                            : []),
                          {
                            label: 'Edit Log Book',
                            icon: <Edit3 size={14} />,
                            onClick: () => setLbModal({ ...l }),
                          },
                          { divider: true },
                          {
                            label: 'Hapus Log Book',
                            icon: <Trash2 size={14} />,
                            danger: true,
                            onClick: () => handleDeleteLogbook(l.id),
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
      )}

      {/* ================================================================= */}
      {/* TAB 6: PELATIHAN & KEHADIRAN                                      */}
      {/* ================================================================= */}
      {tab === 'training_att' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Riwayat Pelatihan &amp; Coaching (λ-Knowledge)</h3>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowTrainingModal(true)}>
                <Plus size={14} /> Catat Pelatihan
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Peserta</th>
                    <th>Topik Pelatihan</th>
                    <th>Domain</th>
                    <th>Mentor</th>
                    <th>Durasi</th>
                    <th>Skor / Hasil</th>
                  </tr>
                </thead>
                <tbody>
                  {trainings.map((t) => (
                    <tr key={t.id}>
                      <td>{t.training_date}</td>
                      <td><strong>{t.trainee_name}</strong></td>
                      <td>
                        <div>{t.topic}</div>
                        {t.notes && <div className="muted" style={{ fontSize: '0.78rem' }}>{t.notes}</div>}
                      </td>
                      <td><span className="badge badge-info">{t.skill_domain}</span></td>
                      <td>{t.trainer_name}</td>
                      <td>{t.duration_hours} jam</td>
                      <td>
                        <span className={`badge ${Number(t.score) >= 80 ? 'badge-ok' : 'badge-warn'}`}>
                          {t.score} · {t.outcome}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>Log Kehadiran &amp; Kesiapan Shift</h3>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Menerima input manual maupun ekstraksi otomatis dari chat WhatsApp melalui AI Hub.
                </div>
              </div>
              <button type="button" className="btn btn-amber btn-sm" onClick={() => setShowAttModal(true)}>
                <Plus size={14} /> Catat Kehadiran
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Personel</th>
                    <th>Status</th>
                    <th>Shift</th>
                    <th>Lembur</th>
                    <th>Sumber</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {attendance.map((a) => (
                    <tr key={a.id}>
                      <td>{a.log_date}</td>
                      <td><strong>{a.member_name}</strong></td>
                      <td><span className={`badge ${ATTENDANCE_BADGE[a.status] || 'badge-info'}`}>{a.status}</span></td>
                      <td>{a.shift}</td>
                      <td>{a.overtime_hours ? `${a.overtime_hours} jam` : '-'}</td>
                      <td>
                        {a.source === 'wa_ai' ? (
                          <span className="badge badge-info"><Sparkles size={11} style={{ marginRight: 3 }} /> AI WA</span>
                        ) : (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>{a.source}</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.84rem' }}>{a.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS                                                            */}
      {/* ================================================================= */}

      {/* MODAL: ADD / EDIT STAFF PROFILE */}
      {staffModal && (
        <div className="modal-backdrop" onClick={() => setStaffModal(null)}>
          <form className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveStaff}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  {staffModal.isNew ? 'Tambah Staf SDM Baru' : `Ubah Data & Pemetaan Fungsi — ${staffModal.full_name}`}
                </h3>
                <p className="card-desc">Kelola identitas staf, departemen, daftar fungsi utama, wewenang, dan skor kompetensi.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStaffModal(null)} aria-label="Tutup">
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Nama Lengkap Staf *</label>
                  <input
                    required
                    placeholder="Mis. Markus Wenda"
                    value={staffModal.full_name || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, full_name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Jabatan / Peran *</label>
                  <input
                    required
                    placeholder="Mis. Operator Mesin Pelet / Staf QC"
                    value={staffModal.role_title || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, role_title: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Departemen / Unit Fungsi</label>
                  <select
                    value={staffModal.department || 'Produksi & QC'}
                    onChange={(e) => setStaffModal({ ...staffModal, department: e.target.value })}
                  >
                    {DEPARTMENTS.map((dep) => (
                      <option key={dep} value={dep}>{dep}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>No. HP / WhatsApp</label>
                  <input
                    placeholder="0812-xxxx-xxxx"
                    value={staffModal.phone || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Tahap Kaderisasi / Status</label>
                  <select
                    value={staffModal.employment_stage || 'Aktif'}
                    onChange={(e) => setStaffModal({ ...staffModal, employment_stage: e.target.value })}
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Masa Uji Coba">Masa Uji Coba</option>
                    <option value="Sertifikasi Operator">Sertifikasi Operator</option>
                    <option value="Serah Terima PJ">Serah Terima PJ</option>
                    <option value="Kandidat Farm Manager">Kandidat Farm Manager</option>
                    <option value="Operator Tetap">Operator Tetap</option>
                  </select>
                </div>
                <div className="field">
                  <label>Tanggal Bergabung</label>
                  <input
                    type="date"
                    value={staffModal.join_date || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, join_date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Target Karier</label>
                  <input
                    placeholder="Mis. Operator Senior / Kepala Produksi"
                    value={staffModal.career_target || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, career_target: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Mentor / Pembimbing</label>
                  <input
                    value={staffModal.mentor_name || ''}
                    onChange={(e) => setStaffModal({ ...staffModal, mentor_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Pemetaan Daftar Fungsi Utama (pisahkan dengan koma)</label>
                <input
                  placeholder="Mis. Operasi Hammer Mill, Kalibrasi Roller, QC Kadar Air, Checklist K3"
                  value={staffModal.functions_text || ''}
                  onChange={(e) => setStaffModal({ ...staffModal, functions_text: e.target.value })}
                />
              </div>

              <div className="field">
                <label>Uraian Peran &amp; Wewenang</label>
                <textarea
                  rows={2}
                  placeholder="Jelaskan tanggung jawab, batas wewenang, dan jalur pelaporan staf..."
                  value={staffModal.role_responsibilities || ''}
                  onChange={(e) => setStaffModal({ ...staffModal, role_responsibilities: e.target.value })}
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <input
                  type="checkbox"
                  style={{ width: 16, height: 16 }}
                  checked={Boolean(staffModal.certified_operator)}
                  onChange={(e) => setStaffModal({ ...staffModal, certified_operator: e.target.checked ? 1 : 0 })}
                />
                Lulus Sertifikasi Operator Pabrik MARTEN
              </label>

              {(() => {
                const globalEnabled = Number(staffModal.skill_assessment_enabled ?? 1) !== 0;
                const relMap = staffModal.skill_relevance || defaultSkillRelevance(globalEnabled);
                const relevantKeys = globalEnabled ? SKILL_DOMAINS.filter((d) => relMap[d.key] !== false) : [];
                const previewAvg = relevantKeys.length
                  ? (
                      relevantKeys.reduce((acc, d) => acc + Number(staffModal[d.key] || 0), 0) /
                      relevantKeys.length
                    ).toFixed(1)
                  : null;

                return (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      background: 'var(--bg-surface-subtle)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                          Penilaian Item Sertifikasi &amp; Skill Pabrik (0–100)
                        </div>
                        <div className="muted" style={{ fontSize: '0.73rem' }}>
                          {previewAvg !== null
                            ? `Rata² Skill aktif: ${previewAvg} (${relevantKeys.length}/6 item relevan)`
                            : 'Semua item Tidak Relevan — bar nilai tidak aktif & rata-rata skill tidak ditampilkan'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          id="btn-toggle-all-skills-relevance"
                          type="button"
                          className={`btn btn-sm ${globalEnabled && relevantKeys.length > 0 ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => {
                            const nextOn = !(globalEnabled && relevantKeys.length > 0);
                            setStaffModal({
                              ...staffModal,
                              skill_assessment_enabled: nextOn ? 1 : 0,
                              skill_relevance: defaultSkillRelevance(nextOn),
                            });
                          }}
                        >
                          {globalEnabled && relevantKeys.length > 0 ? 'Semua: Relevan' : 'Semua: Tidak Relevan'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Nonaktifkan 4 item teknis pabrik untuk staf Penjualan / Keuangan"
                          onClick={() =>
                            setStaffModal({
                              ...staffModal,
                              skill_assessment_enabled: 1,
                              skill_relevance: {
                                skill_formulasi: false,
                                skill_sop_air_panas: false,
                                skill_mesin: false,
                                skill_k3_listrik: false,
                                skill_qc_yield: true,
                                skill_manajemen: true,
                              },
                            })
                          }
                        >
                          Preset Non-Pabrik
                        </button>
                      </div>
                    </div>

                    <div className="form-grid">
                      {SKILL_DOMAINS.map((d) => {
                        const isItemRel = globalEnabled && relMap[d.key] !== false;
                        return (
                          <div
                            key={d.key}
                            className="field"
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-subtle)',
                              opacity: isItemRel ? 1 : 0.52,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 6,
                                marginBottom: 4,
                              }}
                            >
                              <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{d.label}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                {isItemRel && (
                                  <strong className="mono" style={{ fontSize: '0.8rem', color: 'var(--brand-forest)' }}>
                                    {staffModal[d.key]}
                                  </strong>
                                )}
                                <button
                                  type="button"
                                  className={`badge ${isItemRel ? 'badge-ok' : 'badge-neutral'}`}
                                  style={{ cursor: 'pointer', border: 'none', fontSize: '0.68rem', padding: '2px 7px' }}
                                  onClick={() => {
                                    const nextMap = { ...relMap, [d.key]: !isItemRel };
                                    const anyOn = SKILL_DOMAINS.some((x) => nextMap[x.key] !== false);
                                    setStaffModal({
                                      ...staffModal,
                                      skill_assessment_enabled: anyOn ? 1 : 0,
                                      skill_relevance: nextMap,
                                    });
                                  }}
                                >
                                  {isItemRel ? 'Relevan' : 'Tidak Relevan'}
                                </button>
                              </div>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              disabled={!isItemRel}
                              value={isItemRel ? staffModal[d.key] || 0 : 0}
                              onChange={(e) => setStaffModal({ ...staffModal, [d.key]: Number(e.target.value) })}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="field">
                <label>Catatan Pembinaan &amp; Pemberdayaan</label>
                <textarea
                  rows={2}
                  placeholder="Catatan perkembangan, kekuatan, atau target pelatihan berikutnya..."
                  value={staffModal.empowerment_notes || ''}
                  onChange={(e) => setStaffModal({ ...staffModal, empowerment_notes: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setStaffModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={savingStaff}>
                {savingStaff ? 'Menyimpan...' : 'Simpan Data Staf'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT ROLE MAPPING */}
      {roleModal && (
        <div className="modal-backdrop" onClick={() => setRoleModal(null)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveRoleMapping}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">{roleModal.id ? 'Ubah Pemetaan Fungsi & Peran' : 'Petakan Fungsi & Peran (RACI)'}</h3>
                <p className="card-desc">Tetapkan tanggung jawab, peran RACI, dan indikator KPI utama staf.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoleModal(null)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Pilih Staf *</label>
                  <select
                    value={roleModal.staff_username}
                    onChange={(e) => setRoleModal({ ...roleModal, staff_username: e.target.value })}
                    required
                  >
                    {profiles.map((p) => (
                      <option key={p.username} value={p.username}>{p.full_name} ({p.department})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Level Peran (RACI)</label>
                  <select
                    value={roleModal.role_level}
                    onChange={(e) => setRoleModal({ ...roleModal, role_level: e.target.value })}
                  >
                    <option value="A — Penanggung Jawab (Accountable)">A — Penanggung Jawab (Accountable)</option>
                    <option value="R — Pelaksana Utama (Responsible)">R — Pelaksana Utama (Responsible)</option>
                    <option value="R — Pendukung (Responsible)">R — Pendukung (Responsible)</option>
                    <option value="C — Konsultan / Mentor (Consulted)">C — Konsultan / Mentor (Consulted)</option>
                    <option value="I — Diinformasikan (Informed)">I — Diinformasikan (Informed)</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Bidang Fungsi *</label>
                <input
                  required
                  placeholder="Mis. Pra-Produksi & Hammer Mill / QC Kadar Air / Penjualan"
                  value={roleModal.function_area}
                  onChange={(e) => setRoleModal({ ...roleModal, function_area: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Uraian Tanggung Jawab *</label>
                <textarea
                  required
                  rows={2}
                  value={roleModal.responsibility}
                  onChange={(e) => setRoleModal({ ...roleModal, responsibility: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Indikator Kinerja Utama (KPI)</label>
                <input
                  placeholder="Mis. Yield ≥ 95%, Downtime < 5%, 0 Insiden K3"
                  value={roleModal.primary_kpi}
                  onChange={(e) => setRoleModal({ ...roleModal, primary_kpi: e.target.value })}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setRoleModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Pemetaan</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT WORK CALENDAR */}
      {calModal && (
        <div className="modal-backdrop" onClick={() => setCalModal(null)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveCalendar}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">{calModal.id ? 'Ubah Agenda Kalender Kerja' : 'Tambah Agenda Kalender Kerja'}</h3>
                <p className="card-desc">Jadwalkan shift produksi, evaluasi TDU, pelatihan, atau maintenance.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCalModal(null)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="field">
                <label>Judul Agenda *</label>
                <input
                  required
                  placeholder="Mis. Uji TDU Operator Mesin Pelet / Shift Produksi Grower"
                  value={calModal.title}
                  onChange={(e) => setCalModal({ ...calModal, title: e.target.value })}
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={calModal.event_date}
                    onChange={(e) => setCalModal({ ...calModal, event_date: e.target.value, end_date: calModal.end_date || e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Tanggal Selesai</label>
                  <input
                    type="date"
                    value={calModal.end_date || calModal.event_date}
                    onChange={(e) => setCalModal({ ...calModal, end_date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Jenis Kegiatan</label>
                  <select value={calModal.event_type} onChange={(e) => setCalModal({ ...calModal, event_type: e.target.value })}>
                    {Object.keys(EVENT_COLORS).map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Shift</label>
                  <select value={calModal.shift} onChange={(e) => setCalModal({ ...calModal, shift: e.target.value })}>
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Staf yang Ditugaskan</label>
                  <input
                    placeholder="Mis. Gabriel, Pit, Jerry"
                    value={calModal.assigned_staff || ''}
                    onChange={(e) => setCalModal({ ...calModal, assigned_staff: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select value={calModal.status} onChange={(e) => setCalModal({ ...calModal, status: e.target.value })}>
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Batal">Batal</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Catatan</label>
                <textarea rows={2} value={calModal.notes || ''} onChange={(e) => setCalModal({ ...calModal, notes: e.target.value })} />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setCalModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Agenda</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT GANTT ITEM */}
      {ganttModal && (
        <div className="modal-backdrop" onClick={() => setGanttModal(null)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveGantt}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">{ganttModal.id ? 'Ubah Program Gantt Chart' : 'Tambah Program Gantt Chart SDM'}</h3>
                <p className="card-desc">Atur linimasa, pemilik program, status, dan persentase progres.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGanttModal(null)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="field">
                <label>Judul Program / Tahapan *</label>
                <input
                  required
                  placeholder="Mis. Siklus Test & Ukur Operator Tahap 2"
                  value={ganttModal.title}
                  onChange={(e) => setGanttModal({ ...ganttModal, title: e.target.value })}
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Kategori</label>
                  <select value={ganttModal.category} onChange={(e) => setGanttModal({ ...ganttModal, category: e.target.value })}>
                    <option value="Program TDU">Program TDU</option>
                    <option value="Kaderisasi">Kaderisasi</option>
                    <option value="Sertifikasi Operator">Sertifikasi Operator</option>
                    <option value="SOP & K3">SOP &amp; K3</option>
                    <option value="Upgrade Skill">Upgrade Skill</option>
                  </select>
                </div>
                <div className="field">
                  <label>PIC / Pemilik Program</label>
                  <input value={ganttModal.owner_name} onChange={(e) => setGanttModal({ ...ganttModal, owner_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tanggal Mulai *</label>
                  <input type="date" required value={ganttModal.start_date} onChange={(e) => setGanttModal({ ...ganttModal, start_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>Tanggal Selesai *</label>
                  <input type="date" required value={ganttModal.end_date} onChange={(e) => setGanttModal({ ...ganttModal, end_date: e.target.value })} />
                </div>
                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Progres Penyelesaian</span>
                    <strong style={{ color: 'var(--brand-forest)' }}>{ganttModal.progress_pct}%</strong>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={ganttModal.progress_pct}
                    onChange={(e) => setGanttModal({ ...ganttModal, progress_pct: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select value={ganttModal.status} onChange={(e) => setGanttModal({ ...ganttModal, status: e.target.value })}>
                    <option value="Rencana">Rencana</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Tertunda">Tertunda</option>
                  </select>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  style={{ width: 16, height: 16 }}
                  checked={Boolean(ganttModal.milestone)}
                  onChange={(e) => setGanttModal({ ...ganttModal, milestone: e.target.checked ? 1 : 0 })}
                />
                Tandai sebagai ◆ Milestone Strategis
              </label>
              <div className="field">
                <label>Catatan</label>
                <textarea rows={2} value={ganttModal.notes || ''} onChange={(e) => setGanttModal({ ...ganttModal, notes: e.target.value })} />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setGanttModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Gantt</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT LOG BOOK */}
      {lbModal && (
        <div className="modal-backdrop" onClick={() => setLbModal(null)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveLogbook}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">{lbModal.id ? 'Ubah Catatan Log Book' : 'Tulis Log Book Harian SDM'}</h3>
                <p className="card-desc">Dokumentasikan pekerjaan, capaian output, kendala, dan rating harian staf.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLbModal(null)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal *</label>
                  <input type="date" required value={lbModal.log_date} onChange={(e) => setLbModal({ ...lbModal, log_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>Staf *</label>
                  <select value={lbModal.staff_name} onChange={(e) => setLbModal({ ...lbModal, staff_name: e.target.value })}>
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Shift</label>
                  <select value={lbModal.shift} onChange={(e) => setLbModal({ ...lbModal, shift: e.target.value })}>
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>
                <div className="field">
                  <label>Jenis Aktivitas</label>
                  <select value={lbModal.activity_type} onChange={(e) => setLbModal({ ...lbModal, activity_type: e.target.value })}>
                    <option value="Operasional">Operasional</option>
                    <option value="Coaching">Coaching</option>
                    <option value="Observasi Lapangan">Observasi Lapangan</option>
                    <option value="Kendala & Solusi">Kendala &amp; Solusi</option>
                    <option value="Evaluasi Harian">Evaluasi Harian</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Ringkasan Aktivitas *</label>
                <textarea required rows={3} value={lbModal.summary} onChange={(e) => setLbModal({ ...lbModal, summary: e.target.value })} />
              </div>
              <div className="field">
                <label>Output / Hasil yang Dicapai</label>
                <input
                  placeholder="Mis. 4 batch pelet Grower (200 kg), kadar air 10,8%"
                  value={lbModal.output_achieved || ''}
                  onChange={(e) => setLbModal({ ...lbModal, output_achieved: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Kendala / Catatan Tindak Lanjut</label>
                <input value={lbModal.issue_notes || ''} onChange={(e) => setLbModal({ ...lbModal, issue_notes: e.target.value })} />
              </div>
              <div className="field">
                <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Penilaian Harian (1–5 Bintang)</span>
                  <strong style={{ color: '#d97706' }}>{'★'.repeat(lbModal.rating_1_5)} ({lbModal.rating_1_5}/5)</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={lbModal.rating_1_5}
                  onChange={(e) => setLbModal({ ...lbModal, rating_1_5: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setLbModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Log Book</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT TEST & UKUR (TDU) */}
      {tduModal && (
        <div className="modal-backdrop" onClick={() => setTduModal(null)}>
          <form className="modal-card" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveTdu}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">{tduModal.id ? `Ubah Evaluasi ${tduModal.test_code}` : 'Input Evaluasi Test & Ukur (TDU) SDM'}</h3>
                <p className="card-desc">Bobot otomatis: 30% Teori + 50% Praktik Lapangan + 20% Sikap/K3 (Lulus ≥ 75).</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTduModal(null)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal Uji *</label>
                  <input type="date" required value={tduModal.test_date} onChange={(e) => setTduModal({ ...tduModal, test_date: e.target.value })} />
                </div>
                <div className="field">
                  <label>Staf yang Diuji *</label>
                  <select value={tduModal.staff_name} onChange={(e) => setTduModal({ ...tduModal, staff_name: e.target.value })}>
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Kategori Uji TDU</label>
                  <select value={tduModal.category} onChange={(e) => setTduModal({ ...tduModal, category: e.target.value })}>
                    <option value="Praktik Mesin Pelet">Praktik Mesin Pelet</option>
                    <option value="Uji QC Kadar Air">Uji QC Kadar Air</option>
                    <option value="Teori Nutrisi & SOP">Teori Nutrisi &amp; SOP</option>
                    <option value="Uji K3 & Listrik">Uji K3 &amp; Listrik</option>
                    <option value="Simulasi Manajemen">Simulasi Manajemen</option>
                  </select>
                </div>
                <div className="field">
                  <label>Evaluator / Penguji</label>
                  <input value={tduModal.evaluator_name} onChange={(e) => setTduModal({ ...tduModal, evaluator_name: e.target.value })} />
                </div>
              </div>

              <div className="field">
                <label>Judul Uji / Instrumen TDU *</label>
                <input
                  required
                  placeholder="Mis. Uji Praktik Kalibrasi Roller LET180B & Pengadukan Air Panas 90°C"
                  value={tduModal.test_title}
                  onChange={(e) => setTduModal({ ...tduModal, test_title: e.target.value })}
                />
              </div>

              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div className="form-grid-3" style={{ marginBottom: 12 }}>
                  <div className="field">
                    <label>Teori (30%)</label>
                    <input type="number" min="0" max="100" value={tduModal.score_teori} onChange={(e) => setTduModal({ ...tduModal, score_teori: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label>Praktik (50%)</label>
                    <input type="number" min="0" max="100" value={tduModal.score_praktik} onChange={(e) => setTduModal({ ...tduModal, score_praktik: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label>Sikap &amp; K3 (20%)</label>
                    <input type="number" min="0" max="100" value={tduModal.score_sikap} onChange={(e) => setTduModal({ ...tduModal, score_sikap: Number(e.target.value) })} />
                  </div>
                </div>
                {tduPreview && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem' }}>
                    <span>Skor Akhir Otomatis: <strong style={{ fontSize: '1.15rem', color: 'var(--brand-forest)' }}>{tduPreview.total}</strong> / 100</span>
                    <span className={`badge ${tduPreview.pass === 'Lulus' ? 'badge-ok' : 'badge-danger'}`}>
                      {tduPreview.pass} · {tduPreview.grade}
                    </span>
                  </div>
                )}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Target Terukur</label>
                  <input
                    placeholder="Mis. Kadar air ≤ 12%, 0 trip MCB"
                    value={tduModal.target_metric || ''}
                    onChange={(e) => setTduModal({ ...tduModal, target_metric: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Hasil Aktual Terukur</label>
                  <input
                    placeholder="Mis. Kadar air 10,8%, 3 batch lancar"
                    value={tduModal.actual_metric || ''}
                    onChange={(e) => setTduModal({ ...tduModal, actual_metric: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Umpan Balik Penguji</label>
                <textarea rows={2} value={tduModal.feedback_notes || ''} onChange={(e) => setTduModal({ ...tduModal, feedback_notes: e.target.value })} />
              </div>
              <div className="field">
                <label>Rencana Tindak Lanjut / Remedial</label>
                <input value={tduModal.follow_up_plan || ''} onChange={(e) => setTduModal({ ...tduModal, follow_up_plan: e.target.value })} />
              </div>

              {!tduModal.id && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    style={{ width: 16, height: 16 }}
                    checked={Boolean(tduModal.sync_to_profile)}
                    onChange={(e) => setTduModal({ ...tduModal, sync_to_profile: e.target.checked })}
                  />
                  Sinkronkan skor TDU otomatis ke domain kompetensi staf terkait
                </label>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setTduModal(null)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Evaluasi TDU</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD TRAINING */}
      {showTrainingModal && (
        <div className="modal-backdrop" onClick={() => setShowTrainingModal(false)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleAddTraining}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Catat Sesi Pelatihan / Coaching SDM</h3>
                <p className="card-desc">Dokumentasikan transfer keterampilan praktis (λ-Knowledge) di lapangan.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTrainingModal(false)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal *</label>
                  <input type="date" value={trainingForm.training_date} onChange={(e) => setTrainingForm({ ...trainingForm, training_date: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Peserta</label>
                  <select value={trainingForm.trainee_name} onChange={(e) => setTrainingForm({ ...trainingForm, trainee_name: e.target.value })}>
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                    <option value="Seluruh Tim Pabrik">Seluruh Tim Pabrik</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Topik Pelatihan *</label>
                <input value={trainingForm.topic} onChange={(e) => setTrainingForm({ ...trainingForm, topic: e.target.value })} required />
              </div>
              <div className="form-grid-3">
                <div className="field">
                  <label>Domain</label>
                  <select value={trainingForm.skill_domain} onChange={(e) => setTrainingForm({ ...trainingForm, skill_domain: e.target.value })}>
                    <option value="SOP & Teknis">SOP &amp; Teknis</option>
                    <option value="Mesin & K3">Mesin &amp; K3</option>
                    <option value="Formulasi & QC">Formulasi &amp; QC</option>
                    <option value="Manajemen & Keuangan">Manajemen &amp; Keuangan</option>
                  </select>
                </div>
                <div className="field">
                  <label>Durasi (Jam)</label>
                  <input type="number" step="0.5" min="0.5" value={trainingForm.duration_hours} onChange={(e) => setTrainingForm({ ...trainingForm, duration_hours: Number(e.target.value) })} />
                </div>
                <div className="field">
                  <label>Skor (0–100)</label>
                  <input type="number" min="0" max="100" value={trainingForm.score} onChange={(e) => setTrainingForm({ ...trainingForm, score: Number(e.target.value) })} />
                </div>
              </div>
              <div className="field">
                <label>Catatan Hasil</label>
                <textarea rows={2} value={trainingForm.notes} onChange={(e) => setTrainingForm({ ...trainingForm, notes: e.target.value })} />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowTrainingModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Pelatihan</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD ATTENDANCE */}
      {showAttModal && (
        <div className="modal-backdrop" onClick={() => setShowAttModal(false)}>
          <form className="modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()} onSubmit={handleAddAttendance}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Catat Kehadiran &amp; Kesiapan Shift</h3>
                <p className="card-desc">Rekam status hadir, sakit, izin, tugas luar, atau lembur staf.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAttModal(false)}><X size={16} /></button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label>Tanggal *</label>
                  <input type="date" value={attForm.log_date} onChange={(e) => setAttForm({ ...attForm, log_date: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Personel</label>
                  <select value={attForm.member_name} onChange={(e) => setAttForm({ ...attForm, member_name: e.target.value })}>
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Status</label>
                  <select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}>
                    <option value="Hadir">Hadir</option>
                    <option value="Tugas Luar">Tugas Luar</option>
                    <option value="Lembur">Lembur</option>
                    <option value="Izin">Izin</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Tidak Hadir">Tidak Hadir</option>
                  </select>
                </div>
                <div className="field">
                  <label>Shift</label>
                  <select value={attForm.shift} onChange={(e) => setAttForm({ ...attForm, shift: e.target.value })}>
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Catatan Lapangan</label>
                <textarea rows={2} value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowAttModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan Kehadiran</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
