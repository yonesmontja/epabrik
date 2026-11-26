import React, { useEffect, useState } from 'react';
import {
  Factory,
  Package,
  TrendingUp,
  AlertTriangle,
  Zap,
  CheckCircle2,
  MessageSquare,
  Calculator,
  ClipboardPlus,
} from 'lucide-react';
import { apiRequest, formatNum, formatRp } from '../api/client';
import { DailyProductionChart, StockCoverageBars } from '../components/Charts';

export default function DashboardPage({ onNavigate, onOpenWaReport, onNotify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest('/dashboard');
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

  if (loading || !data) {
    return <div className="card">Memuat ringkasan operasional Pabrik Pakan MARTEN...</div>;
  }

  const { kpi, inventory_summary, inventory_alerts, sales_summary, power_summary, task_summary, active_formulas, capacity_scenarios, weekly_checkpoints } = data;
  const handoverPct = Math.min(100, Math.round((kpi.total_output_sak50 / kpi.target_min_sak50) * 100));

  return (
    <>
      {/* Quick Action Strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="badge badge-ok">Formula Aktif: Skenario {data.company.active_scenario} (Tanpa Minyak)</span>{' '}
          <span className="badge badge-info">PLN {power_summary.pln_power_va.toLocaleString('id-ID')} VA</span>{' '}
          <span className="badge badge-neutral">Wonorejo, Nabire</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('formulasi')}>
            <Calculator size={15} /> Kalkulator Mixing
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onNavigate('produksi')}>
            <ClipboardPlus size={15} /> Input Log Produksi
          </button>
          <button className="btn btn-amber btn-sm" onClick={onOpenWaReport}>
            <MessageSquare size={15} /> Laporan Sore WA 17:00
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Hasil Produksi</span>
            <Factory size={17} color="#173b2d" />
          </div>
          <div className="kpi-value mono">{formatNum(kpi.total_output_sak50, 1)} sak <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>@50kg</span></div>
          <div className="kpi-meta mono">
            {formatNum(kpi.total_effective_kg, 0)} kg · {kpi.total_batches} batch ({kpi.active_days} hari aktif)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Yield Valid & Kualitas</span>
            <CheckCircle2 size={17} color={kpi.valid_yield_pct >= 98 ? '#1f6f4a' : '#b4690e'} />
          </div>
          <div className="kpi-value mono">{formatNum(kpi.valid_yield_pct, 1)}%</div>
          <div className="kpi-meta">
            Alarm &lt;98% · {kpi.flagged_batches} batch flag · {kpi.non_compliant_batches} deviasi formula
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Stok Pakan Jadi (Gudang)</span>
            <Package size={17} color="#c67a19" />
          </div>
          <div className="kpi-value mono">{formatNum(kpi.finished_stock_sak25, 1)} sak <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>@25kg</span></div>
          <div className="kpi-meta mono">
            Setara {formatNum(kpi.finished_stock_sak50, 1)} sak @50kg · Inhouse {formatNum(kpi.inhouse_sak25, 1)} · Terjual {formatNum(kpi.sold_sak25, 1)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Saldo Kas Penjualan Pakan</span>
            <TrendingUp size={17} color="#1f6f4a" />
          </div>
          <div className="kpi-value mono" style={{ fontSize: 21 }}>{formatRp(sales_summary.cash_balance_rp)}</div>
          <div className="kpi-meta mono">
            Masuk {formatRp(sales_summary.total_revenue_rp)} · Biaya {formatRp(sales_summary.total_expense_rp)}
          </div>
        </div>
      </div>

      {/* Main Analytics Row */}
      <div className="grid-asymmetric">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Tren Output Produksi Harian (kg Efektif)</h3>
              <p className="card-desc">18 hari produksi terakhir vs target lembur 9 jam (215 kg/hari)</p>
            </div>
            <span className="badge badge-info mono">Rata-rata: {formatNum(kpi.avg_kg_per_day, 1)} kg/hr</span>
          </div>
          <DailyProductionChart series={kpi.daily_series} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Cakupan Stok Bahan Baku</h3>
              <p className="card-desc">
                Bahan pembatas saat ini: <strong>{inventory_summary.limiting_material}</strong> (maks{' '}
                <span className="mono">{inventory_summary.max_feed_sak50} sak @50kg</span>)
              </p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('stok')}>
              Kelola Stok
            </button>
          </div>
          <StockCoverageBars alerts={inventory_alerts} />
        </div>
      </div>

      {/* Target Progress & Active Formulas */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Target Produksi & Jalur Serah Terima (4W1H)</h3>
              <p className="card-desc">Perbandingan realisasi kumulatif vs Target Minimum 170 sak & Stretch 400 sak @50 kg</p>
            </div>
            <span className="badge badge-warn mono">{handoverPct}% Target Min</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Realisasi Kumulatif vs Minimum (170 sak @50kg)</span>
                <strong className="mono">{formatNum(kpi.total_output_sak50, 1)} / {kpi.target_min_sak50} sak</strong>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${handoverPct}%` }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Capaian Bulan Berjalan ({kpi.current_month.month}) vs 600 sak @25kg</span>
                <strong className="mono">{formatNum(kpi.current_month.output_sak25, 1)} / {kpi.target_monthly_sak25} sak ({kpi.monthly_achievement_pct}%)</strong>
              </div>
              <div className="progress-track">
                <div className="progress-fill amber" style={{ width: `${Math.min(100, kpi.monthly_achievement_pct)}%` }} />
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Skenario Model Tambal Sulam v4</th>
                    <th className="text-right">Kapasitas</th>
                    <th className="text-right">s/d 31 Des</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {capacity_scenarios.map((sc) => (
                    <tr key={sc.name}>
                      <td style={{ fontWeight: 600 }}>{sc.name}</td>
                      <td className="text-right mono">{sc.kg_per_day} kg/hr</td>
                      <td className="text-right mono">{sc.sak50_until_dec31} sak</td>
                      <td>
                        <span className={`badge ${sc.sak50_until_dec31 >= 170 ? 'badge-ok' : sc.sak50_until_dec31 >= 140 ? 'badge-warn' : 'badge-neutral'}`}>
                          {sc.status}
                        </span>
                      </td>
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
              <h3 className="card-title">Ringkasan Formula Aktif (Skenario {data.company.active_scenario}) & HPP</h3>
              <p className="card-desc">Sinkron Worksheet v9.1 · Target ME 3.100 kkal/kg · Harga Jual Rp 10.000/kg</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('formulasi')}>
              Buka Solver
            </button>
          </div>

          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>Varian</th>
                  <th className="text-right">CP %</th>
                  <th className="text-right">ME</th>
                  <th className="text-right">HPP Efektif</th>
                  <th className="text-right">GPM</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(active_formulas).map((f) => (
                  <tr key={f.code}>
                    <td>
                      <strong>{f.name}</strong> <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{f.code}</span>
                    </td>
                    <td className="text-right mono">{f.nutrition.cp_pct}%</td>
                    <td className="text-right mono">{f.nutrition.me_kcal}</td>
                    <td className="text-right mono">{formatRp(f.economics.hpp_efektif_kg)}</td>
                    <td className="text-right mono" style={{ fontWeight: 700, color: 'var(--status-ok)' }}>{f.economics.gpm_pct}%</td>
                    <td>
                      <span className={`badge ${f.nutrition_status === 'Lolos semua target' ? 'badge-ok' : 'badge-warn'}`}>
                        {f.nutrition_status === 'Lolos semua target' ? 'Lolos' : 'Cek Lys'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Operational Readiness Strip */}
          <div className="grid-2" style={{ gap: 10 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                <Zap size={14} color="#c67a19" /> Listrik & Genset
              </div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>
                {power_summary.total_outage_hours} jam padam
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                {power_summary.genset_recommendation}
              </div>
            </div>

            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                <AlertTriangle size={14} color="#173b2d" /> Tugas 4W1H Serah Terima
              </div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>
                {task_summary.done}/{task_summary.total} Selesai · {task_summary.in_progress} Proses
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                Checkpoint Minggu 2: {weekly_checkpoints[1]?.realistic_sak50} sak realistis
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
