/**
 * MARTEN KPG Custom Chart Engine (Self-Service OLAP Analytics)
 * Terinspirasi dari arsitektur Grafik Kustom web.saprapor.com:
 * 7 Matriks Pabrik × Dimensi Sumbu-X × Multi-Variabel Sumbu-Y × 5 Fungsi Agregasi × 8 Tipe Grafik
 */

export const CHART_PALETTE = [
  '#1b4d3e',
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#dc2626',
  '#0d9488',
  '#db2777',
  '#4f46e5',
  '#65a30d',
  '#ea580c',
];

export const TIPE_GRAFIK = [
  { id: 'bar', label: 'Batang' },
  { id: 'barH', label: 'Batang Horizontal' },
  { id: 'line', label: 'Garis' },
  { id: 'area', label: 'Area' },
  { id: 'doughnut', label: 'Donat' },
  { id: 'pie', label: 'Pai' },
  { id: 'polarArea', label: 'Polar' },
  { id: 'radar', label: 'Radar' },
];

export const AGREGASI_LIST = [
  { id: 'sum', label: 'Jumlah (SUM)' },
  { id: 'avg', label: 'Rata-rata (AVG)' },
  { id: 'max', label: 'Maksimum (MAX)' },
  { id: 'min', label: 'Minimum (MIN)' },
  { id: 'count', label: 'Hitung Baris (COUNT)' },
];

