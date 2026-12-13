import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Download,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Printer,
  Edit3,
  Save,
  X,
  CheckSquare,
  GitBranch,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest, buildAuthUrl, formatNum } from '../api/client';
import { canDo } from '../utils/rbac';
import PrintDocumentsModal from '../components/PrintDocumentsModal';
import RowActionMenu from '../components/RowActionMenu';
import { useConfirm } from '../components/ConfirmDialog';
import TraceabilityModal from '../components/TraceabilityModal';
import PreprocessPanel from '../components/PreprocessPanel';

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
  fines_pct: '',
  pdi_pct: '',
  qc_release_status: 'RELEASED',
  retained_sample_location: '',
  operator_name: 'Gabriel',
  notes: '',
};

const EMPTY_BULK_FORM = {
  qc_status: '',
  session: '',
  variant: '',
  operator_name: '',
  append_note: '',
  mark_verified: true,
};

function escapeCsvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export default function ProduksiPage({ prefillBatch, onClearPrefill, currentUser, rbac, onNotify }) {
  const confirm = useConfirm();
  const [subTab, setSubTab] = useState('logs');
  const [data, setData] = useState({ stats: null, logs: [] });
  const [filterVariant, setFilterVariant] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [printBatch, setPrintBatch] = useState(null);
  const [traceBatchCode, setTraceBatchCode] = useState('');
  const [weightVarianceConfirmed, setWeightVarianceConfirmed] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM, operator_name: currentUser?.full_name || 'Gabriel' });
  const [saving, setSaving] = useState(false);

  // Row selection & bulk action state
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkSaveModal, setShowBulkSaveModal] = useState(false);
  const [bulkForm, setBulkForm] = useState(EMPTY_BULK_FORM);
  const [bulkBusy, setBulkBusy] = useState(false);
  const selectAllRef = useRef(null);

  const canVerifyEdit = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur', 'supervisor'].includes(currentUser?.role);
  const canDelete = ['admin', 'manajer_proyek', 'pj_pabrik', 'direktur'].includes(currentUser?.role);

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

  // Keep selectedIds synced with currently visible rows
  useEffect(() => {
    const visibleSet = new Set(data.logs.map((r) => r.id));
    setSelectedIds((prev) => prev.filter((id) => visibleSet.has(id)));
  }, [data.logs]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const totalVisible = data.logs.length;
  const selectedCount = selectedIds.length;
  const allSelected = totalVisible > 0 && selectedCount === totalVisible;
  const someSelected = selectedCount > 0 && selectedCount < totalVisible;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const selectedRows = useMemo(
    () => data.logs.filter((r) => selectedSet.has(r.id)),
    [data.logs, selectedSet]
  );

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(data.logs.map((r) => r.id));
    }
  }

  function toggleSelectRow(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleExportSelectedCsv() {
    if (!selectedRows.length) return;
    const headers = [
      'Batch Code', 'Tanggal', 'Kadaluarsa', 'Sesi', 'Varian',
      'Jagung (kg)', 'Dedak (kg)', 'Tepung Ikan (kg)', 'Min-10 (kg)', 'Pigmix (kg)', 'Lignobond (kg)',
      'Total Input (kg)', 'Hasil Sak 25kg', 'Hasil Efektif (kg)', 'Yield (%)',
      'Kadar Air Adonan (%)', 'Kadar Air Kering (%)', 'QC Status', 'Kepatuhan Formula', 'Operator', 'Catatan',
    ];
    const lines = [headers.join(',')];
    for (const r of selectedRows) {
      lines.push(
        [
          r.batch_code, r.prod_date, r.expiry_date, r.session, r.variant,
          r.jagung_kg, r.dedak_kg, r.tepung_ikan_kg, r.mineral10_kg, r.pigmix_kg, r.lignobond_kg,
          r.total_input_kg, r.output_sak25, r.effective_kg, r.yield_pct,
          r.moisture_dough_pct, r.moisture_dry_pct, r.qc_status, r.formula_compliant ? 'OK' : 'Menyimpang',
          r.operator_name, r.notes,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `log_produksi_terpilih_${selectedRows.length}batch_${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify?.(`${selectedRows.length} batch terpilih berhasil disimpan sebagai file CSV.`);
  }

  function openBulkSaveModal() {
    setBulkForm(EMPTY_BULK_FORM);
    setShowBulkSaveModal(true);
  }

  async function handleBulkSaveSubmit(e) {
    e.preventDefault();
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      const res = await apiRequest('/production/bulk-update', {
        method: 'POST',
        body: {
          ids: selectedIds,
          qc_status: bulkForm.qc_status,
          session: bulkForm.session,
          variant: bulkForm.variant,
          operator_name: bulkForm.operator_name,
          append_note: bulkForm.append_note,
          mark_verified: bulkForm.mark_verified,
        },
      });
      onNotify?.(`${res.updated_count} batch produksi berhasil disimpan & diperbarui!`);
      setShowBulkSaveModal(false);
      setSelectedIds([]);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (!selectedIds.length) return;
    const previewCodes = selectedRows.slice(0, 3).map((r) => r.batch_code);
    const extraCount = selectedRows.length - previewCodes.length;
    const highlightText =
      extraCount > 0
        ? `${previewCodes.join(', ')} (+${extraCount} batch lainnya)`
        : previewCodes.join(', ');

    const ok = await confirm({
      title: `Hapus ${selectedIds.length} Batch Produksi?`,
      highlight: highlightText,
      message: `Sebanyak ${selectedIds.length} baris log produksi yang dipilih akan dihapus permanen dari database pabrik dan kalkulasi stok akan disesuaikan kembali.`,
      variant: 'danger',
      confirmLabel: `Ya, Hapus ${selectedIds.length} Batch`,
    });
    if (!ok) return;

    setBulkBusy(true);
    try {
      const res = await apiRequest('/production/bulk-delete', {
        method: 'POST',
        body: { ids: selectedIds },
      });
      onNotify?.(`${res.deleted_count} batch produksi berhasil dihapus.`);
      setSelectedIds([]);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setBulkBusy(false);
    }
  }

  useEffect(() => {
    if (prefillBatch) {
      setEditingRow(null);
      setWeightVarianceConfirmed(false);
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

  useEffect(() => {
    setWeightVarianceConfirmed(false);
  }, [form.output_sak25, form.output_sak50, form.weighed_kg]);

  function openNewModal() {
    setEditingRow(null);
    setWeightVarianceConfirmed(false);
    setForm({ ...EMPTY_FORM, operator_name: currentUser?.full_name || 'Gabriel' });
    setShowModal(true);
  }

  function openEditModal(row) {
    setEditingRow(row);
    setWeightVarianceConfirmed(false);
    setForm({
      prod_date: row.prod_date || EMPTY_FORM.prod_date,
      session: row.session || 'Pagi',
      variant: row.variant || 'Grower',
      jagung_kg: row.jagung_kg ?? 0,
      dedak_kg: row.dedak_kg ?? 0,
      tepung_ikan_kg: row.tepung_ikan_kg ?? 0,
      mineral10_kg: row.mineral10_kg ?? 0,
      pigmix_kg: row.pigmix_kg ?? 0,
      lignobond_kg: row.lignobond_kg ?? 0,
      output_sak25: row.output_sak25 ?? 0,
      output_sak50: row.output_sak50 ?? 0,
      weighed_kg: row.weighed_kg ?? '',
      inhouse_sak25: row.inhouse_sak25 ?? 0,
      sold_sak25: row.sold_sak25 ?? 0,
      sample_sak25: row.sample_sak25 ?? 0,
      moisture_dough_pct: row.moisture_dough_pct ?? 28.0,
      moisture_dry_pct: row.moisture_dry_pct ?? 10.8,
      water_temp_c: row.water_temp_c ?? 90,
      water_liters: row.water_liters ?? 11.2,
      conditioning_min: row.conditioning_min ?? 18,
      fines_pct: row.fines_pct ?? '',
      pdi_pct: row.pdi_pct ?? '',
      qc_release_status: row.qc_release_status || 'RELEASED',
      retained_sample_location: row.retained_sample_location || '',
      operator_name: row.operator_name || currentUser?.full_name || 'Gabriel',
      notes: row.notes || '',
    });
    setShowModal(true);
  }

  const liveInputKg =
    Number(form.jagung_kg || 0) +
    Number(form.dedak_kg || 0) +
    Number(form.tepung_ikan_kg || 0) +
    Number(form.mineral10_kg || 0) +
    Number(form.pigmix_kg || 0) +
    Number(form.lignobond_kg || 0);

  const liveNominalKg = Number(form.output_sak25 || 0) * 25 + Number(form.output_sak50 || 0) * 50;
  const hasWeighedInput = form.weighed_kg !== '' && form.weighed_kg !== null && Number(form.weighed_kg) > 0;
  const liveEffectiveKg = hasWeighedInput ? Number(form.weighed_kg) : liveNominalKg;
  const liveWeightDiffKg =
    hasWeighedInput && liveNominalKg > 0 ? Math.abs(Number(form.weighed_kg) - liveNominalKg) : 0;
  const liveWeightDiffPct =
    hasWeighedInput && liveNominalKg > 0 ? Number(((liveWeightDiffKg / liveNominalKg) * 100).toFixed(2)) : 0;
  const liveWeightWarning = hasWeighedInput && liveNominalKg > 0 && liveWeightDiffPct > 3;

  const liveYieldPct = liveInputKg > 0 ? ((liveEffectiveKg / liveInputKg) * 100).toFixed(1) : '0.0';

  async function handleSubmit(e) {
    e.preventDefault();
    if (liveWeightWarning && !weightVarianceConfirmed) {
      onNotify?.('Centang konfirmasi selisih berat >3% terlebih dahulu sebelum menyimpan.', true);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        fines_pct: form.fines_pct === '' ? null : Number(form.fines_pct),
        pdi_pct: form.pdi_pct === '' ? null : Number(form.pdi_pct),
      };
      if (editingRow) {
        const res = await apiRequest(`/production/${editingRow.id}`, { method: 'PATCH', body: payload });
        onNotify?.(
          `Batch ${res.log.batch_code} diverifikasi & diperbarui! Yield ${res.log.yield_pct}% · QC: ${res.log.qc_status}`
        );
      } else {
        const res = await apiRequest('/production', { method: 'POST', body: payload });
        onNotify?.(`Batch ${res.log.batch_code} tersimpan! Yield ${res.log.yield_pct}% · QC: ${res.log.qc_status}`);
      }
      setShowModal(false);
      setEditingRow(null);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickRelease(row, nextStatus) {
    try {
      const res = await apiRequest(`/production/${row.id}/release`, {
        method: 'PATCH',
        body: { qc_release_status: nextStatus },
      });
      onNotify?.(`Status rilis QC batch ${row.batch_code} diubah menjadi ${res.log?.qc_release_status || nextStatus}.`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleCreateRework(row) {
    const ok = await confirm({
      title: 'Buat Batch Rework?',
      highlight: row.batch_code,
      message: `Batch baru dengan status REWORK akan dibuat dan ditautkan sebagai keturunan (parent_batch_id) dari ${row.batch_code} untuk menjaga jejak traceability.`,
      variant: 'warning',
      confirmLabel: 'Ya, Buat Batch Rework',
    });
    if (!ok) return;
    try {
      const res = await apiRequest(`/production/${row.id}/rework`, {
        method: 'POST',
        body: {
          operator_name: currentUser?.full_name || 'Gabriel',
          notes: `Rework dari batch ${row.batch_code}`,
        },
      });
      onNotify?.(`Batch rework ${res.log?.batch_code || ''} berhasil dibuat dari ${row.batch_code}.`);
      load();
    } catch (err) {
      onNotify?.(err.message, true);
    }
  }

  async function handleDelete(id, batchCode) {
    const ok = await confirm({
      title: 'Hapus Log Produksi?',
      highlight: batchCode,
      message: 'Catatan batch produksi ini akan dihapus permanen dari database pabrik dan kalkulasi stok akan disesuaikan kembali.',
      variant: 'danger',
      confirmLabel: 'Ya, Hapus Batch',
    });
    if (!ok) return;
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

      <div className="tabs" style={{ marginBottom: 4 }}>
        <button
          type="button"
          className={`tab-btn ${subTab === 'logs' ? 'active' : ''}`}
          onClick={() => setSubTab('logs')}
        >
          Log Produksi &amp; QC Batch
        </button>
        <button
          type="button"
          className={`tab-btn ${subTab === 'preprocess' ? 'active' : ''}`}
          onClick={() => setSubTab('preprocess')}
        >
          Pra-Olah Bahan (Pengeringan &amp; EM4)
        </button>
      </div>

      {subTab === 'preprocess' ? (
        <PreprocessPanel onNotify={onNotify} />
      ) : (
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Log Produksi Harian, Batch Karung & QC Kadar Air</h2>
            <p className="card-desc">
              Setiap batch otomatis menghitung yield, kepatuhan formula (±1,5 poin), kadaluarsa (+90 hari), & QC kadar air. Centang baris atau <strong>Pilih Semua</strong> untuk <strong>Simpan</strong> maupun <strong>Hapus Batch</strong> secara massal, atau klik <strong>⋮</strong> untuk aksi per baris.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={filterVariant}
              onChange={(e) => setFilterVariant(e.target.value)}
              style={{ padding: '7px 11px', borderRadius: 8, border: '1px solid var(--border-strong)', fontSize: 13, background: 'var(--bg-input)', color: 'var(--ink-primary)' }}
            >
              <option value="ALL">Semua Varian</option>
              <option value="Starter">Starter</option>
              <option value="Grower">Grower</option>
              <option value="Finisher">Finisher</option>
              <option value="Lapangan">Lapangan</option>
              <option value="Legacy v1">Legacy v1</option>
            </select>
            {(!rbac || canDo(rbac, 'export_production_csv')) && (
              <a className="btn btn-outline btn-sm" href={buildAuthUrl('/api/production/export.csv')} download>
                <Download size={14} /> Ekspor CSV
              </a>
            )}
            {(!rbac || canDo(rbac, 'input_production')) && (
              <button id="btn-add-batch" className="btn btn-primary btn-sm" onClick={openNewModal}>
                <Plus size={15} /> Catat Batch Baru
              </button>
            )}
          </div>
        </div>

        {/* Bulk Selection Toolbar */}
        {selectedCount > 0 && (
          <div className="bulk-action-bar" role="region" aria-label="Aksi massal batch produksi">
            <div className="bulk-action-left">
              <span className="bulk-count-pill">
                <CheckSquare size={14} />
                {allSelected
                  ? `Semua ${selectedCount} batch dipilih`
                  : `${selectedCount} dari ${totalVisible} batch dipilih`}
              </span>
              {!allSelected && totalVisible > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedIds(data.logs.map((r) => r.id))}
                >
                  Pilih Semua ({totalVisible})
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedIds([])}
              >
                <X size={14} /> Batal Pilih
              </button>
            </div>

            <div className="bulk-action-right">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleExportSelectedCsv}
                disabled={bulkBusy}
              >
                <Download size={14} /> Simpan CSV ({selectedCount})
              </button>
              {canVerifyEdit && (
                <button
                  id="btn-bulk-save"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openBulkSaveModal}
                  disabled={bulkBusy}
                >
                  <Save size={14} /> Simpan Batch ({selectedCount})
                </button>
              )}
              {canDelete && (
                <button
                  id="btn-bulk-delete"
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleBulkDelete}
                  disabled={bulkBusy}
                >
                  <Trash2 size={14} /> Hapus Batch ({selectedCount})
                </button>
              )}
            </div>
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="table-check-col">
                  <input
                    id="select-all-production"
                    ref={selectAllRef}
                    type="checkbox"
                    className="table-checkbox"
                    checked={allSelected}
                    disabled={totalVisible === 0}
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua batch produksi"
                    title={allSelected ? 'Batalkan pilih semua' : 'Pilih semua baris'}
                  />
                </th>
                <th>Batch & Tanggal</th>
                <th>Sesi / Varian</th>
                <th className="text-right">Input (kg)</th>
                <th className="text-right">Hasil (kg / sak)</th>
                <th className="text-right">Yield</th>
                <th className="text-right">Kadar Air</th>
                <th>QC & Formula</th>
                <th>Operator & Catatan</th>
                <th style={{ width: 48, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '42px 20px' }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink-primary)', marginBottom: 6 }}>
                      Belum Ada Data Log Produksi &amp; QC
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--ink-muted)', maxWidth: 520, margin: '0 auto 14px' }}>
                      Data uji coba sebelumnya telah dibersihkan. Anda siap mencatat data produksi riil dari <strong>Kalkulator Mixing</strong> atau klik tombol di bawah untuk mulai mencatat batch baru.
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={openNewModal}>
                      <Plus size={15} /> Catat Batch Riil Pertama
                    </button>
                  </td>
                </tr>
              ) : (
                data.logs.map((row) => {
                const isSelected = selectedSet.has(row.id);
                return (
                  <tr key={row.id} className={isSelected ? 'row-selected' : undefined}>
                    <td className="table-check-col">
                      <input
                        type="checkbox"
                        className="table-checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectRow(row.id)}
                        aria-label={`Pilih batch ${row.batch_code}`}
                      />
                    </td>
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
                      {Number(row.weight_variance_warning) === 1 || row.weight_variance_warning === true ? (
                        <div style={{ fontSize: 10.5, color: 'var(--status-warn)', fontWeight: 700 }}>
                          ⚠ Selisih {row.weight_variance_pct}%
                        </div>
                      ) : null}
                    </td>
                    <td className="text-right mono">
                      <span className={`badge ${row.yield_pct >= 98 && row.yield_pct <= 100.5 ? 'badge-ok' : 'badge-warn'}`}>
                        {row.yield_pct !== null ? `${row.yield_pct}%` : '-'}
                      </span>
                    </td>
                    <td className="text-right mono">
                      <div>Kering: <strong>{row.moisture_dry_pct ?? '-'}%</strong></div>
                      <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>Adonan: {row.moisture_dough_pct ?? '-'}%</div>
                      {(row.fines_pct !== null && row.fines_pct !== undefined) || (row.pdi_pct !== null && row.pdi_pct !== undefined) ? (
                        <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>
                          {row.fines_pct != null ? `Fines ${row.fines_pct}%` : ''}
                          {row.fines_pct != null && row.pdi_pct != null ? ' · ' : ''}
                          {row.pdi_pct != null ? `PDI ${row.pdi_pct}%` : ''}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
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
                          {row.qc_release_status && row.qc_release_status !== 'RELEASED' && (
                            <span
                              className={`badge ${
                                row.qc_release_status === 'REJECTED'
                                  ? 'badge-danger'
                                  : row.qc_release_status === 'HOLD'
                                  ? 'badge-warn'
                                  : 'badge-info'
                              }`}
                            >
                              {row.qc_release_status}
                            </span>
                          )}
                        </div>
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
                    <td style={{ textAlign: 'right' }}>
                      <RowActionMenu
                        label={`Aksi batch ${row.batch_code}`}
                        items={[
                          {
                            label: 'Edit & Verifikasi',
                            icon: Edit3,
                            hidden: !canVerifyEdit,
                            onClick: () => openEditModal(row),
                          },
                          {
                            label: 'Lacak Lot / Mock Recall',
                            icon: GitBranch,
                            onClick: () => setTraceBatchCode(row.batch_code),
                          },
                          {
                            label: 'Cetak Label Karung',
                            icon: Printer,
                            onClick: () => setPrintBatch(row),
                          },
                          {
                            label: 'Tahan QC (HOLD)',
                            icon: ShieldAlert,
                            divider: true,
                            hidden: !canVerifyEdit || row.qc_release_status === 'HOLD',
                            onClick: () => handleQuickRelease(row, 'HOLD'),
                          },
                          {
                            label: 'Rilis QC (RELEASED)',
                            icon: CheckCircle2,
                            hidden: !canVerifyEdit || !row.qc_release_status || row.qc_release_status === 'RELEASED',
                            onClick: () => handleQuickRelease(row, 'RELEASED'),
                          },
                          {
                            label: 'Buat Batch Rework',
                            icon: RotateCcw,
                            hidden: !canVerifyEdit,
                            onClick: () => handleCreateRework(row),
                          },
                          {
                            label: 'Hapus Batch',
                            icon: Trash2,
                            danger: true,
                            divider: true,
                            hidden: !canDelete,
                            onClick: () => handleDelete(row.id, row.batch_code),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {printBatch && (
        <PrintDocumentsModal mode="label" record={printBatch} onClose={() => setPrintBatch(null)} />
      )}

      {traceBatchCode && (
        <TraceabilityModal
          batchCode={traceBatchCode}
          onClose={() => setTraceBatchCode('')}
          onNotify={onNotify}
        />
      )}

      {/* Bulk Save / Verify Selected Batches Modal */}
      {showBulkSaveModal && (
        <div className="modal-backdrop" onClick={() => setShowBulkSaveModal(false)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} onSubmit={handleBulkSaveSubmit}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">Simpan & Verifikasi {selectedCount} Batch Terpilih</h3>
                <p className="card-desc">
                  Kosongkan kolom yang tidak ingin diubah. Perubahan akan disimpan sekaligus ke seluruh baris terpilih.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowBulkSaveModal(false)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="bulk-preview-chips">
                {selectedRows.slice(0, 6).map((r) => (
                  <span key={r.id} className="badge badge-neutral mono">{r.batch_code}</span>
                ))}
                {selectedRows.length > 6 && (
                  <span className="badge badge-info">+{selectedRows.length - 6} batch lainnya</span>
                )}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Status QC (Opsional)</label>
                  <select
                    value={bulkForm.qc_status}
                    onChange={(e) => setBulkForm({ ...bulkForm, qc_status: e.target.value })}
                  >
                    <option value="">— Biarkan sesuai masing-masing baris —</option>
                    <option value="LOLOS QC">LOLOS QC</option>
                    <option value="JEMUR ULANG">JEMUR ULANG</option>
                    <option value="DITOLAK">DITOLAK</option>
                  </select>
                </div>

                <div className="field">
                  <label>Sesi Produksi (Opsional)</label>
                  <select
                    value={bulkForm.session}
                    onChange={(e) => setBulkForm({ ...bulkForm, session: e.target.value })}
                  >
                    <option value="">— Biarkan sesuai masing-masing baris —</option>
                    <option value="Pagi">Pagi</option>
                    <option value="Siang">Siang</option>
                    <option value="Malam">Malam</option>
                  </select>
                </div>

                <div className="field">
                  <label>Varian Pakan (Opsional)</label>
                  <select
                    value={bulkForm.variant}
                    onChange={(e) => setBulkForm({ ...bulkForm, variant: e.target.value })}
                  >
                    <option value="">— Biarkan sesuai masing-masing baris —</option>
                    <option value="Starter">Starter</option>
                    <option value="Grower">Grower</option>
                    <option value="Finisher">Finisher</option>
                    <option value="Lapangan">Lapangan</option>
                  </select>
                </div>

                <div className="field">
                  <label>Operator (Opsional)</label>
                  <input
                    value={bulkForm.operator_name}
                    onChange={(e) => setBulkForm({ ...bulkForm, operator_name: e.target.value })}
                    placeholder="Kosongkan jika tetap"
                  />
                </div>
              </div>

              <div className="field">
                <label>Tambahkan Catatan Verifikasi (Opsional)</label>
                <input
                  value={bulkForm.append_note}
                  onChange={(e) => setBulkForm({ ...bulkForm, append_note: e.target.value })}
                  placeholder="Mis. Sudah diaudit & cocok dengan stok gudang"
                />
              </div>

              <label className="bulk-check-option">
                <input
                  type="checkbox"
                  className="table-checkbox"
                  checked={bulkForm.mark_verified}
                  onChange={(e) => setBulkForm({ ...bulkForm, mark_verified: e.target.checked })}
                />
                <span>
                  Catat stempel verifikasi otomatis (<strong>{currentUser?.full_name || 'Admin'}</strong>) jika catatan kosong
                </span>
              </label>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleExportSelectedCsv}
              >
                <Download size={14} /> Unduh CSV Terpilih
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowBulkSaveModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={bulkBusy}>
                  <Save size={14} /> {bulkBusy ? 'Menyimpan...' : `Simpan ${selectedCount} Batch`}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit & Verify Batch Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  {editingRow ? `Edit & Verifikasi Batch ${editingRow.batch_code}` : 'Catat Batch Produksi & QC Kadar Air'}
                </h3>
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

              {liveWeightWarning && (
                <div className="alert-banner warn" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <AlertTriangle size={16} />
                    <span>
                      Peringatan Weighed Guard (&gt;3%): Berat timbangan ({Number(form.weighed_kg).toFixed(1)} kg) berbeda{' '}
                      <strong>{liveWeightDiffKg.toFixed(1)} kg ({liveWeightDiffPct}%)</strong> dari nominal sak ({liveNominalKg.toFixed(1)} kg).
                    </span>
                  </div>
                  <label className="bulk-check-option" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      className="table-checkbox"
                      checked={weightVarianceConfirmed}
                      onChange={(e) => setWeightVarianceConfirmed(e.target.checked)}
                    />
                    <span>Saya telah memverifikasi jumlah sak &amp; timbangan fisik — selisih &gt;3% ini bukan salah ketik.</span>
                  </label>
                </div>
              )}

              <div className="form-grid-3">
                <div className="field"><label>Air Panas (L / °C)</label><input type="number" step="0.1" value={form.water_liters} onChange={(e) => setForm({ ...form, water_liters: e.target.value })} /></div>
                <div className="field"><label>Kadar Air Adonan (%)</label><input type="number" step="0.1" value={form.moisture_dough_pct} onChange={(e) => setForm({ ...form, moisture_dough_pct: e.target.value })} /></div>
                <div className="field">
                  <label>Kadar Air Kering (%) — maks 14%</label>
                  <input type="number" step="0.1" value={form.moisture_dry_pct} onChange={(e) => setForm({ ...form, moisture_dry_pct: e.target.value })} />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label>Fines / Remah (%) — maks 5%</label>
                  <input type="number" step="0.1" value={form.fines_pct} onChange={(e) => setForm({ ...form, fines_pct: e.target.value })} placeholder="Opsional, mis. 2.4" />
                </div>
                <div className="field">
                  <label>PDI / Durability (%) — min 90%</label>
                  <input type="number" step="0.1" value={form.pdi_pct} onChange={(e) => setForm({ ...form, pdi_pct: e.target.value })} placeholder="Opsional, mis. 93.5" />
                </div>
                <div className="field">
                  <label>Status Rilis QC (WO-08)</label>
                  <select value={form.qc_release_status} onChange={(e) => setForm({ ...form, qc_release_status: e.target.value })}>
                    <option value="RELEASED">RELEASED (Siap Jual FEFO)</option>
                    <option value="HOLD">HOLD (Karantina QC)</option>
                    <option value="REWORK">REWORK (Cetak Ulang)</option>
                    <option value="REJECTED">REJECTED (Ditolak)</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label>Lokasi Retained Sample (300g)</label>
                  <input value={form.retained_sample_location} onChange={(e) => setForm({ ...form, retained_sample_location: e.target.value })} placeholder="Mis. Rak Sample B2" />
                </div>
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
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || (liveWeightWarning && !weightVarianceConfirmed)}
              >
                {saving ? 'Menyimpan...' : 'Simpan Log Produksi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
