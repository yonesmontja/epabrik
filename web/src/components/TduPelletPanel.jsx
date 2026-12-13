import React, { useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Scale,
  Utensils,
  Plus,
  RefreshCw,
  Trash2,
  Award,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest, formatNum } from '../api/client';
import CardExportMenu from './CardExportMenu';
import { useConfirm } from './ConfirmDialog';

const TODAY = () => new Date().toISOString().slice(0, 10);

export default function TduPelletPanel({ user, onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [subTab, setSubTab] = useState('rendam');
  const [syncing, setSyncing] = useState(false);
  const chartCardRef = useRef(null);

  const [soakForm, setSoakForm] = useState({
    test_date: TODAY(),
    batch_code: '',
    brand: 'MARTEN',
    variant: 'Grower',
    treatment: 'Lignobond 0.1%',
    pellets_tested: 10,
    water_temp_c: 28,
    water_vol_ml: 250,
    intact_5m: 10,
    intact_10m: 9,
    intact_15m: 8,
    intact_30m: 5,
    moisture_pct: 10.8,
    notes: '',
  });

  const [prefForm, setPrefForm] = useState({
    test_date: TODAY(),
    pen_code: 'K3',
    pig_count: 6,
    previous_feed: 'CP 552',
    variant: 'Grower',
    trough_a_label: 'MARTEN Kontrol',
    trough_b_label: 'Kompetitor (CP Grower)',
    trough_c_label: 'MARTEN Perbaikan (+Tetes 2%)',
    offered_kg_each: 2.0,
    leftover_a_kg: 0.4,
    leftover_b_kg: 0.8,
    leftover_c_kg: 0.2,
    notes: '',
  });

  const [intakeForm, setIntakeForm] = useState({
    record_date: TODAY(),
    batch_code: '',
    treatment: 'Lignobond 0.1%',
    variant: 'Grower',
    pen_or_crate: 'C4-01',
    pig_count: 4,
    avg_weight_kg: 38,
    offered_kg: 6.5,
    leftover_kg: 0.5,
    day_number: 1,
    eating_behavior: 'makan normal',
    pellet_condition: 'pelet utuh',
    notes: '',
  });

  const canDelete = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'].includes(user?.role);
  const canSync = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(user?.role);

  async function loadData() {
    try {
      const res = await apiRequest('/tdu-pellet');
      setData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveSoak(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/tdu-pellet/soak', { method: 'POST', body: soakForm });
      onNotify?.(
        `TDU Rendam tersimpan (${res.test.brand}: ${res.test.soak_stability_minutes} menit · ${res.test.passed ? 'LOLOS' : 'GAGAL <5 mnt'}).`
      );
      setSoakForm((f) => ({ ...f, notes: '' }));
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleSavePref(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/tdu-pellet/preference', { method: 'POST', body: prefForm });
      onNotify?.(`TDU Pilihan tersimpan — Pemenang Palung ${res.test.winner_trough}!`);
      setPrefForm((f) => ({ ...f, notes: '' }));
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleSaveIntake(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/tdu-pellet/intake', { method: 'POST', body: intakeForm });
      onNotify?.(`TDU Intake tersimpan (${res.log.net_intake_kg} kg netto · ${res.log.pct_body_weight}% BB).`);
      setIntakeForm((f) => ({ ...f, notes: '' }));
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleSyncSheets() {
    setSyncing(true);
    try {
      const res = await apiRequest('/tdu-pellet/sync-sheets', { method: 'POST' });
      onNotify?.(res.summary);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSyncing(false);
    }
  }

  async function requestDelete(kind, id, label) {
    const ok = await confirm({
      title: `Hapus Data ${label}?`,
      message: 'Data uji TDU pelet ini akan dihapus permanen dari database lokal.',
      confirmLabel: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await apiRequest(`/tdu-pellet/${kind}/${id}`, { method: 'DELETE' });
      onNotify?.(`Data ${label} berhasil dihapus.`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  const analytics = data?.analytics || {
    soak: { total: 0, passed: 0, failed: 0, marten_avg_minutes: 0, competitor_avg_minutes: 0, by_group: [] },
    preference: { total: 0, marten_win_rate_pct: 0, avg_pct_a: 0, avg_pct_b: 0, avg_pct_c: 0 },
    intake: { total: 0, avg_intake_per_pig_kg: 0, avg_pct_body_weight: 0, total_net_kg: 0 },
  };

  const soakGroups = analytics.soak.by_group || [];
  const maxSoakMin = Math.max(30, ...soakGroups.map((g) => g.avg_minutes || 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 18 }}>
      <div className="card" ref={chartCardRef}>
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Droplets size={17} color="var(--brand-forest)" />
              TDU Pelet — Rendam, Pilihan 3 Palung &amp; Intake Harian (Kalkulator v3)
            </h3>
            <p className="card-desc">
              3 tab uji mutu fisik &amp; palatabilitas pelet MARTEN vs Kompetitor yang tertaut langsung ke kode batch produksi.
            </p>
          </div>
          <div className="card-header-actions">
            {canSync && (
              <button
                type="button"
                className="btn btn-outline btn-sm no-export"
                onClick={handleSyncSheets}
                disabled={syncing}
              >
                <RefreshCw size={13} className={syncing ? 'spin' : ''} />
                {syncing ? 'Menyinkronkan...' : 'Sync 3 Tab GSheets'}
              </button>
            )}
            <CardExportMenu
              cardRef={chartCardRef}
              title="Ringkasan TDU Pelet MARTEN vs Kompetitor"
              subtitle={`Rendam MARTEN ${analytics.soak.marten_avg_minutes} mnt vs Kompetitor ${analytics.soak.competitor_avg_minutes} mnt · Menang Pilihan ${analytics.preference.marten_win_rate_pct}%`}
              filename="tdu_pelet_rendam_pilihan_intake"
              table={{
                headers: ['Kelompok Uji', 'Total Uji', 'Lolos (>=5m)', 'Gagal (<5m)', 'Rata-rata Tahan (mnt)'],
                rows: soakGroups.map((g) => [g.label, g.total_tests, g.passed_tests, g.failed_tests, g.avg_minutes]),
              }}
              onNotify={onNotify}
              compact
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Ketahanan Rendam MARTEN</span>
              <Droplets size={16} />
            </div>
            <div className="kpi-value mono">{formatNum(analytics.soak.marten_avg_minutes, 1)} mnt</div>
            <div className="kpi-meta">
              Kompetitor: {formatNum(analytics.soak.competitor_avg_minutes, 1)} mnt · Gagal (&lt;5m): {analytics.soak.failed} (dikecualikan)
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Kemenangan Uji 3 Palung</span>
              <Award size={16} />
            </div>
            <div className="kpi-value mono">{formatNum(analytics.preference.marten_win_rate_pct, 1)}%</div>
            <div className="kpi-meta">
              Rata-rata konsumsi A: {analytics.preference.avg_pct_a}% · B: {analytics.preference.avg_pct_b}% · C: {analytics.preference.avg_pct_c}%
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Rata-rata Intake / Ekor</span>
              <Utensils size={16} />
            </div>
            <div className="kpi-value mono">{formatNum(analytics.intake.avg_intake_per_pig_kg, 2)} kg</div>
            <div className="kpi-meta">
              Rata-rata % Bobot Badan: <strong>{formatNum(analytics.intake.avg_pct_body_weight, 2)}%</strong> ({analytics.intake.total} log)
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total Sampel TDU Pelet</span>
              <Scale size={16} />
            </div>
            <div className="kpi-value mono">
              {analytics.soak.total + analytics.preference.total + analytics.intake.total}
            </div>
            <div className="kpi-meta">
              Rendam {analytics.soak.total} · Pilihan {analytics.preference.total} · Intake {analytics.intake.total}
            </div>
          </div>
        </div>

        {/* Comparative Bar Visualization */}
        {soakGroups.length > 0 && (
          <div style={{ marginBottom: 16, padding: 14, borderRadius: 12, background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>
              Perbandingan Ketahanan Air Rata-rata (Menit, Eksklusi Gagal &lt;5 Menit)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {soakGroups.map((g) => {
                const pct = Math.min(100, Math.round(((g.avg_minutes || 0) / maxSoakMin) * 100));
                const isMarten = /marten/i.test(g.brand);
                return (
                  <div key={g.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 240px) 1fr 78px', alignItems: 'center', gap: 10, fontSize: 12 }}>
                    <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{g.label}</div>
                    <div className="progress-track" style={{ height: 10 }}>
                      <div
                        className={`progress-fill ${isMarten ? '' : 'amber'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mono text-right" style={{ fontWeight: 700 }}>
                      {g.avg_minutes} mnt
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="tabs" style={{ marginBottom: 14 }}>
          <button type="button" className={`tab-btn ${subTab === 'rendam' ? 'active' : ''}`} onClick={() => setSubTab('rendam')}>
            <Droplets size={14} /> 1. TDU RENDAM ({data?.soak_tests?.length || 0})
          </button>
          <button type="button" className={`tab-btn ${subTab === 'pilihan' ? 'active' : ''}`} onClick={() => setSubTab('pilihan')}>
            <Award size={14} /> 2. TDU PILIHAN ({data?.preference_tests?.length || 0})
          </button>
          <button type="button" className={`tab-btn ${subTab === 'intake' ? 'active' : ''}`} onClick={() => setSubTab('intake')}>
            <Utensils size={14} /> 3. TDU INTAKE ({data?.intake_logs?.length || 0})
          </button>
        </div>

        {/* SUB-TAB 1: TDU RENDAM */}
        {subTab === 'rendam' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <form onSubmit={handleSaveSoak} className="sub-box-card">
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                Input Uji Ketahanan Air (TDU RENDAM — 5 / 10 / 15 / 30 Menit)
              </div>
              <div className="form-grid-3" style={{ gap: 10 }}>
                <div className="form-group">
                  <label>Tanggal Uji</label>
                  <input type="date" value={soakForm.test_date} onChange={(e) => setSoakForm({ ...soakForm, test_date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Kode Batch (opsional)</label>
                  <input value={soakForm.batch_code} onChange={(e) => setSoakForm({ ...soakForm, batch_code: e.target.value })} placeholder="MRT-20261210-01" />
                </div>
                <div className="form-group">
                  <label>Merek / Sumber</label>
                  <select value={soakForm.brand} onChange={(e) => setSoakForm({ ...soakForm, brand: e.target.value })}>
                    <option value="MARTEN">MARTEN</option>
                    <option value="CP Grower">CP (Kompetitor)</option>
                    <option value="De Heus">De Heus (Kompetitor)</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Varian</label>
                  <select value={soakForm.variant} onChange={(e) => setSoakForm({ ...soakForm, variant: e.target.value })}>
                    <option value="Starter">Starter</option>
                    <option value="Grower">Grower</option>
                    <option value="Finisher">Finisher</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Perlakuan / Perekat</label>
                  <input value={soakForm.treatment} onChange={(e) => setSoakForm({ ...soakForm, treatment: e.target.value })} placeholder="Lignobond 0.1% / Lem tapioka" />
                </div>
                <div className="form-group">
                  <label>Jumlah Butir Diuji</label>
                  <input type="number" min="1" value={soakForm.pellets_tested} onChange={(e) => setSoakForm({ ...soakForm, pellets_tested: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Utuh Menit ke-5</label>
                  <input type="number" min="0" value={soakForm.intact_5m} onChange={(e) => setSoakForm({ ...soakForm, intact_5m: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Utuh Menit ke-10</label>
                  <input type="number" min="0" value={soakForm.intact_10m} onChange={(e) => setSoakForm({ ...soakForm, intact_10m: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Utuh Menit ke-15</label>
                  <input type="number" min="0" value={soakForm.intact_15m} onChange={(e) => setSoakForm({ ...soakForm, intact_15m: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Utuh Menit ke-30</label>
                  <input type="number" min="0" value={soakForm.intact_30m} onChange={(e) => setSoakForm({ ...soakForm, intact_30m: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Kadar Air Pelet (%)</label>
                  <input type="number" step="0.1" value={soakForm.moisture_pct} onChange={(e) => setSoakForm({ ...soakForm, moisture_pct: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Catatan</label>
                  <input value={soakForm.notes} onChange={(e) => setSoakForm({ ...soakForm, notes: e.target.value })} placeholder="Air suhu ruang 28°C" />
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Simpan Hasil TDU Rendam
                </button>
              </div>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Batch</th>
                    <th>Merek &amp; Perlakuan</th>
                    <th className="text-right">5m / 10m / 15m / 30m</th>
                    <th className="text-right">Stabil</th>
                    <th>Status</th>
                    {canDelete && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {(data?.soak_tests || []).map((r) => (
                    <tr key={r.id}>
                      <td className="mono">{r.test_date}</td>
                      <td className="mono">{r.batch_code || '—'}</td>
                      <td>
                        <strong>{r.brand}</strong> · {r.variant}
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{r.treatment || 'Standar'}</div>
                      </td>
                      <td className="text-right mono">
                        {r.intact_5m} / {r.intact_10m} / {r.intact_15m} / {r.intact_30m} (dr {r.pellets_tested})
                      </td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>{r.soak_stability_minutes} mnt</td>
                      <td>
                        <span className={`badge ${r.passed ? 'badge-ok' : 'badge-danger'}`}>
                          {r.passed ? 'LOLOS' : 'GAGAL (<5m)'}
                        </span>
                      </td>
                      {canDelete && (
                        <td>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => requestDelete('soak', r.id, 'TDU Rendam')}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {(!data?.soak_tests || data.soak_tests.length === 0) && (
                    <tr>
                      <td colSpan={canDelete ? 7 : 6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                        Belum ada data TDU Rendam. Input uji baru di atas atau tekan Sync 3 Tab GSheets.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: TDU PILIHAN */}
        {subTab === 'pilihan' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <form onSubmit={handleSavePref} className="sub-box-card">
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                Input Uji Palatabilitas 3 Palung (Cafeteria Preference Test)
              </div>
              <div className="form-grid-3" style={{ gap: 10 }}>
                <div className="form-group">
                  <label>Tanggal Uji</label>
                  <input type="date" value={prefForm.test_date} onChange={(e) => setPrefForm({ ...prefForm, test_date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Kode Kandang</label>
                  <input value={prefForm.pen_code} onChange={(e) => setPrefForm({ ...prefForm, pen_code: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Jumlah Babi (ekor)</label>
                  <input type="number" min="1" value={prefForm.pig_count} onChange={(e) => setPrefForm({ ...prefForm, pig_count: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Label Palung A</label>
                  <input value={prefForm.trough_a_label} onChange={(e) => setPrefForm({ ...prefForm, trough_a_label: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Label Palung B</label>
                  <input value={prefForm.trough_b_label} onChange={(e) => setPrefForm({ ...prefForm, trough_b_label: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Label Palung C</label>
                  <input value={prefForm.trough_c_label} onChange={(e) => setPrefForm({ ...prefForm, trough_c_label: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Porsi Awal / Palung (kg)</label>
                  <input type="number" step="0.1" value={prefForm.offered_kg_each} onChange={(e) => setPrefForm({ ...prefForm, offered_kg_each: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Sisa Palung A (kg)</label>
                  <input type="number" step="0.05" value={prefForm.leftover_a_kg} onChange={(e) => setPrefForm({ ...prefForm, leftover_a_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Sisa Palung B (kg)</label>
                  <input type="number" step="0.05" value={prefForm.leftover_b_kg} onChange={(e) => setPrefForm({ ...prefForm, leftover_b_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Sisa Palung C (kg)</label>
                  <input type="number" step="0.05" value={prefForm.leftover_c_kg} onChange={(e) => setPrefForm({ ...prefForm, leftover_c_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Catatan</label>
                  <input value={prefForm.notes} onChange={(e) => setPrefForm({ ...prefForm, notes: e.target.value })} placeholder="Respons makan babi 30 menit pertama" />
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Simpan Hasil TDU Pilihan
                </button>
              </div>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Kandang</th>
                    <th className="text-right">Palung A (%)</th>
                    <th className="text-right">Palung B (%)</th>
                    <th className="text-right">Palung C (%)</th>
                    <th>Pemenang</th>
                    {canDelete && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {(data?.preference_tests || []).map((p) => (
                    <tr key={p.id}>
                      <td className="mono">{p.test_date}</td>
                      <td>
                        <strong>{p.pen_code}</strong> ({p.pig_count} ekor)
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          A: {p.trough_a_label} · B: {p.trough_b_label} · C: {p.trough_c_label}
                        </div>
                      </td>
                      <td className="text-right mono">{p.consumed_a_kg} kg ({p.pct_a}%)</td>
                      <td className="text-right mono">{p.consumed_b_kg} kg ({p.pct_b}%)</td>
                      <td className="text-right mono">{p.consumed_c_kg} kg ({p.pct_c}%)</td>
                      <td>
                        <span className={`badge ${p.winner_trough === 'B' ? 'badge-warn' : 'badge-ok'}`}>
                          Palung {p.winner_trough}
                        </span>
                      </td>
                      {canDelete && (
                        <td>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => requestDelete('preference', p.id, 'TDU Pilihan')}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {(!data?.preference_tests || data.preference_tests.length === 0) && (
                    <tr>
                      <td colSpan={canDelete ? 7 : 6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                        Belum ada data TDU Pilihan 3 Palung.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: TDU INTAKE */}
        {subTab === 'intake' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <form onSubmit={handleSaveIntake} className="sub-box-card">
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                Input Konsumsi Harian per Batch &amp; Kandang/Crate (TDU INTAKE)
              </div>
              <div className="form-grid-3" style={{ gap: 10 }}>
                <div className="form-group">
                  <label>Tanggal</label>
                  <input type="date" value={intakeForm.record_date} onChange={(e) => setIntakeForm({ ...intakeForm, record_date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Kode Batch Produksi *</label>
                  <input value={intakeForm.batch_code} onChange={(e) => setIntakeForm({ ...intakeForm, batch_code: e.target.value })} placeholder="MRT-20261210-01" required />
                </div>
                <div className="form-group">
                  <label>Kandang / Crate *</label>
                  <input value={intakeForm.pen_or_crate} onChange={(e) => setIntakeForm({ ...intakeForm, pen_or_crate: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Jumlah Babi</label>
                  <input type="number" min="1" value={intakeForm.pig_count} onChange={(e) => setIntakeForm({ ...intakeForm, pig_count: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Rata-rata Bobot (kg)</label>
                  <input type="number" step="0.5" value={intakeForm.avg_weight_kg} onChange={(e) => setIntakeForm({ ...intakeForm, avg_weight_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Diberikan (kg)</label>
                  <input type="number" step="0.1" value={intakeForm.offered_kg} onChange={(e) => setIntakeForm({ ...intakeForm, offered_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Sisa / Tolak (kg)</label>
                  <input type="number" step="0.1" value={intakeForm.leftover_kg} onChange={(e) => setIntakeForm({ ...intakeForm, leftover_kg: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label>Perilaku Makan</label>
                  <input value={intakeForm.eating_behavior} onChange={(e) => setIntakeForm({ ...intakeForm, eating_behavior: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Kondisi Pelet</label>
                  <input value={intakeForm.pellet_condition} onChange={(e) => setIntakeForm({ ...intakeForm, pellet_condition: e.target.value })} />
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Simpan Log TDU Intake
                </button>
              </div>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Batch &amp; Kandang</th>
                    <th className="text-right">Diberi / Sisa</th>
                    <th className="text-right">Netto (kg)</th>
                    <th className="text-right">kg / Ekor</th>
                    <th className="text-right">% Bobot Badan</th>
                    <th>Kondisi</th>
                    {canDelete && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {(data?.intake_logs || []).map((l) => (
                    <tr key={l.id}>
                      <td className="mono">{l.record_date}</td>
                      <td>
                        <strong className="mono">{l.batch_code}</strong> · {l.pen_or_crate}
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{l.pig_count} ekor @ {l.avg_weight_kg} kg (Hari-{l.day_number})</div>
                      </td>
                      <td className="text-right mono">{l.offered_kg} / {l.leftover_kg}</td>
                      <td className="text-right mono" style={{ fontWeight: 700 }}>{l.net_intake_kg}</td>
                      <td className="text-right mono">{l.intake_per_pig_kg}</td>
                      <td className="text-right mono">
                        <span className={`badge ${l.pct_body_weight >= 3.5 ? 'badge-ok' : 'badge-warn'}`}>
                          {l.pct_body_weight}%
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>{l.eating_behavior} · {l.pellet_condition}</td>
                      {canDelete && (
                        <td>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => requestDelete('intake', l.id, 'TDU Intake')}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {(!data?.intake_logs || data.intake_logs.length === 0) && (
                    <tr>
                      <td colSpan={canDelete ? 8 : 7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                        Belum ada log TDU Intake.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