export const MATRIKS_SUMBER = [
  {
    id: 'inventory',
    label: 'Stok & Bahan Baku',
    desc: 'Saldo kg, sak, cakupan hari, reorder point, kapasitas pakan & nilai stok',
    xOptions: [
      { id: 'name', label: 'Nama Bahan Baku', field: 'name' },
      { id: 'category', label: 'Kategori Bahan', field: 'category' },
      { id: 'status', label: 'Status Stok', field: 'status' },
    ],
    yOptions: [
      { id: 'current_kg', label: 'Saldo Stok (kg)', field: 'current_kg', defaultAgg: 'sum' },
      { id: 'current_sak50', label: 'Saldo (sak @50kg)', field: 'current_sak50', defaultAgg: 'sum' },
      { id: 'coverage_days', label: 'Cakupan Stok (hari)', field: 'coverage_days', defaultAgg: 'avg' },
      { id: 'reorder_point_kg', label: 'Reorder Point (kg)', field: 'reorder_point_kg', defaultAgg: 'sum' },
      { id: 'max_feed_sak50', label: 'Kapasitas Maks (sak @50kg)', field: 'max_feed_sak50', defaultAgg: 'sum' },
      { id: 'stock_value_rp', label: 'Nilai Stok (Rp)', field: 'stock_value_rp', defaultAgg: 'sum' },
      { id: 'used_kg', label: 'Total Terpakai (kg)', field: 'used_kg', defaultAgg: 'sum' },
      { id: 'price_per_kg', label: 'Harga Bahan (Rp/kg)', field: 'price_per_kg', defaultAgg: 'avg' },
    ],
  },
  {
    id: 'production',
    label: 'Log Produksi & QC',
    desc: 'Output efektif, input mixer, yield %, kadar air, pemakaian bahan & jumlah batch',
    xOptions: [
      { id: 'day', label: 'Tanggal (Harian)', field: 'prod_date', timeMode: 'daily' },
      { id: 'week', label: 'Minggu', field: 'prod_date', timeMode: 'weekly' },
      { id: 'month', label: 'Bulan', field: 'prod_date', timeMode: 'monthly' },
      { id: 'variant', label: 'Varian Pakan', field: 'variant' },
      { id: 'session', label: 'Sesi Produksi', field: 'session' },
      { id: 'operator_name', label: 'Operator', field: 'operator_name' },
      { id: 'qc_status', label: 'Status QC', field: 'qc_status' },
    ],
    yOptions: [
      { id: 'effective_kg', label: 'Hasil Efektif (kg)', field: 'effective_kg', defaultAgg: 'sum' },
      { id: 'total_input_kg', label: 'Total Input Mixer (kg)', field: 'total_input_kg', defaultAgg: 'sum' },
      { id: 'output_sak25', label: 'Output Sak @25kg', field: 'output_sak25', defaultAgg: 'sum' },
      { id: 'output_sak50', label: 'Output Sak @50kg', field: 'output_sak50', defaultAgg: 'sum' },
      { id: 'yield_pct', label: 'Yield (%)', field: 'yield_pct', defaultAgg: 'avg' },
      { id: 'moisture_dry_pct', label: 'Kadar Air Kering (%)', field: 'moisture_dry_pct', defaultAgg: 'avg' },
      { id: 'moisture_dough_pct', label: 'Kadar Air Adonan (%)', field: 'moisture_dough_pct', defaultAgg: 'avg' },
      { id: 'jagung_kg', label: 'Pemakaian Jagung (kg)', field: 'jagung_kg', defaultAgg: 'sum' },
      { id: 'dedak_kg', label: 'Pemakaian Dedak (kg)', field: 'dedak_kg', defaultAgg: 'sum' },
      { id: 'tepung_ikan_kg', label: 'Pemakaian Tepung Ikan (kg)', field: 'tepung_ikan_kg', defaultAgg: 'sum' },
      { id: '_count', label: 'Jumlah Batch', field: null, defaultAgg: 'count' },
    ],
  },
  {
    id: 'formulas',
    label: 'Formulasi Aktif & HPP',
    desc: 'Perbandingan CP%, ME kkal, Serat Kasar, HPP Efektif, Margin & GPM antar varian',
    xOptions: [
      { id: 'variant', label: 'Varian Pakan', field: 'variant' },
      { id: 'status', label: 'Status Nutrisi', field: 'status' },
    ],
    yOptions: [
      { id: 'cp_pct', label: 'Protein Kasar CP (%)', field: 'cp_pct', defaultAgg: 'avg' },
      { id: 'me_kcal', label: 'Energi ME (kkal/kg)', field: 'me_kcal', defaultAgg: 'avg' },
      { id: 'cf_pct', label: 'Serat Kasar CF (%)', field: 'cf_pct', defaultAgg: 'avg' },
      { id: 'hpp_bahan_kg', label: 'HPP Bahan (Rp/kg)', field: 'hpp_bahan_kg', defaultAgg: 'avg' },
      { id: 'hpp_efektif_kg', label: 'HPP Efektif (Rp/kg)', field: 'hpp_efektif_kg', defaultAgg: 'avg' },
      { id: 'margin_kg', label: 'Margin Kotor (Rp/kg)', field: 'margin_kg', defaultAgg: 'avg' },
      { id: 'gpm_pct', label: 'GPM (%)', field: 'gpm_pct', defaultAgg: 'avg' },
    ],
  },
  {
    id: 'sales',
    label: 'Penjualan & Buku Kas',
    desc: 'Kas masuk, biaya keluar, saldo bersih, volume sak & transaksi per pelanggan/bulan',
    xOptions: [
      { id: 'month', label: 'Bulan', field: 'tx_date', timeMode: 'monthly' },
      { id: 'day', label: 'Tanggal (Harian)', field: 'tx_date', timeMode: 'daily' },
      { id: 'customer_name', label: 'Pelanggan / Keterangan', field: 'customer_name' },
      { id: 'tx_type', label: 'Jenis Transaksi', field: 'tx_type' },
      { id: 'variant', label: 'Varian Pakan', field: 'variant' },
      { id: 'payment_status', label: 'Status Pembayaran', field: 'payment_status' },
    ],
    yOptions: [
      { id: 'debit', label: 'Kas Masuk (Rp)', field: 'debit', defaultAgg: 'sum' },
      { id: 'credit', label: 'Biaya Keluar (Rp)', field: 'credit', defaultAgg: 'sum' },
      { id: 'net_cash', label: 'Arus Kas Bersih (Rp)', field: 'net_cash', defaultAgg: 'sum' },
      { id: 'total_kg', label: 'Volume Terjual (kg)', field: 'total_kg', defaultAgg: 'sum' },
      { id: 'sak_25kg', label: 'Sak @25kg', field: 'sak_25kg', defaultAgg: 'sum' },
      { id: '_count', label: 'Jumlah Transaksi', field: null, defaultAgg: 'count' },
    ],
  },
  {
    id: 'hr',
    label: 'Kompetensi SDM & OAP',
    desc: '6 domain kompetensi teknis & skor BMK per staf, departemen, atau tahap OAP',
    xOptions: [
      { id: 'full_name', label: 'Nama Staf', field: 'full_name' },
      { id: 'department', label: 'Departemen', field: 'department' },
      { id: 'autonomy_stage', label: 'Tahap Kemandirian OAP', field: 'autonomy_stage' },
    ],
    yOptions: [
      { id: 'avg_competency', label: 'Rata-rata Kompetensi', field: 'avg_competency', defaultAgg: 'avg' },
      { id: 'skill_formulasi', label: 'Formulasi & Nutrisi', field: 'skill_formulasi', defaultAgg: 'avg' },
      { id: 'skill_sop_air_panas', label: 'SOP Air Panas', field: 'skill_sop_air_panas', defaultAgg: 'avg' },
      { id: 'skill_mesin', label: 'Operasi Mesin', field: 'skill_mesin', defaultAgg: 'avg' },
      { id: 'skill_k3_listrik', label: 'K3 & Listrik', field: 'skill_k3_listrik', defaultAgg: 'avg' },
      { id: 'skill_qc_yield', label: 'QC & Yield', field: 'skill_qc_yield', defaultAgg: 'avg' },
      { id: 'skill_manajemen', label: 'Kepemimpinan & Laporan', field: 'skill_manajemen', defaultAgg: 'avg' },
      { id: 'bmk_avg', label: 'Rata-rata BMK OAP', field: 'bmk_avg', defaultAgg: 'avg' },
    ],
  },
  {
    id: 'outages',
    label: 'Pemadaman Listrik PLN',
    desc: 'Durasi padam PLN (jam/menit) & frekuensi kejadian per bulan atau mesin terdampak',
    xOptions: [
      { id: 'month', label: 'Bulan', field: 'outage_date', timeMode: 'monthly' },
      { id: 'day', label: 'Tanggal Padam', field: 'outage_date', timeMode: 'daily' },
      { id: 'affected_machines', label: 'Mesin Terdampak', field: 'affected_machines' },
    ],
    yOptions: [
      { id: 'duration_hours', label: 'Durasi Padam (jam)', field: 'duration_hours', defaultAgg: 'sum' },
      { id: 'duration_minutes', label: 'Durasi Padam (menit)', field: 'duration_minutes', defaultAgg: 'sum' },
      { id: '_count', label: 'Frekuensi Padam (kali)', field: null, defaultAgg: 'count' },
    ],
  },
  {
    id: 'tasks',
    label: 'Tugas 4W1H Serah Terima',
    desc: 'Distribusi jumlah tugas berdasarkan Fase, PIC, Status, atau Prioritas',
    xOptions: [
      { id: 'status', label: 'Status Tugas', field: 'status' },
      { id: 'pic', label: 'PIC / Penanggung Jawab', field: 'pic' },
      { id: 'phase', label: 'Fase 4W1H', field: 'phase' },
      { id: 'priority', label: 'Prioritas', field: 'priority' },
    ],
    yOptions: [
      { id: '_count', label: 'Jumlah Tugas', field: null, defaultAgg: 'count' },
    ],
  },
];

