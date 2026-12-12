import React, { useEffect, useState } from 'react';
import {
  FolderTree,
  TrendingUp,
  Truck,
  ClipboardCheck,
  ShieldAlert,
  Calculator,
  Plus,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Search,
  Users,
  Award,
  Activity,
} from 'lucide-react';
import { apiRequest, formatRp, formatNum } from '../api/client';
import TduPelletPanel from '../components/TduPelletPanel';
import QmsLabRegulatoryPanel from '../components/QmsLabRegulatoryPanel';

export default function KerangkaBisnisPage({ user, onNotify, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('ekosistem');
  const [sopSearch, setSopSearch] = useState('');
  const [sopGroup, setSopGroup] = useState('ALL');

  // Interactive Landed Cost Calculator state
  const [lcMode, setLcMode] = useState('jagung_kontainer');
  const [lcInput, setLcInput] = useState({
    local_nabire_rp: 6000,
    sea_freight_rp: 11000000,
    tongkol_price_rp: 3400,
    pipil_price_rp: 4700,
    volume_kg: 2000,
    dry_price_rp: 5000,
    sea_freight_per_kg: 1800,
    benchmark_makassar_rp: 11000,
  });
  const [lcResult, setLcResult] = useState(null);

  // Interactive LD-PB Pig Weight & Gompertz Calculator state
  const [pigInput, setPigInput] = useState({
    chest_girth_cm: 92,
    body_length_cm: 105,
    age_days: 120,
    measured_weight_kg: '',
  });
  const [pigResult, setPigResult] = useState(null);

  // Forms for CRUD: NCR, PoC Trial, Risk
  const [ncrForm, setNcrForm] = useState({
    source_type: 'Produksi',
    batch_code: '',
    machine_code: 'LET180B',
    severity: 'Sedang',
    description: '',
    root_cause: '',
    disposition: 'Rework',
    capa_action: '',
    pic_name: 'Theo',
  });
  const [pocForm, setPocForm] = useState({
    kandang_name: '',
    feed_type: 'MARTEN Grower In-House',
    phase: 'Grower',
    pig_count: 10,
    observation_days: 14,
    initial_weight_kg: 35,
    current_weight_kg: 45,
    intake_g_per_day: 2000,
    notes: '',
  });
  const [riskForm, setRiskForm] = useState({
    title: '',
    category: 'Operasional',
    likelihood: 3,
    impact: 4,
    mitigation: '',
    pic_name: 'Theo',
  });

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiRequest('/framework');
      setData(res);
      setLcResult(res.supply_chain?.default_landed_cost || null);
      setPigResult(res.farm_poc?.default_weight_calc || null);
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCalcLandedCost(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/framework/landed-cost', {
        method: 'POST',
        body: { mode: lcMode, ...lcInput },
      });
      setLcResult(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCalcPigWeight(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/framework/pig-weight', {
        method: 'POST',
        body: pigInput,
      });
      setPigResult(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreateNcr(e) {
    e.preventDefault();
    try {
      await apiRequest('/framework/ncr', { method: 'POST', body: ncrForm });
      onNotify?.('Tiket NCR & CAPA berhasil dicatat!');
      setNcrForm({ ...ncrForm, batch_code: '', description: '', root_cause: '', capa_action: '' });
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleUpdateNcrStatus(id, status) {
    try {
      await apiRequest(`/framework/ncr/${id}`, { method: 'PATCH', body: { status } });
      onNotify?.(`Status NCR diperbarui ke "${status}".`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreatePoc(e) {
    e.preventDefault();
    try {
      await apiRequest('/framework/poc-trials', { method: 'POST', body: pocForm });
      onNotify?.('Data PoC Kandang berhasil ditambahkan!');
      setPocForm({ ...pocForm, kandang_name: '', notes: '' });
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreateRisk(e) {
    e.preventDefault();
    try {
      await apiRequest('/framework/risks', { method: 'POST', body: riskForm });
      onNotify?.('Risiko baru ditambahkan ke register!');
      setRiskForm({ title: '', category: 'Operasional', likelihood: 3, impact: 4, mitigation: '', pic_name: 'Theo' });
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleToggleRiskStatus(risk) {
    const next = risk.status === 'Aktif' ? 'Mitigasi' : risk.status === 'Mitigasi' ? 'Selesai' : 'Aktif';
    try {
      await apiRequest(`/framework/risks/${risk.id}`, { method: 'PATCH', body: { status: next } });
      onNotify?.(`Status risiko #${risk.risk_no} → ${next}`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleUpdateOapStaff(staff, patch) {
    try {
      await apiRequest(`/framework/oap-autonomy/${staff.username}`, { method: 'PATCH', body: patch });
      onNotify?.(`Evaluasi kemandirian ${staff.full_name} diperbarui.`);
      loadData();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  if (loading && !data) {
    return (
      <div className="card">
        <div className="card-title">Memuat Kerangka Sistem Bisnis MARTEN (16 Folder Aktif GDrive + Arsip)...</div>
      </div>
    );
  }

  const summary = data?.executive_summary || {};
  const totalAutomations = summary.total_automations ?? 6;
  const sops = (data?.qms?.sops || []).filter((s) => {
    const matchGrp = sopGroup === 'ALL' || s.group_code === sopGroup;
    const q = sopSearch.trim().toLowerCase();
    const matchText =
      !q ||
      s.sop_code.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q);
    return matchGrp && matchText;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Executive KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Ekosistem GDrive Induk</span>
            <FolderTree size={18} />
          </div>
          <div className="kpi-value">{summary.total_subfolders || 17} Folder</div>
          <div className="kpi-meta">{(summary.total_indexed_files || 0).toLocaleString('id-ID')} dokumen terindeks penuh</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Target Bisnis 2027 (Base)</span>
            <TrendingUp size={18} />
          </div>
          <div className="kpi-value">{(summary.target_2027_base_sak50 || 26500).toLocaleString('id-ID')} sak</div>
          <div className="kpi-meta">Rev Rp 13,25 M · Margin 40% Rp 5,30 M (Stretch 38.000 sak)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">QMS SOP Terkendali v1.4</span>
            <ClipboardCheck size={18} />
          </div>
          <div className="kpi-value">{summary.total_sops_v14 || 35} SOP</div>
          <div className="kpi-meta">{summary.total_training_modules || 15} modul sertifikasi · {summary.open_ncr_count || 0} NCR terbuka</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Risiko & PoC Ternak</span>
            <ShieldAlert size={18} />
          </div>
          <div className="kpi-value">{summary.high_risks_count || 0} Risiko ≥16</div>
          <div className="kpi-meta">{summary.poc_trials_count || 0} trial PoC · Kapasitas 3-shift: {summary.current_monthly_capacity_sak50} sak/bln</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="tabs">
        <button className={`tab-btn ${tab === 'ekosistem' ? 'active' : ''}`} onClick={() => setTab('ekosistem')}>
          <FolderTree size={15} /> Peta 16 Folder Aktif &amp; Backlog
        </button>
        <button className={`tab-btn ${tab === 'bisnis27' ? 'active' : ''}`} onClick={() => setTab('bisnis27')}>
          <TrendingUp size={15} /> Bisnis 2027, 3-Shift &amp; Risiko
        </button>
        <button className={`tab-btn ${tab === 'supply' ? 'active' : ''}`} onClick={() => setTab('supply')}>
          <Truck size={15} /> Supply Chain &amp; Kompetitor
        </button>
        <button className={`tab-btn ${tab === 'poc' ? 'active' : ''}`} onClick={() => setTab('poc')}>
          <Activity size={15} /> Kandang, PoC &amp; TDU Pelet
        </button>
        <button className={`tab-btn ${tab === 'qms' ? 'active' : ''}`} onClick={() => setTab('qms')}>
          <ClipboardCheck size={15} /> QMS SOP v1.4, Lab, Regulasi &amp; SDM OAP
        </button>
      </div>

      {/* TAB 1: PETA 16 FOLDER AKTIF GDRIVE (+ ARSIP) & 8 ISIAN KOSONG KRITIS */}
      {tab === 'ekosistem' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Arsitektur Sistem Bisnis Pabrik Pakan MARTEN (16 Folder Aktif GDrive + 99_Arsip_Non_ePabrik)</div>
                <div className="card-desc">
                  Seluruh folder internal dari{' '}
                  <a href={data?.root_gdrive?.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                    Proyek Marten - Pakan Babi KPG <ExternalLink size={12} style={{ display: 'inline' }} />
                  </a>{' '}
                  telah dipetakan ke modul ePabrik dan dipantau otomatis oleh <strong>{totalAutomations} Background Automations</strong>.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-amber btn-sm" onClick={() => onNavigate?.('automations')}>
                  Buka Pusat Otomasi ({totalAutomations} Jobs)
                </button>
                <button className="btn btn-outline btn-sm" onClick={loadData}>
                  <RefreshCw size={14} /> Muat Ulang
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Subfolder GDrive</th>
                    <th>Domain Sistem Bisnis</th>
                    <th>Pilar STES</th>
                    <th>Jumlah File</th>
                    <th>Dokumen Kanonik Utama</th>
                    <th>Modul Aplikasi</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.folder_ecosystem || []).map((f) => (
                    <tr key={f.code}>
                      <td><strong>{f.code}</strong></td>
                      <td>{f.title}</td>
                      <td><span className="badge badge-info">{f.pillar}</span></td>
                      <td><strong>{f.file_count}</strong></td>
                      <td style={{ fontSize: 12.5 }}>{f.canonical}</td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => onNavigate?.(f.module)}>
                          Buka →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">8 Isian Kosong Kritis (Data Readiness Backlog dari Lampiran_Pakan_Babi_2027_v1)</div>
                <div className="card-desc">Dipantau otomatis oleh AUTO-05 untuk memastikan proyeksi 2027 dan klaim nutrisi berbasis bukti lab & aktual.</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data / Validasi yang Harus Dilengkapi</th>
                    <th>PIC</th>
                    <th>Folder Sumber</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.critical_data_gaps || []).map((g) => (
                    <tr key={g.id}>
                      <td>{g.id}</td>
                      <td>{g.item}</td>
                      <td><strong>{g.pic}</strong></td>
                      <td><span className="badge badge-neutral">{g.folder}</span></td>
                      <td><span className="badge badge-warn">{g.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROYEKSI BISNIS 2027, 3-SHIFT, RISIKO & VENDOR */}
      {tab === 'bisnis27' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Alokasi Margin 40% KPG (Basis Perencanaan 2027)</div>
                  <div className="card-desc">Dari Lampiran_Pakan_Babi_2027_v1 & notes biz27 0926v9 · Margin riil Rp 199.820/sak (40%)</div>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pos Alokasi</th>
                      <th>Porsi</th>
                      <th>Base 26.500 sak</th>
                      <th>Stretch 38.000 sak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.projection_2027?.margin_allocation || []).map((m) => (
                      <tr key={m.pos}>
                        <td><strong>{m.pos}</strong></td>
                        <td><span className="badge badge-ok">{m.pct}%</span></td>
                        <td>{formatRp(m.base_rp)}</td>
                        <td>{formatRp(m.stretch_rp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Skenario 3-Shift (PLN 7.700 VA) & Uji Realita Gap 2027</div>
                  <div className="card-desc">{data?.shift_3_operations?.source}</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginBottom: 12 }}>
                <div className="kpi-card" style={{ padding: 12 }}>
                  <div className="kpi-label">Output 3-Shift (12 jam/hr)</div>
                  <div className="kpi-value" style={{ fontSize: 20 }}>798 kg/hr</div>
                  <div className="kpi-meta">16 sak 50 kg/hr · 319 sak/bln (20 hr)</div>
                </div>
                <div className="kpi-card" style={{ padding: 12 }}>
                  <div className="kpi-label">Gap Mar 2027 (2.000 sak)</div>
                  <div className="kpi-value" style={{ fontSize: 20 }}>4,9× – 11,8×</div>
                  <div className="kpi-meta">Wajib mesin ROT190/260 + PLN 23 kVA</div>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Shift</th>
                      <th>Jam</th>
                      <th>Mesin RUN</th>
                      <th>★ SOP Penuh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.shift_3_operations?.shifts || []).map((sh) => (
                      <tr key={sh.shift}>
                        <td><strong>{sh.shift}</strong></td>
                        <td>{sh.start}–{sh.end} ({sh.hours}j)</td>
                        <td>{sh.machine_run}</td>
                        <td>{sh.full_sop_box}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Proyeksi Volume & Revenue Bulanan 2027 (Base vs Stretch)</div>
                <div className="card-desc">Harga acuan Rp 500.000/sak 50 kg · Headcount Des 2027: 10 orang (Payroll Rp 35 jt/bln) · Investasi Fase 1+2 est. Rp 246,96 jt.</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th>Base (sak)</th>
                    <th>Stretch (sak)</th>
                    <th>Base kg/hr</th>
                    <th>Jam Mesin/hr (Base/Stretch)</th>
                    <th>Revenue Base</th>
                    <th>Margin Base 40%</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.projection_2027?.monthly || []).map((row) => (
                    <tr key={row.month}>
                      <td><strong>{row.month} 2027</strong></td>
                      <td>{row.base_sak.toLocaleString('id-ID')}</td>
                      <td>{row.stretch_sak.toLocaleString('id-ID')}</td>
                      <td>{row.base_kg_day.toLocaleString('id-ID')}</td>
                      <td>{row.base_hours_day}j / {row.stretch_hours_day}j</td>
                      <td>{formatRp(row.base_revenue_rp)}</td>
                      <td>{formatRp(row.base_margin40_rp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">SOP Break + Maintenance Roller (Eskalasi Level 1 → Level 2 → Level 3)</div>
                <div className="card-desc">Prosedur 14 langkah dari papan tulis 24 Nov 2026 untuk mencegah roller macet & panas seperti insiden 30 Nov.</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Langkah</th>
                    <th>Level Eskalasi</th>
                    <th>Pelaksana</th>
                    <th>Tindakan Standar</th>
                    <th>Alat / Bahan</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.shift_3_operations?.roller_sop_steps || []).map((st) => (
                    <tr key={st.step}>
                      <td><strong>{st.step}</strong></td>
                      <td>
                        <span className={`badge ${st.level.includes('3') ? 'badge-danger' : st.level.includes('2') ? 'badge-warn' : 'badge-ok'}`}>
                          {st.level}
                        </span>
                      </td>
                      <td>{st.actor}</td>
                      <td>{st.action}</td>
                      <td>{st.tools}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Risk Register CRUD */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Register Risiko Bisnis & Operasional (Skor = Kemungkinan × Dampak)</div>
                <div className="card-desc">Klik status untuk memperbarui progres mitigasi (Aktif → Mitigasi → Selesai).</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Temuan / Risiko</th>
                    <th>Kategori</th>
                    <th>K×D</th>
                    <th>Skor</th>
                    <th>Rencana Mitigasi</th>
                    <th>PIC</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.risks || []).map((r) => (
                    <tr key={r.id}>
                      <td>{r.risk_no}</td>
                      <td><strong>{r.title}</strong></td>
                      <td><span className="badge badge-neutral">{r.category}</span></td>
                      <td>{r.likelihood}×{r.impact}</td>
                      <td>
                        <span className={`badge ${r.score >= 20 ? 'badge-danger' : r.score >= 12 ? 'badge-warn' : 'badge-info'}`}>
                          {r.score}
                        </span>
                      </td>
                      <td style={{ fontSize: 12.5 }}>{r.mitigation}</td>
                      <td>{r.pic_name}</td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => handleToggleRiskStatus(r)}>
                          {r.status}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateRisk} style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13.5 }}>Tambah Risiko Baru</div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label>Judul Risiko</label>
                  <input value={riskForm.title} onChange={(e) => setRiskForm({ ...riskForm, title: e.target.value })} placeholder="Contoh: Keterlambatan kapal Makassar..." required />
                </div>
                <div className="form-group">
                  <label>Kategori</label>
                  <select value={riskForm.category} onChange={(e) => setRiskForm({ ...riskForm, category: e.target.value })}>
                    <option>Operasional</option>
                    <option>Kapasitas</option>
                    <option>Energi</option>
                    <option>Supply Chain</option>
                    <option>Keuangan</option>
                    <option>SDM OAP</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Kemungkinan (1–5) / Dampak (1–5)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" min="1" max="5" value={riskForm.likelihood} onChange={(e) => setRiskForm({ ...riskForm, likelihood: Number(e.target.value) })} />
                    <input type="number" min="1" max="5" value={riskForm.impact} onChange={(e) => setRiskForm({ ...riskForm, impact: Number(e.target.value) })} />
                  </div>
                </div>
              </div>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <div className="form-group">
                  <label>Rencana Mitigasi</label>
                  <input value={riskForm.mitigation} onChange={(e) => setRiskForm({ ...riskForm, mitigation: e.target.value })} placeholder="Langkah konkret mitigasi..." required />
                </div>
                <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                  <label>PIC</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input value={riskForm.pic_name} onChange={(e) => setRiskForm({ ...riskForm, pic_name: e.target.value })} />
                    <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Simpan</button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: SUPPLY CHAIN LANDED COST, KOMPETITOR & MARKETING */}
      {tab === 'supply' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title"><Calculator size={16} style={{ display: 'inline', marginRight: 6 }} />Kalkulator Landed Cost Supply Chain (Malang–Nabire & Ikan Supiori)</div>
                <div className="card-desc">Diangkat dari 04_Supply_Chain/Kalkulator_Landed_Cost_Jagung_Malang_Nabire_v1 & Rencana_Ikan_Supiori_v1.</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className={`btn btn-sm ${lcMode === 'jagung_kontainer' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setLcMode('jagung_kontainer')}>
                  Jagung Kontainer 20ft
                </button>
                <button className={`btn btn-sm ${lcMode === 'ikan_supiori' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setLcMode('ikan_supiori')}>
                  Ikan Supiori–Biak–Nabire
                </button>
              </div>
            </div>

            <form onSubmit={handleCalcLandedCost} className="form-grid-3" style={{ marginBottom: 14 }}>
              {lcMode === 'jagung_kontainer' ? (
                <>
                  <div className="form-group">
                    <label>Harga Lokal Nabire (Rp/kg)</label>
                    <input type="number" value={lcInput.local_nabire_rp} onChange={(e) => setLcInput({ ...lcInput, local_nabire_rp: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>Harga Pipil Malang (Rp/kg)</label>
                    <input type="number" value={lcInput.pipil_price_rp} onChange={(e) => setLcInput({ ...lcInput, pipil_price_rp: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>Ongkos Laut SBY–Nabire 20ft (Rp)</label>
                    <input type="number" value={lcInput.sea_freight_rp} onChange={(e) => setLcInput({ ...lcInput, sea_freight_rp: Number(e.target.value) })} />
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label>Volume Ikan Kering (kg)</label>
                    <input type="number" value={lcInput.volume_kg} onChange={(e) => setLcInput({ ...lcInput, volume_kg: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>Harga Ikan Kering Supiori (Rp/kg)</label>
                    <input type="number" value={lcInput.dry_price_rp} onChange={(e) => setLcInput({ ...lcInput, dry_price_rp: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label>Benchmark Tepung Ikan Makassar (Rp/kg)</label>
                    <input type="number" value={lcInput.benchmark_makassar_rp} onChange={(e) => setLcInput({ ...lcInput, benchmark_makassar_rp: Number(e.target.value) })} />
                  </div>
                </>
              )}
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }}>
                  <Calculator size={14} /> Hitung Landed Cost di Gudang Wonorejo
                </button>
              </div>
            </form>

            {lcResult?.mode === 'jagung_kontainer' && (
              <div className="grid-2">
                {[lcResult.scenario_a_tongkol, lcResult.scenario_b_pipil].map((sc) => (
                  <div key={sc.label} className="kpi-card" style={{ padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong>{sc.label}</strong>
                      <span className={`badge ${sc.verdict === 'LAYAK' ? 'badge-ok' : sc.verdict === 'TIPIS' ? 'badge-warn' : 'badge-danger'}`}>
                        {sc.verdict}
                      </span>
                    </div>
                    <div className="kpi-value" style={{ fontSize: 22 }}>{formatRp(sc.landed_cost_per_kg)} / kg</div>
                    <div className="kpi-meta">
                      Netto tiba: {sc.net_pipil_kg.toLocaleString('id-ID')} kg · Selisih vs lokal: {sc.diff_vs_local_rp >= 0 ? '+' : ''}{formatRp(sc.diff_vs_local_rp)}/kg ({sc.diff_vs_local_pct}%)
                    </div>
                    <div className="kpi-meta">Total biaya: {formatRp(sc.total_cost_rp)} · Hemat/(Rugi)/kontainer: {formatRp(sc.savings_per_container_rp)}</div>
                  </div>
                ))}
              </div>
            )}

            {lcResult?.mode === 'ikan_supiori' && (
              <div className="kpi-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>Rute Ikan Supiori → Biak → Nabire → Wonorejo ({lcResult.volume_kg.toLocaleString('id-ID')} kg)</strong>
                  <span className={`badge ${lcResult.verdict.includes('LAYAK') ? 'badge-ok' : 'badge-danger'}`}>{lcResult.verdict}</span>
                </div>
                <div className="kpi-value" style={{ fontSize: 22, marginTop: 6 }}>{formatRp(lcResult.landed_cost_per_kg)} / kg netto</div>
                <div className="kpi-meta">
                  Netto tiba: {lcResult.net_kg.toLocaleString('id-ID')} kg · Hemat vs Makassar ({formatRp(lcResult.benchmark_per_kg)}/kg): {formatRp(lcResult.savings_per_kg)}/kg (Total {formatRp(lcResult.savings_total_rp)})
                </div>
              </div>
            )}
          </div>

          {/* Competitor Matrix */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Matriks Harga & Nutrisi Kompetitor Nabire vs MARTEN KPG</div>
                <div className="card-desc">Dari 04_Supply_Chain/DB_Harga_Pakan_v2 & 11_Marketing/Marketing_Spec_Pakan_Babi_KPG_Grower_v1.</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Merek & Produk</th>
                    <th>Fase</th>
                    <th>Harga Jawa /50kg</th>
                    <th>Harga Nabire /kg</th>
                    <th>Harga Nabire /50kg</th>
                    <th>Markup</th>
                    <th>Protein (CP)</th>
                    <th>Serat / Air</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.marketing_and_competitors?.competitors || []).map((c) => (
                    <tr key={c.id} style={c.brand.includes('KPG') ? { background: 'rgba(21,128,61,0.08)', fontWeight: 600 } : undefined}>
                      <td><strong>{c.brand}</strong> · {c.product_name}</td>
                      <td>{c.phase}</td>
                      <td>{c.price_java_sack ? formatRp(c.price_java_sack) : 'Produksi Lokal'}</td>
                      <td>{formatRp(c.price_nabire_kg)}</td>
                      <td>{formatRp(c.price_nabire_sack)}</td>
                      <td>
                        <span className={`badge ${c.markup_pct === 0 ? 'badge-ok' : c.markup_pct > 50 ? 'badge-danger' : 'badge-warn'}`}>
                          {c.markup_pct === 0 ? 'Lokal KPG' : `+${c.markup_pct}%`}
                        </span>
                      </td>
                      <td>{c.cp_pct}</td>
                      <td>CF {c.cf_pct} · KA ≤{c.moisture_max_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Marketing Segments P1-P4 & Strategic Vendors */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">Segmentasi Pasar & Value Proposition (P1–P4)</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(data?.marketing_and_competitors?.segments || []).map((seg) => (
                  <div key={seg.code} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong>{seg.code} — {seg.target}</strong>
                      <span className="badge badge-info">{seg.budget_month}</span>
                    </div>
                    <div style={{ fontSize: 12.5, opacity: 0.85, marginBottom: 4 }}><strong>Masalah:</strong> {seg.pain}</div>
                    <div style={{ fontSize: 12.5 }}><strong>Solusi MARTEN:</strong> {seg.value_prop}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">Direktori 13 Vendor Mitra Strategis</div>
              </div>
              <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th>Kategori</th>
                      <th>Status</th>
                      <th>Langkah Berikutnya</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.supply_chain?.vendors || []).map((v) => (
                      <tr key={v.id}>
                        <td>
                          <strong>{v.vendor_name}</strong>
                          <div style={{ fontSize: 11.5, opacity: 0.75 }}>{v.contact_info}</div>
                        </td>
                        <td>{v.category}</td>
                        <td><span className="badge badge-info">{v.status}</span></td>
                        <td style={{ fontSize: 12 }}>{v.next_step}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: KANDANG & PoC TERNAK (ADG / FCR / GOMPERTZ) */}
      {tab === 'poc' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Dashboard Uji Coba Pakan Kandang Wonorejo (PoC Marten v7)</div>
                <div className="card-desc">Perbandingan aktual ADG & FCR pakan MARTEN vs Benchmark De Heus & Target NRC (ADG ≥450 g/hr, FCR ≤2,50).</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Kandang & Pakan Uji</th>
                    <th>Fase / Ekor</th>
                    <th>Hari</th>
                    <th>BB Awal → Kini</th>
                    <th>ADG (g/hr)</th>
                    <th>FCR</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.farm_poc?.trials || []).map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.trial_code}</strong></td>
                      <td>
                        <div><strong>{t.kandang_name}</strong></div>
                        <div style={{ fontSize: 12, opacity: 0.8 }}>{t.feed_type}</div>
                      </td>
                      <td>{t.phase} ({t.pig_count} ek)</td>
                      <td>H-{t.observation_days}</td>
                      <td>{formatNum(t.initial_weight_kg, 1)} → <strong>{formatNum(t.current_weight_kg, 1)} kg</strong></td>
                      <td>
                        <span className={`badge ${t.adg_g_per_day >= t.target_adg_g ? 'badge-ok' : 'badge-warn'}`}>
                          {formatNum(t.adg_g_per_day, 1)} g
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${t.fcr <= t.target_fcr ? 'badge-ok' : 'badge-warn'}`}>
                          {formatNum(t.fcr, 2)}
                        </span>
                      </td>
                      <td><span className="badge badge-info">{t.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreatePoc} style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13.5 }}>Catat Uji Coba / Penimbangan PoC Kandang Baru</div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label>Nama Kandang / Batch</label>
                  <input value={pocForm.kandang_name} onChange={(e) => setPocForm({ ...pocForm, kandang_name: e.target.value })} placeholder="Misal: Kandang Baterai B2" required />
                </div>
                <div className="form-group">
                  <label>Jenis Pakan Uji</label>
                  <input value={pocForm.feed_type} onChange={(e) => setPocForm({ ...pocForm, feed_type: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Fase</label>
                  <select value={pocForm.phase} onChange={(e) => setPocForm({ ...pocForm, phase: e.target.value })}>
                    <option>Starter</option>
                    <option>Grower</option>
                    <option>Finisher</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>BB Awal (kg) → BB Kini (kg)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" step="0.1" value={pocForm.initial_weight_kg} onChange={(e) => setPocForm({ ...pocForm, initial_weight_kg: Number(e.target.value) })} />
                    <input type="number" step="0.1" value={pocForm.current_weight_kg} onChange={(e) => setPocForm({ ...pocForm, current_weight_kg: Number(e.target.value) })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Hari Observasi / Intake (g/hr)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" value={pocForm.observation_days} onChange={(e) => setPocForm({ ...pocForm, observation_days: Number(e.target.value) })} />
                    <input type="number" value={pocForm.intake_g_per_day} onChange={(e) => setPocForm({ ...pocForm, intake_g_per_day: Number(e.target.value) })} />
                  </div>
                </div>
                <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                  <label>Catatan & Simpan</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input value={pocForm.notes} onChange={(e) => setPocForm({ ...pocForm, notes: e.target.value })} placeholder="Kondisi babi..." />
                    <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Simpan</button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Interactive LD-PB & Gompertz Calculator */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title"><Calculator size={16} style={{ display: 'inline', marginRight: 6 }} />Kalkulator Bobot Babi (LD–PB) & Jatah Pakan Kurva Gompertz</div>
                <div className="card-desc">Dari PoC_Marten_v7 & Analisis Performa Wonorejo v5 (NRC 2012 & DanBred Flat Cap 3,50 kg/hr).</div>
              </div>
            </div>
            <form onSubmit={handleCalcPigWeight} className="form-grid-3" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label>Lingkar Dada / LD (cm)</label>
                <input type="number" step="0.5" value={pigInput.chest_girth_cm} onChange={(e) => setPigInput({ ...pigInput, chest_girth_cm: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>Panjang Badan / PB (cm)</label>
                <input type="number" step="0.5" value={pigInput.body_length_cm} onChange={(e) => setPigInput({ ...pigInput, body_length_cm: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>Usia (hari) / Timbang Riil (opsional kg)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="number" value={pigInput.age_days} onChange={(e) => setPigInput({ ...pigInput, age_days: Number(e.target.value) })} />
                  <input type="number" step="0.1" placeholder="Opsional" value={pigInput.measured_weight_kg} onChange={(e) => setPigInput({ ...pigInput, measured_weight_kg: e.target.value })} />
                </div>
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn btn-primary btn-sm" style={{ width: 'fit-content' }}>
                  <Calculator size={14} /> Hitung Estimasi Bobot & Jatah Pakan
                </button>
              </div>
            </form>

            {pigResult && (
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Estimasi Bobot LD–PB</div>
                  <div className="kpi-value">{formatNum(pigResult.active_weight_kg, 1)} kg</div>
                  <div className="kpi-meta">Fase: {pigResult.phase}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Rekomendasi Jatah Pakan</div>
                  <div className="kpi-value">{formatNum(pigResult.recommended_feed_kg_day, 2)} kg/hr</div>
                  <div className="kpi-meta">{pigResult.recommended_feed}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Estimasi Menuju Panen 100 kg</div>
                  <div className="kpi-value">{pigResult.days_to_100kg} hari</div>
                  <div className="kpi-meta">Kebutuhan pakan: ~{formatNum(pigResult.estimated_feed_needed_to_100kg, 1)} kg/ekor</div>
                </div>
              </div>
            )}
          </div>
          <TduPelletPanel user={user} onNotify={onNotify} />
        </div>
      )}

      {/* TAB 5: QMS SOP v1.4, NCR/CAPA & PELEPASAN BERTAHAP SDM OAP */}
      {tab === 'qms' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* SDM OAP Pelepasan Bertahap Framework */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title"><Users size={16} style={{ display: 'inline', marginRight: 6 }} />{data?.oap_autonomy?.framework_name}</div>
                <div className="card-desc">
                  Definisi kerja mandiri: <strong>"{data?.oap_autonomy?.working_definition}"</strong> · Sumber: 23_Konsultasi/KPG_Lessons_Learned_SDM_OAP_Mandiri_v2 (8 Des 2026).
                </div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Staf</th>
                    <th>Tahap Pelepasan</th>
                    <th>BMK (B / M / K)</th>
                    <th>Log Hari Itu</th>
                    <th>Putuskan Sesuai Wewenang</th>
                    <th>Lapor Sebelum Diminta</th>
                    <th>Mengajari Rekan</th>
                    <th>Skor Teramati</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.oap_autonomy?.staff || []).map((st) => (
                    <tr key={st.username}>
                      <td>
                        <strong>{st.full_name}</strong>
                        <div style={{ fontSize: 11.5, opacity: 0.75 }}>{st.role_title}</div>
                      </td>
                      <td>
                        <select
                          value={st.autonomy_stage}
                          onChange={(e) => handleUpdateOapStaff(st, { autonomy_stage: e.target.value })}
                          style={{ padding: '4px 8px', borderRadius: 6 }}
                        >
                          <option value="Dampingi">Dampingi</option>
                          <option value="Lepas Sebagian">Lepas Sebagian</option>
                          <option value="Lepas Penuh">Lepas Penuh</option>
                        </select>
                      </td>
                      <td>
                        <span className="badge badge-info">{st.bmk_bahasa}/{st.bmk_matematika}/{st.bmk_komputer} (Avg {st.bmk_avg})</span>
                      </td>
                      {[
                        ['obs_log_same_day', st.obs_log_same_day],
                        ['obs_decision_authority', st.obs_decision_authority],
                        ['obs_proactive_report', st.obs_proactive_report],
                        ['obs_peer_coaching', st.obs_peer_coaching],
                      ].map(([field, val]) => (
                        <td key={field} style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={val}
                            onChange={(e) => handleUpdateOapStaff(st, { [field]: e.target.checked })}
                            aria-label={`${st.full_name} ${field}`}
                          />
                        </td>
                      ))}
                      <td>
                        <span className={`badge ${st.observable_passed >= 3 ? 'badge-ok' : st.observable_passed >= 2 ? 'badge-warn' : 'badge-danger'}`}>
                          {st.observable_passed}/4
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* NCR & CAPA Management */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Manajemen Ketidaksesuaian (NCR) & Tindakan Perbaikan (CAPA) — SOP-MTU-05/07</div>
                <div className="card-desc">Tiket dapat dibuat manual atau diterbitkan otomatis oleh AUTO-04 saat anomali yield/kadar air terdeteksi.</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>No NCR</th>
                    <th>Tanggal & Batch</th>
                    <th>Tingkat</th>
                    <th>Deskripsi & Akar Masalah</th>
                    <th>Disposisi & CAPA</th>
                    <th>PIC / Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.qms?.ncrs || []).map((n) => (
                    <tr key={n.id}>
                      <td><strong>{n.ncr_number}</strong><div style={{ fontSize: 11 }}>{n.source_type}</div></td>
                      <td>{n.report_date}<div style={{ fontSize: 11 }}>{n.batch_code || n.machine_code || '-'}</div></td>
                      <td>
                        <span className={`badge ${n.severity === 'Kritis' || n.severity === 'Tinggi' ? 'badge-danger' : 'badge-warn'}`}>
                          {n.severity}
                        </span>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <div>{n.description}</div>
                        {n.root_cause && <div style={{ opacity: 0.75, marginTop: 3 }}><em>Akar: {n.root_cause}</em></div>}
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <strong>{n.disposition}</strong>
                        <div style={{ opacity: 0.85 }}>{n.capa_action}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12, marginBottom: 4 }}>{n.pic_name}</div>
                        <select
                          value={n.status}
                          onChange={(e) => handleUpdateNcrStatus(n.id, e.target.value)}
                          style={{ padding: '4px 6px', borderRadius: 6, fontSize: 12 }}
                        >
                          <option value="Terbuka">Terbuka</option>
                          <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                          <option value="Selesai">Selesai</option>
                          <option value="Ditutup">Ditutup</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateNcr} style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13.5 }}>Terbitkan Tiket NCR & CAPA Baru</div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label>Sumber & Kode Batch</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={ncrForm.source_type} onChange={(e) => setNcrForm({ ...ncrForm, source_type: e.target.value })}>
                      <option>Produksi</option>
                      <option>Komplain Pelanggan</option>
                      <option>Gudang / Bahan</option>
                      <option>Mesin</option>
                    </select>
                    <input value={ncrForm.batch_code} onChange={(e) => setNcrForm({ ...ncrForm, batch_code: e.target.value })} placeholder="Kode Batch" />
                  </div>
                </div>
                <div className="form-group">
                  <label>Tingkat & Disposisi</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={ncrForm.severity} onChange={(e) => setNcrForm({ ...ncrForm, severity: e.target.value })}>
                      <option>Ringan</option>
                      <option>Sedang</option>
                      <option>Tinggi</option>
                      <option>Kritis</option>
                    </select>
                    <select value={ncrForm.disposition} onChange={(e) => setNcrForm({ ...ncrForm, disposition: e.target.value })}>
                      <option>Rework</option>
                      <option>Karantina</option>
                      <option>Scrap</option>
                      <option>Ganti Pelanggan</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>PIC</label>
                  <input value={ncrForm.pic_name} onChange={(e) => setNcrForm({ ...ncrForm, pic_name: e.target.value })} />
                </div>
              </div>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <div className="form-group">
                  <label>Deskripsi Ketidaksesuaian</label>
                  <input value={ncrForm.description} onChange={(e) => setNcrForm({ ...ncrForm, description: e.target.value })} placeholder="Jelaskan temuan mutu..." required />
                </div>
                <div className="form-group">
                  <label>Tindakan CAPA</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input value={ncrForm.capa_action} onChange={(e) => setNcrForm({ ...ncrForm, capa_action: e.target.value })} placeholder="Langkah korektif & preventif..." />
                    <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Buat NCR</button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* 35 Controlled SOPs & 15 Modules */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Registri SOP Terkendali v1.4 ({sops.length} SOP)</div>
                  <div className="card-desc">Dari 08_SDM_SOP/SOP_MARTEN_Prosedur_Rinci_v1.4_Terkendali.</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 160 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 10, opacity: 0.6 }} />
                  <input
                    value={sopSearch}
                    onChange={(e) => setSopSearch(e.target.value)}
                    placeholder="Cari kode / judul SOP..."
                    style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                </div>
                <select value={sopGroup} onChange={(e) => setSopGroup(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8 }}>
                  <option value="ALL">Semua Rumpun</option>
                  <option value="SOP-PRD">SOP-PRD (Produksi)</option>
                  <option value="SOP-MSN">SOP-MSN (Mesin)</option>
                  <option value="SOP-GDG">SOP-GDG (Gudang)</option>
                  <option value="SOP-MTU">SOP-MTU (Mutu)</option>
                  <option value="SOP-SUP">SOP-SUP (Supplier)</option>
                  <option value="SOP-DOK">SOP-DOK (Dokumen)</option>
                  <option value="SOP-K3">SOP-K3 (K3)</option>
                </select>
              </div>
              <div className="table-wrap" style={{ maxHeight: 400, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Judul & Ringkasan</th>
                      <th>Form/Bukti</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sops.map((s) => (
                      <tr key={s.sop_code}>
                        <td><strong>{s.sop_code}</strong><div style={{ fontSize: 11 }}>{s.pic_role}</div></td>
                        <td>
                          <strong>{s.title}</strong>
                          <div style={{ fontSize: 12, opacity: 0.8 }}>{s.summary}</div>
                        </td>
                        <td><span className="badge badge-neutral">{s.evidence_forms}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title"><Award size={16} style={{ display: 'inline', marginRight: 6 }} />15 Modul Pelatihan & Jalur Sertifikasi (MOD-01–MOD-15)</div>
                  <div className="card-desc">Kurikulum wajib Safety Pass & sertifikasi operator mandiri MARTEN v1.4.</div>
                </div>
              </div>
              <div className="table-wrap" style={{ maxHeight: 440, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Modul Pelatihan</th>
                      <th>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.qms?.training_modules || []).map((m) => (
                      <tr key={m.code}>
                        <td><strong>{m.code}</strong></td>
                        <td>
                          <div>{m.title}</div>
                          <span className="badge badge-info" style={{ marginTop: 2 }}>{m.domain}</span>
                        </td>
                        <td style={{ fontSize: 12 }}>{m.target_role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <QmsLabRegulatoryPanel user={user} onNotify={onNotify} />
        </div>
      )}
    </div>
  );
}
