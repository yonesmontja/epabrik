import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  BarChart3,
  Edit3,
  Trash2,
  Copy,
  Sparkles,
  Plus,
  X,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import CardExportMenu from './CardExportMenu';
import {
  MATRIKS_SUMBER,
  TIPE_GRAFIK,
  AGREGASI_LIST,
  PRESET_KUSTOM,
  CHART_PALETTE,
  buildCustomChartResult,
} from '../utils/customChartEngine';

/**
 * Reusable live Chart.js Canvas with clean lifecycle & theme color awareness
 */
export function ChartJsCanvas({ config, height = 270 }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || !config) return undefined;
    chartRef.current?.destroy();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    Chart.defaults.color = isDark ? '#cbd5e1' : '#334155';
    Chart.defaults.borderColor = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.22)';

    chartRef.current = new Chart(canvasRef.current, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [config]);

  return (
    <div style={{ position: 'relative', width: '100%', height }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

/**
 * Rendered Custom Chart Card on Dashboard with Edit, Duplicate, Delete, and PNG/PDF/XLSX Export
 */
export function CustomChartCard({ spec, datasets, onEdit, onDuplicate, onDelete, onNotify }) {
  const cardRef = useRef(null);
  const result = useMemo(() => buildCustomChartResult(datasets, spec), [datasets, spec]);

  return (
    <div
      ref={cardRef}
      className={`card custom-chart-card ${spec.size === 'full' ? 'span-full' : ''}`}
    >
      <div className="card-header">
        <div style={{ minWidth: 0 }}>
          <h3 className="card-title">{spec.judul || 'Grafik Kustom'}</h3>
          <p className="card-desc">{result.subtitle || 'Grafik analitik kustom MARTEN'}</p>
        </div>
        <div className="card-header-actions no-export">
          <button
            type="button"
            className="icon-chip-btn"
            onClick={() => onEdit(spec)}
            title="Ubah konfigurasi grafik"
            aria-label={`Edit grafik ${spec.judul}`}
          >
            <Edit3 size={14} />
          </button>
          <button
            type="button"
            className="icon-chip-btn"
            onClick={() => onDuplicate(spec)}
            title="Duplikat grafik"
            aria-label={`Duplikat grafik ${spec.judul}`}
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            className="icon-chip-btn danger"
            onClick={() => onDelete(spec)}
            title="Hapus grafik kustom"
            aria-label={`Hapus grafik ${spec.judul}`}
          >
            <Trash2 size={14} />
          </button>
          {!result.empty && (
            <CardExportMenu
              cardRef={cardRef}
              chartConfig={result.config}
              title={spec.judul || 'Grafik Kustom MARTEN'}
              subtitle={result.subtitle}
              formulaNote={result.formulaNote}
              table={result.table}
              filename={`grafik_${spec.judul || spec.matrix}`}
              onNotify={onNotify}
              compact
            />
          )}
        </div>
      </div>

      {result.empty ? (
        <div className="custom-chart-empty">{result.empty}</div>
      ) : (
        <ChartJsCanvas config={result.config} height={spec.size === 'full' ? 300 : 265} />
      )}
    </div>
  );
}

/**
 * Interactive Modal for Creating / Editing Custom Charts (Matrix, X-Axis, Multi Y-Axis, Aggregation, Type, Live Preview)
 */
export function CustomChartBuilderModal({ initialSpec, datasets, onSave, onClose }) {
  const defaultSpec = {
    id: null,
    judul: '',
    matrix: 'inventory',
    xAxis: 'name',
    yAxes: ['current_kg', 'reorder_point_kg'],
    agg: 'sum',
    tipe: 'bar',
    sort: 'desc',
    limit: 12,
    size: 'half',
    color: 'palet',
  };

  const [spec, setSpec] = useState(() => ({ ...defaultSpec, ...(initialSpec || {}) }));
  const matrix = useMemo(
    () => MATRIKS_SUMBER.find((m) => m.id === spec.matrix) || MATRIKS_SUMBER[0],
    [spec.matrix]
  );

  const preview = useMemo(() => buildCustomChartResult(datasets, spec), [datasets, spec]);

  function handleMatrixChange(nextMatrixId) {
    const nextMat = MATRIKS_SUMBER.find((m) => m.id === nextMatrixId) || MATRIKS_SUMBER[0];
    const firstX = nextMat.xOptions[0]?.id || '';
    const firstY = nextMat.yOptions[0]?.id ? [nextMat.yOptions[0].id] : [];
    const defAgg = nextMat.yOptions[0]?.defaultAgg || 'sum';
    setSpec((prev) => ({
      ...prev,
      matrix: nextMat.id,
      xAxis: firstX,
      yAxes: firstY,
      agg: defAgg,
    }));
  }

  function toggleYAxis(yId) {
    setSpec((prev) => {
      const exists = prev.yAxes.includes(yId);
      if (exists) {
        if (prev.yAxes.length === 1) return prev; // keep at least 1 Y variable
        return { ...prev, yAxes: prev.yAxes.filter((id) => id !== yId) };
      }
      return { ...prev, yAxes: [...prev.yAxes, yId] };
    });
  }

  function applyPreset(preset) {
    setSpec((prev) => ({
      ...prev,
      ...preset,
      id: prev.id,
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const xLabel = matrix.xOptions.find((x) => x.id === spec.xAxis)?.label || spec.xAxis;
    const yLabels = matrix.yOptions
      .filter((y) => spec.yAxes.includes(y.id))
      .map((y) => y.label)
      .join(' vs ');
    const autoTitle = spec.judul.trim() || `${yLabels} per ${xLabel}`;
    onSave({
      ...spec,
      id: spec.id || `custom_${Date.now()}`,
      judul: autoTitle,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        className="modal-card custom-builder-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={18} color="var(--accent)" />
              {spec.id ? 'Edit Grafik Kustom' : 'Buat Grafik Kustom Baru'}
            </h3>
            <p className="card-desc">
              Pilih matriks data pabrik, variabel Sumbu-X, multi-variabel Sumbu-Y, fungsi agregasi, &amp; tipe visualisasi.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body custom-builder-body">
          {/* Quick Presets */}
          <div className="builder-presets">
            <div className="builder-section-lbl">
              <Sparkles size={13} /> Preset Cepat 1-Klik (Siap Pakai)
            </div>
            <div className="builder-preset-pills">
              {PRESET_KUSTOM.map((p) => (
                <button
                  key={p.judul}
                  type="button"
                  className="preset-pill"
                  onClick={() => applyPreset(p)}
                >
                  {p.judul}
                </button>
              ))}
            </div>
          </div>

          <div className="builder-grid">
            {/* Left Controls */}
            <div className="builder-controls">
              <div className="field">
                <label>Judul Grafik (Opsional — Otomatis jika kosong)</label>
                <input
                  value={spec.judul}
                  onChange={(e) => setSpec({ ...spec, judul: e.target.value })}
                  placeholder="Mis. Perbandingan Output Efektif vs Input per Varian"
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>1. Sumber Matriks Data</label>
                  <select
                    id="custom-chart-matrix"
                    value={spec.matrix}
                    onChange={(e) => handleMatrixChange(e.target.value)}
                  >
                    {MATRIKS_SUMBER.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({(datasets?.[m.id] || []).length} baris)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>2. Variabel Sumbu-X (Dimensi / Kelompok)</label>
                  <select
                    id="custom-chart-xaxis"
                    value={spec.xAxis}
                    onChange={(e) => setSpec({ ...spec, xAxis: e.target.value })}
                  >
                    {matrix.xOptions.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>3. Variabel Sumbu-Y / Kolom Metrik (Bisa pilih &gt;1 seri)</label>
                <div className="builder-y-grid">
                  {matrix.yOptions.map((y) => {
                    const active = spec.yAxes.includes(y.id);
                    return (
                      <button
                        key={y.id}
                        type="button"
                        className={`y-chip ${active ? 'active' : ''}`}
                        onClick={() => toggleYAxis(y.id)}
                      >
                        {active && <Check size={13} />}
                        <span>{y.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label>4. Tipe Grafik</label>
                <div className="builder-type-grid">
                  {TIPE_GRAFIK.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`type-chip ${spec.tipe === t.id ? 'active' : ''}`}
                      onClick={() => setSpec({ ...spec, tipe: t.id })}
                    >
                      <BarChart3 size={13} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label>Fungsi Agregasi</label>
                  <select value={spec.agg} onChange={(e) => setSpec({ ...spec, agg: e.target.value })}>
                    {AGREGASI_LIST.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Urutan Sumbu-X</label>
                  <select value={spec.sort} onChange={(e) => setSpec({ ...spec, sort: e.target.value })}>
                    <option value="desc">Tertinggi → Terendah</option>
                    <option value="asc">Terendah → Tertinggi</option>
                    <option value="label">Sesuai Label / Kronologis</option>
                  </select>
                </div>

                <div className="field">
                  <label>Batas Baris (Top N)</label>
                  <input
                    type="number"
                    min={2}
                    max={60}
                    value={spec.limit}
                    onChange={(e) => setSpec({ ...spec, limit: Number(e.target.value) || 12 })}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label>Lebar Kartu di Dashboard</label>
                  <select value={spec.size} onChange={(e) => setSpec({ ...spec, size: e.target.value })}>
                    <option value="half">Setengah Lebar (2 Kolom)</option>
                    <option value="full">Lebar Penuh (1 Kolom Penuh)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Skema Warna</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', paddingTop: 4 }}>
                    <button
                      type="button"
                      className={`color-dot-btn ${spec.color === 'palet' ? 'active' : ''}`}
                      onClick={() => setSpec({ ...spec, color: 'palet' })}
                      title="Palet Multi-Warna Otomatis"
                    >
                      Auto
                    </button>
                    {CHART_PALETTE.slice(0, 6).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`color-swatch-btn ${spec.color === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        onClick={() => setSpec({ ...spec, color: hex })}
                        aria-label={`Warna ${hex}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Live Preview */}
            <div className="builder-preview-pane">
              <div className="builder-section-lbl">Pratinjau Langsung (Live Preview)</div>
              <div className="builder-preview-box">
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                  {spec.judul || 'Pratinjau Grafik Kustom'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 10 }}>
                  {preview.subtitle || matrix.desc}
                </div>
                {preview.empty ? (
                  <div className="custom-chart-empty">{preview.empty}</div>
                ) : (
                  <ChartJsCanvas config={preview.config} height={270} />
                )}
              </div>
              {!preview.empty && (
                <div className="builder-formula-chip">
                  <strong>Formula:</strong> {preview.formulaNote}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button id="btn-save-custom-chart" type="submit" className="btn btn-primary">
            <Plus size={15} /> {spec.id ? 'Simpan Perubahan Grafik' : 'Tambahkan ke Dashboard'}
          </button>
        </div>
      </form>
    </div>
  );
}