export const PRESET_KUSTOM = [
  {
    judul: 'Saldo Stok vs Kapasitas Produksi per Bahan Baku',
    matrix: 'inventory',
    xAxis: 'name',
    yAxes: ['current_kg', 'reorder_point_kg'],
    agg: 'sum',
    tipe: 'bar',
    sort: 'desc',
    limit: 10,
    size: 'half',
    color: 'palet',
  },
  {
    judul: 'Perbandingan HPP Efektif & Margin (Rp/kg) per Varian',
    matrix: 'formulas',
    xAxis: 'variant',
    yAxes: ['hpp_efektif_kg', 'margin_kg'],
    agg: 'avg',
    tipe: 'bar',
    sort: 'label',
    limit: 10,
    size: 'half',
    color: 'palet',
  },
  {
    judul: 'Radar Kompetensi Teknis per Staf SDM',
    matrix: 'hr',
    xAxis: 'full_name',
    yAxes: ['skill_formulasi', 'skill_mesin', 'skill_qc_yield'],
    agg: 'avg',
    tipe: 'radar',
    sort: 'desc',
    limit: 8,
    size: 'half',
    color: 'palet',
  },
  {
    judul: 'Tren Kas Masuk vs Biaya Keluar per Bulan',
    matrix: 'sales',
    xAxis: 'month',
    yAxes: ['debit', 'credit'],
    agg: 'sum',
    tipe: 'area',
    sort: 'label',
    limit: 24,
    size: 'full',
    color: 'palet',
  },
  {
    judul: 'Distribusi Status Tugas 4W1H Serah Terima',
    matrix: 'tasks',
    xAxis: 'status',
    yAxes: ['_count'],
    agg: 'count',
    tipe: 'doughnut',
    sort: 'desc',
    limit: 10,
    size: 'half',
    color: 'palet',
  },
  {
    judul: 'Durasi Pemadaman PLN (Jam) per Bulan',
    matrix: 'outages',
    xAxis: 'month',
    yAxes: ['duration_hours'],
    agg: 'sum',
    tipe: 'barH',
    sort: 'label',
    limit: 12,
    size: 'half',
    color: '#d97706',
  },
];

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatTimeBucket(dateStr, mode) {
  const clean = String(dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return { key: clean || '-', label: clean || '-' };
  const [y, m, d] = clean.split('-').map(Number);
  if (mode === 'monthly') {
    return { key: `${y}-${String(m).padStart(2, '0')}`, label: `${MONTHS_ID[m - 1]} ${String(y).slice(-2)}` };
  }
  if (mode === 'weekly') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const day = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() - (day - 1));
    const ky = dt.toISOString().slice(0, 10);
    return { key: ky, label: `Mg ${dt.getUTCDate()} ${MONTHS_ID[dt.getUTCMonth()]}` };
  }
  return { key: clean, label: `${d} ${MONTHS_ID[m - 1]}` };
}

