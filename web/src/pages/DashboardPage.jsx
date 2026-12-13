import React, { useEffect, useRef, useState } from 'react';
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
  Plus,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import { apiRequest, formatNum, formatRp } from '../api/client';
import { DailyProductionChart, StockCoverageBars } from '../components/Charts';
import CardExportMenu from '../components/CardExportMenu';
import { CustomChartBuilderModal, CustomChartCard } from '../components/CustomChartBuilder';
import { PRESET_KUSTOM } from '../utils/customChartEngine';
import { useConfirm } from '../components/ConfirmDialog';

import { canAccessMenu, canDo } from '../utils/rbac';

const CUSTOM_CHARTS_KEY = 'marten_kpg_custom_charts_v1';

function loadSavedCharts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_CHARTS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function DashboardPage({ currentUser, rbac, onNavigate, onOpenWaReport, onNotify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [customDatasets, setCustomDatasets] = useState(null);
  const [loading, setLoading] = useState(true);

  const [customCharts, setCustomCharts] = useState(loadSavedCharts);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingSpec, setEditingSpec] = useState(null);

  // Refs for DOM-to-PNG / PDF capture of Dashboard cards
  const kpi1Ref = useRef(null);
  const kpi2Ref = useRef(null);
  const kpi3Ref = useRef(null);
  const kpi4Ref = useRef(null);
  const trendRef = useRef(null);
  const stockRef = useRef(null);
  const targetRef = useRef(null);
  const formulaRef = useRef(null);

  const dashCfg = data?.rbac_dashboard || rbac?.dashboard || {};
  const canCustomCharts = Boolean(dashCfg.show_custom_charts);
  const canCardExports = Boolean(dashCfg.show_card_exports);

  async function load() {
    setLoading(true);
    try {
      const dashRes = await apiRequest('/dashboard');
      setData(dashRes);
      if (dashRes?.rbac_dashboard?.show_custom_charts ?? rbac?.dashboard?.show_custom_charts) {
        const dsRes = await apiRequest('/analytics/custom-datasets').catch(() => null);
        if (dsRes?.datasets) setCustomDatasets(dsRes.datasets);
      } else {
        setCustomDatasets(null);
      }
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [currentUser?.username, rbac?.role]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CHARTS_KEY, JSON.stringify(customCharts));
    } catch {
      // ignore storage quota
    }
  }, [customCharts]);

  function openNewBuilder(preset = null) {
    setEditingSpec(preset ? { ...preset, id: null } : null);
    setBuilderOpen(true);
  }

  function handleSaveCustomChart(spec) {
    setCustomCharts((prev) => {
      const exists = prev.some((c) => c.id === spec.id);
      if (exists) {
        return prev.map((c) => (c.id === spec.id ? spec : c));
      }
      return [...prev, spec];
    });
    setBuilderOpen(false);
    setEditingSpec(null);
    onNotify?.(`Grafik kustom "${spec.judul}" disimpan ke Dashboard!`);
  }

  function handleDuplicateChart(spec) {
    const copy = {
      ...spec,
      id: `custom_${Date.now()}`,
      judul: `${spec.judul} (Salinan)`,
    };
    setCustomCharts((prev) => [...prev, copy]);
    onNotify?.(`Grafik "${spec.judul}" berhasil diduplikat.`);
  }

  async function handleDeleteChart(spec) {
    const ok = await confirm({
      title: 'Hapus Grafik Kustom?',
      highlight: spec.judul,
      message: 'Kartu grafik kustom ini akan dihapus dari tampilan Dashboard Anda.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Grafik',
    });
    if (!ok) return;
    setCustomCharts((prev) => prev.filter((c) => c.id !== spec.id));
    onNotify?.(`Grafik kustom "${spec.judul}" dihapus.`);
  }

  function addPresetDirectly(preset) {
    const spec = { ...preset, id: `custom_${Date.now()}` };
    setCustomCharts((prev) => [...prev, spec]);
    onNotify?.(`Grafik "${spec.judul}" ditambahkan ke Dashboard!`);
  }

  if (loading || !data) {
    return <div className="card">Memuat ringkasan operasional Pabrik Pakan MARTEN...</div>;
  }

  const {
    kpi,
    inventory_summary,
    inventory_alerts,
    sales_summary,
    power_summary,
    task_summary,
    active_formulas,
    capacity_scenarios,
    weekly_checkpoints,
  } = data;
  const handoverPct = Math.min(100, Math.round((kpi.total_output_sak50 / kpi.target_min_sak50) * 100));
  const showCash = Boolean(dashCfg.show_cash_kpi && !sales_summary?.restricted);
  const showHpp = Boolean(dashCfg.show_hpp_gpm);
  const formulaList = Object.values(active_formulas || {});

  // Structured tabular datasets for each card's PDF & XLSX export
  const kpi1Table = {
    headers: ['Indikator', 'Nilai', 'Satuan'],
    rows: [
      ['Total Hasil Produksi (Ekuivalen @50kg)', kpi.total_output_sak50, 'sak @50kg'],
      ['Total Hasil Produksi (Ekuivalen @25kg)', kpi.total_output_sak25, 'sak @25kg'],
      ['Total Berat Efektif', kpi.total_effective_kg, 'kg'],
      ['Total Bahan Masuk Mixer', kpi.total_input_kg, 'kg'],
      ['Jumlah Batch Aktif', kpi.total_batches, 'batch'],
      ['Jumlah Hari Aktif Produksi', kpi.active_days, 'hari'],
      ['Rata-rata Output Harian', kpi.avg_kg_per_day, 'kg/hari'],
    ],
  };

  const kpi2Table = {
    headers: ['Indikator Kualitas & Yield', 'Nilai', 'Keterangan'],
    rows: [
      ['Yield Valid (Tanpa Baris Anomali/CEK)', `${kpi.valid_yield_pct}%`, 'Target minimum >= 98%'],
      ['Yield Keseluruhan', `${kpi.overall_yield_pct}%`, 'Total efektif / total input'],
      ['Jumlah Batch Flag (<98%)', kpi.flagged_batches, 'Perlu evaluasi penyusutan'],
      ['Jumlah Batch Deviasi Formula', kpi.non_compliant_batches, 'Toleransi +-1,5 poin %'],
      ['Jumlah Batch Ditolak QC (KA >14%)', kpi.rejected_qc_batches, 'Batas aman jamur/aflatoksin'],
    ],
  };

  const kpi3Table = {
    headers: ['Komponen Neraca Pakan Jadi', 'Nilai (sak @25kg)', 'Setara (sak @50kg)'],
    rows: [
      ['Total Produksi Kumulatif', kpi.total_output_sak25, kpi.total_output_sak50],
      ['Konsumsi Inhouse Kandang KPG', kpi.inhouse_sak25, kpi.inhouse_sak50],
      ['Terjual Komersial', kpi.sold_sak25, kpi.sold_sak50],
      ['Sampel Promosi / Uji', kpi.sample_sak25, Number((kpi.sample_sak25 / 2).toFixed(1))],
      ['Stok Pakan Jadi Tersedia (Gudang)', kpi.finished_stock_sak25, kpi.finished_stock_sak50],
    ],
  };

  const kpi4Table = {
    headers: ['Komponen Arus Kas Penjualan', 'Nominal (Rp)'],
    rows: [
      ['Total Kas Masuk (Pendapatan)', sales_summary?.total_revenue_rp || 0],
      ['Total Biaya Keluar (Operasional & Bahan)', sales_summary?.total_expense_rp || 0],
      ['Saldo Kas Bersih', sales_summary?.cash_balance_rp || 0],
      ['Total Order (@25kg)', sales_summary?.total_order_sak25 || 0],
      ['Total Order (@50kg)', sales_summary?.total_order_sak50 || 0],
    ],
  };

  const trendTable = {
    headers: ['Tanggal', 'Sesi', 'Input (kg)', 'Output Efektif (kg)', 'Output (@25kg)', 'Yield (%)'],
    rows: (kpi.daily_series || []).length
      ? kpi.daily_series.map((d) => [
          d.date,
          d.sessions,
          d.input_kg,
          d.effective_kg,
          d.output_sak25,
          d.yield_pct ?? '-',
        ])
      : [['Belum ada data produksi harian', '-', 0, 0, 0, '-']],
  };

  const stockTable = {
    headers: ['Kode', 'Bahan Baku', 'Saldo (kg)', 'Cakupan (hari)', 'Status'],
    rows: (inventory_alerts || []).map((a) => [a.code, a.name, a.current_kg, a.coverage_days, a.status]),
  };

  const targetTable = {
    headers: ['Skenario Model Tambal Sulam v4', 'Kapasitas (kg/hr)', 'Proyeksi s/d 31 Des (sak @50kg)', 'Status'],
    rows: [
      ['Realisasi Kumulatif vs Target Min (170 sak)', kpi.avg_kg_per_day, kpi.total_output_sak50, `${handoverPct}% Target Min`],
      ...(capacity_scenarios || []).map((sc) => [sc.name, sc.kg_per_day, sc.sak50_until_dec31, sc.status]),
    ],
  };

  const formulaTable = showHpp
    ? {
        headers: ['Kode', 'Varian', 'CP (%)', 'ME (kkal/kg)', 'HPP Bahan (Rp/kg)', 'HPP Efektif (Rp/kg)', 'GPM (%)', 'Status'],
        rows: formulaList.map((f) => [
          f.code,
          f.name,
          f.nutrition.cp_pct,
          f.nutrition.me_kcal,
          f.economics?.hpp_bahan_kg,
          f.economics?.hpp_efektif_kg,
          f.economics?.gpm_pct,
          f.nutrition_status,
        ]),
      }
    : {
        headers: ['Kode', 'Varian', 'CP (%)', 'ME (kkal/kg)', 'Status'],
        rows: formulaList.map((f) => [
          f.code,
          f.name,
          f.nutrition.cp_pct,
          f.nutrition.me_kcal,
          f.nutrition_status,
        ]),
      };

  const allowedPresets = PRESET_KUSTOM.filter(
    (p) => !customDatasets || Boolean(customDatasets[p.sumber])
  );

  return (
    <>
      {/* Quick Action Strip */}
      <div className="dash-hero-bar">
        <div className="dash-badges">
          <span className="badge badge-info">
            Akses: {dashCfg.mode_label || currentUser?.title || 'Role Terbatas'}
          </span>
          <span className="badge badge-ok">Formula Aktif: Skenario {data.company.active_scenario} (Tanpa Minyak)</span>
          <span className="badge badge-neutral">PLN {power_summary.pln_power_va.toLocaleString('id-ID')} VA · Wonorejo, Nabire</span>
        </div>
        <div className="dash-actions">
          {canCustomCharts && (
            <button
              id="btn-open-custom-chart"
              className="btn btn-outline btn-sm"
              onClick={() => openNewBuilder()}
            >
              <BarChart3 size={15} /> + Grafik Kustom
            </button>
          )}
          {canAccessMenu(rbac, 'formulasi') && (
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('formulasi')}>
              <Calculator size={15} /> Kalkulator Mixing
            </button>
          )}
          {canAccessMenu(rbac, 'produksi') && canDo(rbac, 'input_production') && (
            <button className="btn btn-primary btn-sm" onClick={() => onNavigate('produksi')}>
              <ClipboardPlus size={15} /> Input Log Produksi
            </button>
          )}
          {canAccessMenu(rbac, 'penjualan') && !canDo(rbac, 'input_production') && (
            <button className="btn btn-primary btn-sm" onClick={() => onNavigate('penjualan')}>
              <TrendingUp size={15} /> Catat Order Penjualan
            </button>
          )}
          {dashCfg.show_wa_report && (
            <button className="btn btn-amber btn-sm dash-wa-btn" onClick={onOpenWaReport}>
              <MessageSquare size={15} /> Laporan Sore WA 17:00
            </button>
          )}
        </div>
      </div>

      {/* Primary KPI Strip (Filtered strictly per Role) */}
      <div className="kpi-grid">
        {dashCfg.show_production_kpi && (
          <div className="kpi-card" ref={kpi1Ref}>
            <div className="kpi-top">
              <span className="kpi-label">Total Hasil Produksi</span>
              <div className="kpi-top-right">
                <Factory size={17} color="#173b2d" />
                {canCardExports && (
                  <CardExportMenu
                    cardRef={kpi1Ref}
                    title="Total Hasil Produksi"
                    subtitle={`${formatNum(kpi.total_output_sak50, 1)} sak @50kg · ${formatNum(kpi.total_effective_kg, 0)} kg efektif (${kpi.total_batches} batch)`}
                    formulaNote="S50 = sum(output_sak25 + 2*output_sak50) / 2; W_eff = sum(weighed_kg atau 25*sak25 + 50*sak50)"
                    table={kpi1Table}
                    filename="kpi_total_hasil_produksi"
                    onNotify={onNotify}
                    compact
                  />
                )}
              </div>
            </div>
            <div className="kpi-value mono">{formatNum(kpi.total_output_sak50, 1)} sak <span className="kpi-unit">@50kg</span></div>
            <div className="kpi-meta mono">
              {formatNum(kpi.total_effective_kg, 0)} kg · {kpi.total_batches} batch ({kpi.active_days} hari aktif)
            </div>
          </div>
        )}

        {dashCfg.show_yield_kpi && (
          <div className="kpi-card" ref={kpi2Ref}>
            <div className="kpi-top">
              <span className="kpi-label">Yield Valid &amp; Kualitas</span>
              <div className="kpi-top-right">
                <CheckCircle2 size={17} color={kpi.valid_yield_pct >= 98 ? '#1f6f4a' : '#b4690e'} />
                {canCardExports && (
                  <CardExportMenu
                    cardRef={kpi2Ref}
                    title="Yield Valid & Kualitas"
                    subtitle={`Yield Valid ${formatNum(kpi.valid_yield_pct, 1)}% · ${kpi.flagged_batches} batch flag · ${kpi.non_compliant_batches} deviasi formula`}
                    formulaNote="Yield Valid (%) = (sum(effective_kg | valid_batch=1) / sum(total_input_kg | valid_batch=1)) * 100; alarm <98%, KA kering maks 14%"
                    table={kpi2Table}
                    filename="kpi_yield_valid_kualitas"
                    onNotify={onNotify}
                    compact
                  />
                )}
              </div>
            </div>
            <div className="kpi-value mono">{formatNum(kpi.valid_yield_pct, 1)}%</div>
            <div className="kpi-meta">
              Alarm &lt;98% · {kpi.flagged_batches} batch flag · {kpi.non_compliant_batches} deviasi formula
            </div>
          </div>
        )}

        {dashCfg.show_finished_stock_kpi && (
          <div className="kpi-card" ref={kpi3Ref}>
            <div className="kpi-top">
              <span className="kpi-label">Stok Pakan Jadi (Gudang)</span>
              <div className="kpi-top-right">
                <Package size={17} color="#c67a19" />
                {canCardExports && (
                  <CardExportMenu
                    cardRef={kpi3Ref}
                    title="Stok Pakan Jadi (Gudang)"
                    subtitle={`${formatNum(kpi.finished_stock_sak25, 1)} sak @25kg (setara ${formatNum(kpi.finished_stock_sak50, 1)} sak @50kg)`}
                    formulaNote="FG25 = S25 - sum(inhouse_sak25) - sum(sold_sak25) - sum(sample_sak25); FG50 = FG25 / 2"
                    table={kpi3Table}
                    filename="kpi_stok_pakan_jadi"
                    onNotify={onNotify}
                    compact
                  />
                )}
              </div>
            </div>
            <div className="kpi-value mono">{formatNum(kpi.finished_stock_sak25, 1)} sak <span className="kpi-unit">@25kg</span></div>
            <div className="kpi-meta mono">
              Setara {formatNum(kpi.finished_stock_sak50, 1)} sak @50kg · Inhouse {formatNum(kpi.inhouse_sak25, 1)} · Terjual {formatNum(kpi.sold_sak25, 1)}
            </div>
          </div>
        )}

        {showCash && (
          <div className="kpi-card" ref={kpi4Ref}>
            <div className="kpi-top">
              <span className="kpi-label">Saldo Kas Penjualan Pakan</span>
              <div className="kpi-top-right">
                <TrendingUp size={17} color="#1f6f4a" />
                {canCardExports && (
                  <CardExportMenu
                    cardRef={kpi4Ref}
                    title="Saldo Kas Penjualan Pakan"
                    subtitle={`Saldo ${formatRp(sales_summary.cash_balance_rp)} · Masuk ${formatRp(sales_summary.total_revenue_rp)} · Biaya ${formatRp(sales_summary.total_expense_rp)}`}
                    formulaNote="Cash_balance = sum(debit) - sum(credit) dari tabel sales_transactions"
                    table={kpi4Table}
                    filename="kpi_saldo_kas_penjualan"
                    onNotify={onNotify}
                    compact
                  />
                )}
              </div>
            </div>
            <div className="kpi-value kpi-value-money mono">{formatRp(sales_summary.cash_balance_rp)}</div>
            <div className="kpi-meta mono">
              Masuk {formatRp(sales_summary.total_revenue_rp)} · Biaya {formatRp(sales_summary.total_expense_rp)}
            </div>
          </div>
        )}

        {/* Commercial-focused KPI card for Penjualan role (no internal expenses/cash balance exposed) */}
        {rbac?.role === 'penjualan' && (
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Volume Order Terjual</span>
              <TrendingUp size={17} color="#1f6f4a" />
            </div>
            <div className="kpi-value mono">
              {formatNum(sales_summary?.total_order_sak25 || 0, 0)} <span className="kpi-unit">sak @25kg</span>
            </div>
            <div className="kpi-meta mono">
              + {formatNum(sales_summary?.total_order_sak50 || 0, 0)} sak @50kg · Fokus Penjualan &amp; Agen KPG
            </div>
          </div>
        )}
      </div>

      {/* Main Analytics Row */}
      {(dashCfg.show_trend_chart || dashCfg.show_stock_chart) && (
        <div className={dashCfg.show_trend_chart && dashCfg.show_stock_chart ? 'grid-asymmetric' : 'grid-1'}>
          {dashCfg.show_trend_chart && (
            <div className="card" ref={trendRef}>
              <div className="card-header">
                <div>
                  <h3 className="card-title">Tren Output Produksi Harian (kg Efektif)</h3>
                  <p className="card-desc">18 hari produksi terakhir vs target lembur 9 jam (215 kg/hari)</p>
                </div>
                <div className="card-header-actions">
                  <span className="badge badge-info mono">Rata-rata: {formatNum(kpi.avg_kg_per_day, 1)} kg/hr</span>
                  {canCardExports && (
                    <CardExportMenu
                      cardRef={trendRef}
                      title="Tren Output Produksi Harian (kg Efektif)"
                      subtitle={`Rata-rata ${formatNum(kpi.avg_kg_per_day, 1)} kg/hari · Target lembur 9 jam: 215 kg/hari`}
                      formulaNote="Q_d = sum(effective_kg pada tanggal d); Q_bar = W_eff / max(1, D_aktif)"
                      table={trendTable}
                      filename="tren_output_produksi_harian"
                      onNotify={onNotify}
                      compact
                    />
                  )}
                </div>
              </div>
              <DailyProductionChart series={kpi.daily_series} />
            </div>
          )}

          {dashCfg.show_stock_chart && (
            <div className="card" ref={stockRef}>
              <div className="card-header">
                <div>
                  <h3 className="card-title">Cakupan Stok Bahan Baku</h3>
                  <p className="card-desc">
                    Bahan pembatas saat ini: <strong>{inventory_summary.limiting_material}</strong> (maks{' '}
                    <span className="mono">{inventory_summary.max_feed_sak50} sak @50kg</span>)
                  </p>
                </div>
                <div className="card-header-actions">
                  {canAccessMenu(rbac, 'stok') && (
                    <button className="btn btn-outline btn-sm no-export" onClick={() => onNavigate('stok')}>
                      Kelola Stok
                    </button>
                  )}
                  {canCardExports && (
                    <CardExportMenu
                      cardRef={stockRef}
                      title="Cakupan Stok Bahan Baku"
                      subtitle={`Bahan pembatas: ${inventory_summary.limiting_material} (maks ${inventory_summary.max_feed_sak50} sak @50kg)`}
                      formulaNote="I_k = I0 + Terima - Pakai; DOC_k = I_k / d_bar; ROP_k = d_bar * (25 + 7 hr); Limiting = argmin_k floor((I_k / %komposisi_k) * 100 / 50)"
                      table={stockTable}
                      filename="cakupan_stok_bahan_baku"
                      onNotify={onNotify}
                      compact
                    />
                  )}
                </div>
              </div>
              <StockCoverageBars alerts={inventory_alerts} />
            </div>
          )}
        </div>
      )}

      {/* Target Progress & Active Formulas */}
      {(dashCfg.show_target_scenarios || dashCfg.show_formula_summary) && (
        <div className={dashCfg.show_target_scenarios && dashCfg.show_formula_summary ? 'grid-2' : 'grid-1'}>
          {dashCfg.show_target_scenarios && (
            <div className="card" ref={targetRef}>
              <div className="card-header">
                <div>
                  <h3 className="card-title">Target Produksi &amp; Jalur Serah Terima (4W1H)</h3>
                  <p className="card-desc">Perbandingan realisasi kumulatif vs Target Minimum 170 sak &amp; Stretch 400 sak @50 kg</p>
                </div>
                <div className="card-header-actions">
                  <span className="badge badge-warn mono">{handoverPct}% Target Min</span>
                  {canCardExports && (
                    <CardExportMenu
                      cardRef={targetRef}
                      title="Target Produksi & Jalur Serah Terima (4W1H)"
                      subtitle={`Realisasi ${formatNum(kpi.total_output_sak50, 1)} / ${kpi.target_min_sak50} sak @50kg (${handoverPct}%)`}
                      formulaNote="P_min = min(100, round(S50 / 170 * 100)); P_bln = round(S25_bln / 600 * 100, 1); 5 skenario Model Tambal Sulam v4"
                      table={targetTable}
                      filename="target_produksi_serah_terima_4w1h"
                      onNotify={onNotify}
                      compact
                    />
                  )}
                </div>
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
                      {(capacity_scenarios || []).map((sc) => (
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
          )}

          {dashCfg.show_formula_summary && formulaList.length > 0 && (
            <div className="card" ref={formulaRef}>
              <div className="card-header">
                <div>
                  <h3 className="card-title">
                    Ringkasan Formula Aktif (Skenario {data.company.active_scenario})
                    {showHpp ? ' & HPP' : ' (Nutrisi)'}
                  </h3>
                  <p className="card-desc">
                    Sinkron Worksheet v9.1 · Target ME 3.100 kkal/kg
                    {showHpp ? ' · Harga Jual Rp 10.000/kg' : ' · Data finansial HPP/GPM dibatasi sesuai role'}
                  </p>
                </div>
                <div className="card-header-actions">
                  {canAccessMenu(rbac, 'formulasi') && (
                    <button className="btn btn-outline btn-sm no-export" onClick={() => onNavigate('formulasi')}>
                      Buka Solver
                    </button>
                  )}
                  {canCardExports && (
                    <CardExportMenu
                      cardRef={formulaRef}
                      title={`Ringkasan Formula Aktif (Skenario ${data.company.active_scenario})`}
                      subtitle={`Target ME 3.100 kkal/kg · Padam PLN ${power_summary.total_outage_hours} jam · Tugas 4W1H ${task_summary.done}/${task_summary.total}`}
                      formulaNote="Solver Linear ME: x_J = (100*3100 - x_ikan*ME_ikan - R*ME_D)/(ME_J - ME_D)"
                      table={formulaTable}
                      filename="ringkasan_formula_aktif"
                      onNotify={onNotify}
                      compact
                    />
                  )}
                </div>
              </div>

              <div className="table-wrap" style={{ marginBottom: 14 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Varian</th>
                      <th className="text-right">CP %</th>
                      <th className="text-right">ME</th>
                      {showHpp && <th className="text-right">HPP Efektif</th>}
                      {showHpp && <th className="text-right">GPM</th>}
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formulaList.map((f) => (
                      <tr key={f.code}>
                        <td>
                          <strong>{f.name}</strong> <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{f.code}</span>
                        </td>
                        <td className="text-right mono">{f.nutrition.cp_pct}%</td>
                        <td className="text-right mono">{f.nutrition.me_kcal}</td>
                        {showHpp && <td className="text-right mono">{formatRp(f.economics?.hpp_efektif_kg)}</td>}
                        {showHpp && (
                          <td className="text-right mono" style={{ fontWeight: 700, color: 'var(--status-ok)' }}>
                            {f.economics?.gpm_pct}%
                          </td>
                        )}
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
                    <Zap size={14} color="#c67a19" /> Listrik &amp; Genset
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
                    {weekly_checkpoints?.[1]?.realistic_sak50
                      ? `Checkpoint Minggu 2: ${weekly_checkpoints[1].realistic_sak50} sak realistis`
                      : 'Pantau jadwal tugas 4W1H sesuai peran Anda'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Commercial quick-access card for Penjualan role */}
      {rbac?.role === 'penjualan' && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Ringkasan Kerja Penjualan &amp; Pemasaran</h3>
              <p className="card-desc">Akses langsung ke pencatatan order pakan, sampel marketing, CRM pelanggan/agen, dan stok pakan jadi FEFO.</p>
            </div>
            <div className="card-header-actions">
              <button className="btn btn-primary btn-sm" onClick={() => onNavigate('penjualan')}>
                Buka Penjualan &amp; Pelanggan
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => onNavigate('stok')}>
                Cek Lot Pakan Jadi (FEFO)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Chart Builder Section (Only for roles with show_custom_charts) */}
      {canCustomCharts && (
        <section className="custom-charts-section">
          <div className="custom-charts-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BarChart3 size={18} color="var(--accent)" />
                Analitik Grafik Kustom (Multi-Matriks Sumbu-X &amp; Sumbu-Y)
              </h3>
              <p className="card-desc">
                Bangun grafik analitik sesuai kebutuhan Anda dari matriks data yang tersedia untuk role Anda, pilih variabel Sumbu-X, multi-kolom Sumbu-Y, dan ekspor ke PNG, PDF, atau Excel (.xlsx).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openNewBuilder()}
            >
              <Plus size={15} /> Buat Grafik Kustom
            </button>
          </div>

          {customCharts.length === 0 ? (
            <div className="card custom-charts-empty-card">
              <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>
                Belum Ada Grafik Kustom Tersimpan
              </div>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 12 }}>
                Klik <strong>+ Buat Grafik Kustom</strong> untuk memilih sendiri matriks, Sumbu-X, dan Sumbu-Y — atau tambahkan cepat dari preset analitik MARTEN berikut:
              </p>
              <div className="builder-preset-pills" style={{ justifyContent: 'center' }}>
                {allowedPresets.slice(0, 4).map((p) => (
                  <button
                    key={p.judul}
                    type="button"
                    className="preset-pill"
                    onClick={() => addPresetDirectly(p)}
                  >
                    <Sparkles size={12} /> {p.judul}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="custom-charts-grid">
              {customCharts
                .filter((spec) => !customDatasets || Boolean(customDatasets[spec.sumber]))
                .map((spec) => (
                  <CustomChartCard
                    key={spec.id}
                    spec={spec}
                    datasets={customDatasets}
                    onEdit={(s) => {
                      setEditingSpec(s);
                      setBuilderOpen(true);
                    }}
                    onDuplicate={handleDuplicateChart}
                    onDelete={handleDeleteChart}
                    onNotify={onNotify}
                  />
                ))}
            </div>
          )}
        </section>
      )}

      {canCustomCharts && builderOpen && (
        <CustomChartBuilderModal
          initialSpec={editingSpec}
          datasets={customDatasets}
          onSave={handleSaveCustomChart}
          onClose={() => {
            setBuilderOpen(false);
            setEditingSpec(null);
          }}
        />
      )}
    </>
  );
}

