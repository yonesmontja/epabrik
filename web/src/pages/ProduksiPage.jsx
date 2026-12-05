import React, { useEffect, useState } from 'react';
import { Plus, Download, CheckCircle2, AlertTriangle, Trash2, Printer } from 'lucide-react';
import { apiRequest, formatNum } from '../api/client';
import PrintDocumentsModal from '../components/PrintDocumentsModal';

const EMPTY_FORM = {
  prod_date: new Date().toISOString().slice(0, 10),
  session: 'Pagi',
  variant: 'Grower',
  jagung_kg: 40,
  dedak_kg: 10.38,
  tepung_ikan_kg: 19.05,
  mineral10_kg: 0.71,
  pigmix_kg: 0.35,
  lignobond_kg: 0.14,
  output_sak25: 2.8,
  output_sak50: 0,
  weighed_kg: 70.0,
  inhouse_sak25: 0,
  sold_sak25: 0,
  sample_sak25: 0,
  moisture_dough_pct: 28.0,
  moisture_dry_pct: 10.8,
  water_temp_c: 90,
  water_liters: 11.2,
  conditioning_min: 18,
  operator_name: 'Gabriel',
  notes: '',
};

export default function ProduksiPage({ prefillBatch, onClearPrefill, currentUser, onNotify }) {
  const [data, setData] = useState({ stats: null, logs: [] });
  const [filterVariant, setFilterVariant] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [printBatch, setPrintBatch] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, operator_name: currentUser?.full_name || 'Gabriel' });
  const [saving, setSaving] = useState(false);

  async function load(variant = filterVariant) {
    try {
      const res = await apiRequest(`/production?variant=${encodeURIComponent(variant)}`);
      setData(res);
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  useEffect(() => {
    load();
  }, [filterVariant]);

  useEffect(() => {
    if (prefillBatch) {
      setForm({
        ...EMPTY_FORM,
        ...prefillBatch,
        operator_name: currentUser?.full_name || 'Gabriel',
        notes: 'Diisi otomatis dari Kalkulator Mixing (SOP Air Panas)',
      });
      setShowModal(true);
      onClearPrefill?.();
    }
  }, [prefillBatch]);

  const liveInputKg =
    Number(form.jagung_kg || 0) +
    Number(form.dedak_kg || 0) +
    Number(form.tepung_ikan_kg || 0) +
    Number(form.mineral10_kg || 0) +
    Number(form.pigmix_kg || 0) +
    Number(form.lignobond_kg || 0);

  const liveEffectiveKg =
    form.weighed_kg !== '' && form.weighed_kg !== null
      ? Number(form.weighed_kg)
      : Number(form.output_sak25 || 0) * 25 + Number(form.output_sak50 || 0) * 50;

  const liveYieldPct = liveInputKg > 0 ? ((liveEffectiveKg / liveInputKg) * 100).toFixed(1) : '0.0';

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest('/production', { method: 'POST', body: form });
      onNotify?.(`Batch ${res.log.batch_code} tersimpan! Yield ${res.log.yield_pct}% · QC: ${res.log.qc_status}`);
      setShowModal(false);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, batchCode) {
    if (!window.confirm(`Hapus log produksi batch ${batchCode}?`)) return;
    try {
      await apiRequest(`/production/${id}`, { method: 'DELETE' });
      onNotify?.(`Batch ${batchCode} dihapus.`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  const stats = data.stats;

  return (
    <>
      {stats && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Total Batch Tercatat</span>
            <div className="kpi-value mono">{stats.total_batches}</div>
            <div className="kpi-meta">{stats.active_days} hari aktif produksi</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Total Bahan Masuk Mixer</span>
            <div className="kpi-value mono">{formatNum(stats.total_input_kg, 0)} kg</div>
            <div className="kpi-meta">Hasil efektif {formatNum(stats.total_effective_kg, 0)} kg</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Yield Valid (Tanpa Baris CEK)</span>
            <div className="kpi-value mono">{formatNum(stats.valid_yield_pct, 1)}%</div>
            <div className="kpi-meta">Alarm yield &lt;98% · {stats.flagged_batches} batch flag</div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Rata-rata Output Harian</span>
            <div className="kpi-value mono">{formatNum(stats.avg_kg_per_day, 1)} kg/hr</div>
            <div className="kpi-meta">{formatNum(stats.avg_sak50_per_day, 1)} sak @50kg / hari aktif</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Log Produksi Harian, Batch Karung & QC Kadar Air</h2>
            <p className="card-desc">
              Setiap batch otomatis menghitung yield, kepatuhan terhadap formula aktif (±1,5 poin), tanggal kadaluarsa (+90 hari), dan status QC kadar air (target 10–11%, tolak &gt;14%).
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={filterVariant}
              onChange={(e) => setFilterVariant(e.target.value)}
              style={{ padding: '7px 11px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13 }}
            >
              <option value="ALL">Semua Varian</option>
              <option value="Starter">Starter</option>
              <option value="Grower">Grower</option>
              <option value="Finisher">Finisher</option>
              <option value="Lapangan">Lapangan</option>
              <option value="Legacy v1">Legacy v1</option>
            </select>
            <a className="btn btn-outline btn-sm" href="/api/production/export.csv" download>
              <Download size={14} /> Ekspor CSV
            </a>
            <button id="btn-add-batch" className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
              <Plus size={15} /> Catat Batch Baru
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Batch & Tanggal</th>
                <th>Sesi / Varian</th>
                <th className="text-right">Input (kg)</th>
                <th className="text-right">Hasil (kg / sak)</th>
                <th className="text-right">Yield</th>
                <th className="text-right">Kadar Air</th>
                <th>QC & Formula</th>
                <th>Operator & Catatan</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 12.5 }}>{row.batch_code}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {row.prod_date} · Exp: {row.expiry_date}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{row.session}</span>{' '}
                    <strong>{row.variant}</strong>
                  </td>
                  <td className="text-right mono">
                    {formatNum(row.total_input_kg, 1)}
                    <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                      J:{row.jagung_kg} D:{row.dedak_kg} I:{row.tepung_ikan_kg}
                    </div>
                  </td>
                  <td className="text-right mono">
                    <strong>{formatNum(row.effective_kg, 1)} kg</strong>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{row.output_sak25} sak 25kg</div>
                  </td>
                  <td className="text-right mono">
                    <span className={`badge ${row.yield_pct >= 98 && row.yield_pct <= 100.5 ? 'badge-ok' : 'badge-warn'}`}>
                      {row.yield_pct !== null ? `${row.yield_pct}%` : '-'}
                    </span>
                  </td>
                  <td className="text-right mono">
                    <div>Kering: <strong>{row.moisture_dry_pct ?? '-'}%</strong></div>
                    <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>Adonan: {row.moisture_dough_pct ?? '-'}%</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                      <span
                        className={`badge ${
                          String(row.qc_status).includes('DITOLAK')
                            ? 'badge-danger'
                            : String(row.qc_status).includes('JEMUR')
                            ? 'badge-warn'
                            : 'badge-ok'
                        }`}
                      >
                        {row.qc_status}
                      </span>
                      {row.formula_compliant ? (
                        <span style={{ fontSize: 11, color: 'var(--status-ok)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <CheckCircle2 size={12} /> Patuh (±{row.formula_max_diff})
                        </span>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--status-warn)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <AlertTriangle size={12} /> Deviasi {row.formula_max_diff} poin
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ maxWidth: 230 }}>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{row.operator_name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{row.notes || '—'}</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setPrintBatch(row)}
                        title="Cetak Label Karung (Batch + Exp +90 hari)"
                      >
                        <Printer size={13} /> Label
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(row.id, row.batch_code)} title="Hapus log">
                        <Trash2 size={14} color="#b43627" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {printBatch && (
        <PrintDocumentsModal mode="label" record={printBatch} onClose={() => setPrintBatch(null)} />
      )}

      {/* Add Batch Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Catat Batch Produksi & QC Kadar Air</h3>
                <p className="card-desc">Total input: <strong className="mono">{liveInputKg.toFixed(2)} kg</strong> · Estimasi Yield: <strong className="mono">{liveYieldPct}%</strong></p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="form-grid-3">
                <div className="field">
                  <label>Tanggal Produksi</label>
                  <input type="date" value={form.prod_date} onChange={(e) => setForm({ ...form, prod_date: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Sesi</label>
                  <select value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value })}>
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>
                <div className="field">
                  <label>Varian</label>
                  <select value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })}>
                    <option value="Grower">Grower (F-102)</option>
                    <option value="Starter">Starter (F-101)</option>
                    <option value="Finisher">Finisher (F-103)</option>
                    <option value="Lapangan">Lapangan</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field"><label>Jagung (kg)</label><input type="number" step="0.01" value={form.jagung_kg} onChange={(e) => setForm({ ...form, jagung_kg: e.target.value })} /></div>
                <div className="field"><label>Dedak Custom (kg)</label><input type="number" step="0.01" value={form.dedak_kg} onChange={(e) => setForm({ ...form, dedak_kg: e.target.value })} /></div>
                <div className="field"><label>Tepung Ikan (kg)</label><input type="number" step="0.01" value={form.tepung_ikan_kg} onChange={(e) => setForm({ ...form, tepung_ikan_kg: e.target.value })} /></div>
                <div className="field"><label>Mineral-10 (kg)</label><input type="number" step="0.01" value={form.mineral10_kg} onChange={(e) => setForm({ ...form, mineral10_kg: e.target.value })} /></div>
                <div className="field"><label>Pigmix (kg)</label><input type="number" step="0.01" value={form.pigmix_kg} onChange={(e) => setForm({ ...form, pigmix_kg: e.target.value })} /></div>
                <div className="field"><label>Lignobond (kg)</label><input type="number" step="0.01" value={form.lignobond_kg} onChange={(e) => setForm({ ...form, lignobond_kg: e.target.value })} /></div>
              </div>

              <div className="form-grid-3">
                <div className="field"><label>Hasil Sak 25 kg</label><input type="number" step="0.1" value={form.output_sak25} onChange={(e) => setForm({ ...form, output_sak25: e.target.value })} /></div>
                <div className="field"><label>Hasil Ditimbang (kg)</label><input type="number" step="0.1" value={form.weighed_kg} onChange={(e) => setForm({ ...form, weighed_kg: e.target.value })} /></div>
                <div className="field"><label>Inhouse Babi KPG (sak 25kg)</label><input type="number" step="0.5" value={form.inhouse_sak25} onChange={(e) => setForm({ ...form, inhouse_sak25: e.target.value })} /></div>
              </div>

              <div className="form-grid-3">
                <div className="field"><label>Air Panas (L / °C)</label><input type="number" step="0.1" value={form.water_liters} onChange={(e) => setForm({ ...form, water_liters: e.target.value })} /></div>
                <div className="field"><label>Kadar Air Adonan (%)</label><input type="number" step="0.1" value={form.moisture_dough_pct} onChange={(e) => setForm({ ...form, moisture_dough_pct: e.target.value })} /></div>
                <div className="field">
                  <label>Kadar Air Kering (%) — maks 14%</label>
                  <input type="number" step="0.1" value={form.moisture_dry_pct} onChange={(e) => setForm({ ...form, moisture_dry_pct: e.target.value })} />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Operator</label>
                  <input value={form.operator_name} onChange={(e) => setForm({ ...form, operator_name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Catatan Lapangan / Kendala</label>
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Mis. Pelet keras, jemur Green House 2 jam" />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Log Produksi'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