function aggregateValues(rows, yDef, aggOverride) {
  const agg = yDef.id === '_count' ? 'count' : aggOverride || yDef.defaultAgg || 'sum';
  if (agg === 'count') return rows.length;
  const nums = rows
    .map((r) => Number(r[yDef.field]))
    .filter((n) => Number.isFinite(n));
  if (!nums.length) return 0;
  if (agg === 'sum') return Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100;
  if (agg === 'avg') return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
  if (agg === 'max') return Math.round(Math.max(...nums) * 100) / 100;
  if (agg === 'min') return Math.round(Math.min(...nums) * 100) / 100;
  return 0;
}

export function buildCustomChartResult(datasets, spec) {
  const matrix = MATRIKS_SUMBER.find((m) => m.id === spec.matrix) || MATRIKS_SUMBER[0];
  const xDef = matrix.xOptions.find((x) => x.id === spec.xAxis) || matrix.xOptions[0];
  const yDefs = (spec.yAxes || [])
    .map((id) => matrix.yOptions.find((y) => y.id === id))
    .filter(Boolean);

  if (!yDefs.length) {
    return { empty: 'Pilih minimal satu variabel Sumbu-Y (metrik).' };
  }

  const rows = datasets?.[matrix.id] || [];
  if (!rows.length) {
    return {
      empty: `Belum ada baris data pada matriks "${matrix.label}". Catat data terlebih dahulu atau pilih matriks lain.`,
    };
  }

  const circular = ['doughnut', 'pie', 'polarArea'].includes(spec.tipe);
  const activeY = circular ? yDefs.slice(0, 1) : yDefs;

  // Group rows by X-axis bucket
  const groupsMap = new Map();
  for (const r of rows) {
    let bucket;
    if (xDef.timeMode) {
      bucket = formatTimeBucket(r[xDef.field], xDef.timeMode);
    } else {
      const rawKey = String(r[xDef.field] ?? '-').trim() || '-';
      bucket = { key: rawKey, label: rawKey };
    }
    if (!groupsMap.has(bucket.key)) {
      groupsMap.set(bucket.key, { key: bucket.key, label: bucket.label, rows: [] });
    }
    groupsMap.get(bucket.key).rows.push(r);
  }

  let groups = Array.from(groupsMap.values());
  const seriesRaw = activeY.map((yDef) =>
    groups.map((g) => aggregateValues(g.rows, yDef, spec.agg))
  );

  // Sort
  let indices = groups.map((_, i) => i);
  if (xDef.timeMode) {
    indices.sort((a, b) => String(groups[a].key).localeCompare(String(groups[b].key)));
  } else if (spec.sort === 'asc') {
    indices.sort((a, b) => seriesRaw[0][a] - seriesRaw[0][b]);
  } else if (spec.sort === 'label') {
    indices.sort((a, b) => String(groups[a].label).localeCompare(String(groups[b].label)));
  } else {
    indices.sort((a, b) => seriesRaw[0][b] - seriesRaw[0][a]);
  }

  const limit = Math.max(2, Math.min(Number(spec.limit) || 12, 60));
  indices = indices.slice(0, limit);

  const labels = indices.map((i) => groups[i].label);
  const singleColor = spec.color && spec.color !== 'palet' ? spec.color : null;

  const chartDatasets = activeY.map((yDef, yi) => {
    const values = indices.map((i) => seriesRaw[yi][i]);
    const baseColor = yi === 0 && singleColor ? singleColor : CHART_PALETTE[yi % CHART_PALETTE.length];

    if (circular) {
      return {
        label: yDef.label,
        data: values,
        backgroundColor: labels.map((_, li) => CHART_PALETTE[li % CHART_PALETTE.length]),
        borderColor: '#ffffff',
        borderWidth: 2,
      };
    }
    if (spec.tipe === 'line' || spec.tipe === 'area') {
      return {
        label: yDef.label,
        data: values,
        borderColor: baseColor,
        backgroundColor: spec.tipe === 'area' ? `${baseColor}2e` : `${baseColor}18`,
        fill: spec.tipe === 'area' ? 'origin' : false,
        tension: 0.32,
        pointRadius: 3.5,
        pointHoverRadius: 5.5,
        borderWidth: 2.4,
      };
    }
    if (spec.tipe === 'radar') {
      return {
        label: yDef.label,
        data: values,
        borderColor: baseColor,
        backgroundColor: `${baseColor}30`,
        pointBackgroundColor: baseColor,
        borderWidth: 2,
      };
    }
    return {
      label: yDef.label,
      data: values,
      backgroundColor: `${baseColor}d9`,
      borderColor: baseColor,
      borderWidth: 1,
      borderRadius: 6,
      maxBarThickness: 46,
    };
  });

  const chartType = spec.tipe === 'barH' ? 'bar' : spec.tipe === 'area' ? 'line' : spec.tipe;
  const hasAxes = ['bar', 'barH', 'line', 'area'].includes(spec.tipe);

  const config = {
    type: chartType,
    data: { labels, datasets: chartDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: circular ? 'nearest' : 'index',
        intersect: circular,
      },
      ...(spec.tipe === 'barH' ? { indexAxis: 'y' } : {}),
      plugins: {
        legend: {
          display: circular || chartDatasets.length > 1,
          position: 'bottom',
          labels: { boxWidth: 12, padding: 14, font: { size: 11.5 } },
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          padding: 10,
          cornerRadius: 8,
        },
      },
      ...(hasAxes
        ? {
            scales: {
              [spec.tipe === 'barH' ? 'x' : 'y']: {
                beginAtZero: true,
                grid: { color: 'rgba(148, 163, 184, 0.2)' },
              },
              [spec.tipe === 'barH' ? 'y' : 'x']: {
                grid: { display: false },
              },
            },
          }
        : {}),
      ...(spec.tipe === 'radar'
        ? {
            scales: {
              r: {
                beginAtZero: true,
                grid: { color: 'rgba(148, 163, 184, 0.25)' },
                ticks: { backdropColor: 'transparent' },
              },
            },
          }
        : {}),
    },
  };

  const aggLabel = AGREGASI_LIST.find((a) => a.id === spec.agg)?.label || 'SUM';
  const subtitle = `Matriks: ${matrix.label} · Sumbu-X: ${xDef.label} · Agregasi: ${aggLabel}`;
  const formulaNote = `${aggLabel} untuk [${activeY.map((y) => y.label).join(', ')}] dikelompokkan berdasarkan ${xDef.label} pada matriks ${matrix.label} (Top ${labels.length}).`;

  const table = {
    headers: [xDef.label, ...activeY.map((y) => y.label)],
    rows: labels.map((lbl, idx) => [lbl, ...chartDatasets.map((ds) => ds.data[idx] ?? 0)]),
  };

  return { config, table, subtitle, formulaNote, matrix, xDef, activeY };
}
