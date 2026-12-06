import React, { useEffect, useState } from 'react';
import {
  Users,
  Award,
  GraduationCap,
  CalendarCheck2,
  Plus,
  Edit3,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const SKILL_DOMAINS = [
  { key: 'skill_formulasi', avgKey: 'formulasi', label: 'Formulasi & Nutrisi' },
  { key: 'skill_sop_air_panas', avgKey: 'sop_air_panas', label: 'SOP Air Panas & Lignobond' },
  { key: 'skill_mesin', avgKey: 'mesin', label: 'Operasi & Kalibrasi Mesin' },
  { key: 'skill_k3_listrik', avgKey: 'k3_listrik', label: 'K3 & Manajemen Listrik' },
  { key: 'skill_qc_yield', avgKey: 'qc_yield', label: 'QC Kadar Air & Yield' },
  { key: 'skill_manajemen', avgKey: 'manajemen', label: 'Kepemimpinan & Laporan' },
];

const ATTENDANCE_BADGE = {
  Hadir: 'badge-ok',
  Lembur: 'badge-info',
  'Tugas Luar': 'badge-info',
  Izin: 'badge-warn',
  Sakit: 'badge-danger',
  'Tidak Hadir': 'badge-danger',
};

export default function PemberdayaanSdmPage({ currentUser, onNotify }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('matrix');
  const [loading, setLoading] = useState(true);

  const [editingProfile, setEditingProfile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [trainingForm, setTrainingForm] = useState({
    training_date: new Date().toISOString().slice(0, 10),
    trainee_name: 'Pit',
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
    member_name: 'Gabriel',
    status: 'Hadir',
    shift: 'Pagi',
    overtime_hours: 0,
    notes: '',
  });

  const canEditProfiles = ['pj_pabrik', 'manajer_proyek', 'direktur', 'supervisor'].includes(currentUser?.role);

  async function loadHr() {
    setLoading(true);
    try {
      const res = await apiRequest('/hr');
      setData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHr();
  }, []);

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!editingProfile) return;
    setSavingProfile(true);
    try {
      await apiRequest(`/hr/profiles/${editingProfile.username}`, {
        method: 'PATCH',
        body: {
          role_title: editingProfile.role_title,
          employment_stage: editingProfile.employment_stage,
          career_target: editingProfile.career_target,
          certified_operator: Boolean(editingProfile.certified_operator),
          skill_formulasi: Number(editingProfile.skill_formulasi),
          skill_sop_air_panas: Number(editingProfile.skill_sop_air_panas),
          skill_mesin: Number(editingProfile.skill_mesin),
          skill_k3_listrik: Number(editingProfile.skill_k3_listrik),
          skill_qc_yield: Number(editingProfile.skill_qc_yield),
          skill_manajemen: Number(editingProfile.skill_manajemen),
          mentor_name: editingProfile.mentor_name,
          empowerment_notes: editingProfile.empowerment_notes,
        },
      });
      onNotify?.(`Profil kompetensi ${editingProfile.full_name} berhasil diperbarui!`);
      setEditingProfile(null);
      loadHr();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSavingProfile(false);
    }
  }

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

  if (loading && !data) {
    return (
      <div className="card">
        <div className="muted">Memuat data Pemberdayaan SDM Pabrik MARTEN...</div>
      </div>
    );
  }

  const kpi = data?.kpi || {};
  const domainAvg = data?.domain_averages || {};
  const profiles = data?.profiles || [];
  const trainings = data?.trainings || [];
  const attendance = data?.attendance || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Banner — Pilar Sosial & Useful Knowledge Joel Mokyr */}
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
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Pemberdayaan SDM & Kaderisasi Lokal Papua — PT KPG</h2>
            </div>
            <div className="muted" style={{ fontSize: '0.88rem', maxWidth: 820 }}>
              Mengimplementasikan pilar <strong>Sosial STES</strong> & transfer <em>λ-Knowledge</em> (Joel Mokyr): pemetaan kompetensi 6 personel pabrik, jalur sertifikasi operator mesin pelet, pelatihan langsung (<em>hands-on coaching</em>), dan kehadiran shift yang terhubung otomatis dengan AI WhatsApp.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowTrainingModal(true)}>
              <Plus size={15} /> Catat Pelatihan
            </button>
            <button type="button" className="btn btn-amber btn-sm" onClick={() => setShowAttModal(true)}>
              <CalendarCheck2 size={15} /> Catat Kehadiran
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Personel Aktif KPG</div>
          <div className="kpi-value">{kpi.total_team || 0} Orang</div>
          <div className="kpi-sub">Tim produksi, QC, administrasi & PJ</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Operator Tersertifikasi</div>
          <div className="kpi-value">{kpi.certified_count || 0} / {kpi.total_team || 0}</div>
          <div className="kpi-sub">{kpi.certified_pct || 0}% lulus sertifikasi operasional</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Indeks Kompetensi Tim</div>
          <div className="kpi-value">{kpi.team_avg_skill || 0} / 100</div>
          <div className="kpi-sub">Rata-rata 6 domain teknis & manajerial</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Jam Pelatihan</div>
          <div className="kpi-value">{kpi.total_training_hours || 0} Jam</div>
          <div className="kpi-sub">{kpi.trainings_count || 0} sesi coaching tercatat</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>
          <Award size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          Matriks Kompetensi & Jalur Karier ({profiles.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'trainings' ? 'active' : ''}`} onClick={() => setTab('trainings')}>
          <GraduationCap size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          Log Pelatihan & Coaching ({trainings.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>
          <CalendarCheck2 size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
          Kehadiran & Kesiapan Shift ({attendance.length})
        </button>
      </div>

      {/* TAB 1: COMPETENCY MATRIX */}
      {tab === 'matrix' && (
        <>
          {/* Team-wide Domain Averages */}
          <div className="card">
            <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: '0.98rem' }}>
              Peta Kesenjangan Kompetensi Kolektif (Rata-Rata Tim Pabrik)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              {SKILL_DOMAINS.map((d) => {
                const score = Number(domainAvg[d.avgKey] || 0);
                const barColor = score >= 75 ? 'var(--brand-forest)' : score >= 60 ? 'var(--brand-amber)' : '#dc2626';
                return (
                  <div key={d.key} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 6 }}>
                      <strong>{d.label}</strong>
                      <span style={{ fontWeight: 700, color: barColor }}>{score}%</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 99, background: 'var(--bg-muted)', overflow: 'hidden' }}>
                      <div style={{ width: `${score}%`, height: '100%', background: barColor, borderRadius: 99 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Individual Profile Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 14 }}>
            {profiles.map((p) => (
              <div key={p.username} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1rem' }}>{p.full_name}</strong>
                      {p.certified_operator === 1 ? (
                        <span className="badge badge-ok">
                          <CheckCircle2 size={12} style={{ marginRight: 3 }} /> Tersertifikasi
                        </span>
                      ) : (
                        <span className="badge badge-warn">Dalam Sertifikasi</span>
                      )}
                    </div>
                    <div className="muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                      {p.role_title} · Tahap: <strong>{p.employment_stage}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-forest)' }}>{p.avg_skill}</div>
                    <div className="muted" style={{ fontSize: '0.72rem' }}>Skor Rata²</div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SKILL_DOMAINS.map((d) => {
                    const v = Number(p[d.key] || 0);
                    const c = v >= 75 ? 'var(--brand-forest)' : v >= 55 ? 'var(--brand-amber)' : '#dc2626';
                    return (
                      <div key={d.key}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 2 }}>
                          <span className="muted">{d.label}</span>
                          <strong>{v}</strong>
                        </div>
                        <div style={{ height: 6, borderRadius: 99, background: 'var(--bg-muted)', overflow: 'hidden' }}>
                          <div style={{ width: `${v}%`, height: '100%', background: c, borderRadius: 99 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: '0.82rem', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-muted)' }}>
                  <div><strong>Target Karier:</strong> {p.career_target || '-'}</div>
                  <div><strong>Mentor:</strong> {p.mentor_name || '-'}</div>
                  {p.empowerment_notes && <div className="muted" style={{ marginTop: 4 }}>{p.empowerment_notes}</div>}
                </div>

                {canEditProfiles && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => setEditingProfile({ ...p })}
                  >
                    <Edit3 size={14} /> Perbarui Kompetensi & Sertifikasi
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* TAB 2: TRAINING LOGS */}
      {tab === 'trainings' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Riwayat Pelatihan & Transfer Pengetahuan (λ-Knowledge)</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowTrainingModal(true)}>
              <Plus size={14} /> Tambah Sesi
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
      )}

      {/* TAB 3: ATTENDANCE & SHIFT READINESS */}
      {tab === 'attendance' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Log Kehadiran, Sakit/Izin & Kesiapan Shift</h3>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Catatan kehadiran dari chat WhatsApp (seperti <em>"Gabriel sakit, Jerry tidak hadir, Pit Masuk"</em>) otomatis masuk ke sini melalui modul AI WhatsApp.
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
                    <td>
                      <span className={`badge ${ATTENDANCE_BADGE[a.status] || 'badge-info'}`}>{a.status}</span>
                    </td>
                    <td>{a.shift}</td>
                    <td>{a.overtime_hours ? `${a.overtime_hours} jam` : '-'}</td>
                    <td>
                      {a.source === 'wa_ai' ? (
                        <span className="badge badge-info">
                          <Sparkles size={11} style={{ marginRight: 3 }} /> AI WhatsApp
                        </span>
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
      )}

      {/* MODAL: EDIT HR PROFILE */}
      {editingProfile && (
        <div className="modal-backdrop" onClick={() => setEditingProfile(null)}>
          <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Evaluasi Kompetensi — {editingProfile.full_name}</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingProfile(null)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label>Jabatan / Peran</label>
                  <input
                    value={editingProfile.role_title || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, role_title: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Tahap Kaderisasi</label>
                  <select
                    value={editingProfile.employment_stage || 'Aktif'}
                    onChange={(e) => setEditingProfile({ ...editingProfile, employment_stage: e.target.value })}
                  >
                    <option value="PJ Transisi">PJ Transisi</option>
                    <option value="Kaderisasi Manajer">Kaderisasi Manajer</option>
                    <option value="Sertifikasi Operator">Sertifikasi Operator</option>
                    <option value="Evaluasi Terukur">Evaluasi Terukur</option>
                    <option value="Aktif">Aktif</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Target Karier</label>
                  <input
                    value={editingProfile.career_target || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, career_target: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Mentor</label>
                  <input
                    value={editingProfile.mentor_name || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, mentor_name: e.target.value })}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={Boolean(editingProfile.certified_operator)}
                  onChange={(e) => setEditingProfile({ ...editingProfile, certified_operator: e.target.checked ? 1 : 0 })}
                />
                Lulus Sertifikasi Operator Pabrik MARTEN
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {SKILL_DOMAINS.map((d) => (
                  <div key={d.key} className="form-group">
                    <label>
                      {d.label}: <strong>{editingProfile[d.key]}</strong>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={editingProfile[d.key] || 0}
                      onChange={(e) => setEditingProfile({ ...editingProfile, [d.key]: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>

              <div className="form-group">
                <label>Catatan Pembinaan & Evaluasi</label>
                <textarea
                  rows={2}
                  value={editingProfile.empowerment_notes || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, empowerment_notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingProfile(null)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Menyimpan...' : 'Simpan Evaluasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD TRAINING */}
      {showTrainingModal && (
        <div className="modal-backdrop" onClick={() => setShowTrainingModal(false)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Catat Sesi Pelatihan / Coaching SDM</h3>
            <form onSubmit={handleAddTraining} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label>Tanggal</label>
                  <input
                    type="date"
                    value={trainingForm.training_date}
                    onChange={(e) => setTrainingForm({ ...trainingForm, training_date: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Peserta</label>
                  <select
                    value={trainingForm.trainee_name}
                    onChange={(e) => setTrainingForm({ ...trainingForm, trainee_name: e.target.value })}
                  >
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                    <option value="Seluruh Tim Pabrik">Seluruh Tim Pabrik</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Topik Pelatihan</label>
                <input
                  placeholder="Mis. Kalibrasi Roller LET180B & Pengadukan Air Panas 90°C"
                  value={trainingForm.topic}
                  onChange={(e) => setTrainingForm({ ...trainingForm, topic: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label>Domain</label>
                  <select
                    value={trainingForm.skill_domain}
                    onChange={(e) => setTrainingForm({ ...trainingForm, skill_domain: e.target.value })}
                  >
                    <option value="SOP & Teknis">SOP & Teknis</option>
                    <option value="Mesin & K3">Mesin & K3</option>
                    <option value="Formulasi & QC">Formulasi & QC</option>
                    <option value="Manajemen & Keuangan">Manajemen & Keuangan</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Durasi (Jam)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={trainingForm.duration_hours}
                    onChange={(e) => setTrainingForm({ ...trainingForm, duration_hours: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Skor (0–100)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={trainingForm.score}
                    onChange={(e) => setTrainingForm({ ...trainingForm, score: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Catatan Hasil</label>
                <textarea
                  rows={2}
                  value={trainingForm.notes}
                  onChange={(e) => setTrainingForm({ ...trainingForm, notes: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowTrainingModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Pelatihan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD ATTENDANCE */}
      {showAttModal && (
        <div className="modal-backdrop" onClick={() => setShowAttModal(false)}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Catat Kehadiran & Kesiapan Shift</h3>
            <form onSubmit={handleAddAttendance} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label>Tanggal</label>
                  <input
                    type="date"
                    value={attForm.log_date}
                    onChange={(e) => setAttForm({ ...attForm, log_date: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Personel</label>
                  <select
                    value={attForm.member_name}
                    onChange={(e) => setAttForm({ ...attForm, member_name: e.target.value })}
                  >
                    {profiles.map((p) => (
                      <option key={p.username} value={p.full_name}>{p.full_name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select
                    value={attForm.status}
                    onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                  >
                    <option value="Hadir">Hadir</option>
                    <option value="Tugas Luar">Tugas Luar</option>
                    <option value="Lembur">Lembur</option>
                    <option value="Izin">Izin</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Tidak Hadir">Tidak Hadir</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Shift</label>
                  <select
                    value={attForm.shift}
                    onChange={(e) => setAttForm({ ...attForm, shift: e.target.value })}
                  >
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Catatan Lapangan</label>
                <textarea
                  rows={2}
                  value={attForm.notes}
                  onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowAttModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Kehadiran</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
