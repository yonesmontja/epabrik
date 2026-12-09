const { computeDashboard, computeInventory } = require('./analyticsService');
const { DEFAULT_GDRIVE_ROOT_FOLDER_ID, SUBFOLDER_DOMAIN_MAP } = require('./googleConnector');

const FOLDER_ECOSYSTEM_META = [
  { code: '01_Formulasi', title: 'Formulasi & Nutrisi ME', pillar: 'Sains', module: 'formulasi', canonical: 'Worksheet_Formulasi_Marten_v9_0 & Kalkulator_Bahan_Pakan_KPG' },
  { code: '02_TDU_Ternak', title: 'TDU Kandang & Uji PoC', pillar: 'Sains', module: 'kerangka', canonical: 'PoC_Marten_v7 & TDU_Babi_Wonorejo_v19.xlsx' },
  { code: '03_Pabrik_Pakan', title: 'Operasional Pabrik & 2027', pillar: 'Teknologi', module: 'produksi', canonical: 'Kalkulator_Bahan_Pakan_KPG_v3, kapasitas_bahan_kalkulator_1226v3, Lampiran_Pakan_Babi_2027_v1' },
  { code: '04_Supply_Chain', title: 'Rantai Pasok & Landed Cost', pillar: 'Entrepreneurship', module: 'kerangka', canonical: 'Kalkulator_Landed_Cost_Jagung_Malang_Nabire_v1, DB_Harga_Pakan_v2, Rencana_Ikan_Supiori_v1' },
  { code: '05_Evaluasi_Bulanan', title: 'Evaluasi Kinerja (EK/EB)', pillar: 'Entrepreneurship', module: 'kerangka', canonical: 'EK_EB_Dion_KPG_Agu-Sep_2026 & Handover_Checklist' },
  { code: '06_PR_KPG', title: 'Purchase Request & Anggaran', pillar: 'Entrepreneurship', module: 'penjualan', canonical: 'PR Electric Hoist, PR Mesin Tambahan v2, PR Oli & Starlink' },
  { code: '07_Perencanaan_Bisnis', title: 'Perencanaan Bisnis & Cashflow', pillar: 'Entrepreneurship', module: 'kerangka', canonical: 'cashflow pakan KPG 0926V16.xlsx & Kebutuhan_BahanBaku_Target3000Sak_v1' },
  { code: '08_SDM_SOP', title: 'QMS SOP v1.4 Terkendali & SDM', pillar: 'Sosial', module: 'kerangka', canonical: 'SOP_MARTEN_Prosedur_Rinci_v1.4_Terkendali (32 SOP, 15 Modul, 20 Checklist)' },
  { code: '09_Fasilitas', title: 'Fasilitas, Kandang & Gudang 20T', pillar: 'Teknologi', module: 'mesin', canonical: '4w1h kpg fasilitas 0726v11.xlsx & Kapasitas_Kandang_KPG_Wonorejo_v5' },
  { code: '10_Pendidikan_Aner', title: 'Pendidikan & Kaderisasi Lokal', pillar: 'Sosial', module: 'sdm', canonical: 'notes pendidikan Aner 0426v1.xlsx' },
  { code: '11_Marketing', title: 'Marketing, Kemasan & Segmen P1–P4', pillar: 'Entrepreneurship', module: 'kerangka', canonical: 'Marketing_Spec_Pakan_Babi_KPG_Grower_v1 & label produk pakan di nabire' },
  { code: '12_Audio', title: 'Rekaman Rapat & Observasi Audio', pillar: 'Sosial', module: 'ai_wa', canonical: 'Suara_260704_174224.m4a & Voice 018_sd.m4a' },
  { code: '13_Analisis_Kinerja', title: 'COGS, Margin & Kurva Gompertz', pillar: 'Sains', module: 'kerangka', canonical: 'KPG_Production_Margin_Model_v1 & Analisis Performa & Proyeksi Pakan Wonorejo v5' },
  { code: '14_Referensi', title: 'Buku, Jurnal & Riset Ikan Wadio', pillar: 'Sains', module: 'stes', canonical: 'Ikan Nasi Halus from Wadio & Monograf Uji Kualitas Fisik Pakan' },
  { code: '15_Desain_Kandang', title: 'Desain Kandang Baterai v3', pillar: 'Teknologi', module: 'kerangka', canonical: 'denah_kandang_baterai_v3_final.html' },
  { code: '16_Lampiran_Foto_WA', title: 'Lampiran Visual Lapangan WA', pillar: 'Teknologi', module: 'ai_wa', canonical: 'Foto & video operasional lapangan Wonorejo' },
  { code: '17_Arsip_Draft_Otomatis', title: 'Arsip Laporan Otomatis', pillar: 'Teknologi', module: 'automations', canonical: 'Analisis Laporan Proyek Otomatis' },
  { code: '18_Pelet Pakan KPG', title: 'Dokumentasi Mesin & Vendor Maksindo', pillar: 'Teknologi', module: 'mesin', canonical: 'Chat WhatsApp dengan Maksindo Toko Cakung & video uji pelet' },
  { code: '19_Percakapan Gemini', title: 'Transkrip Riset & Eka Farma', pillar: 'Sains', module: 'formulasi', canonical: 'Rekap_Formulasi_Pakan_Babi.md & Chat WhatsApp Eka Farma' },
  { code: '20_Listrik', title: 'Listrik PLN 7,7 → 23 kVA 3-Fasa', pillar: 'Teknologi', module: 'mesin', canonical: 'Analisis_Listrik_Pabrik_Pakan_KPG.xlsx & PR_Upgrade_Daya_PLN' },
  { code: '21_Nota Belanja', title: 'Nota Belanja, Bank & UM Closingan', pillar: 'Entrepreneurship', module: 'penjualan', canonical: 'UM_Closingan_Wonorejo_012626_Sep26_v3_review & e-Statement' },
  { code: '22_Aplikasi', title: 'Roadmap Marten ERP & kpgrapor', pillar: 'Teknologi', module: 'automations', canonical: 'Roadmap Pengembangan Marten ERP Pabrik Pakan & kpgrapor' },
  { code: '23_Konsultasi', title: 'Pelepasan Bertahap SDM OAP Mandiri', pillar: 'Sosial', module: 'sdm', canonical: 'KPG_Lessons_Learned_SDM_OAP_Mandiri_v2 (8 Des 2026)' },
];

const PROJECTION_2027_MONTHLY = [
  { month: 'Jan', base_sak: 0, stretch_sak: 0, base_kg_day: 0, base_hours_day: 0, stretch_hours_day: 0, base_revenue_rp: 0, base_margin40_rp: 0 },
  { month: 'Feb', base_sak: 0, stretch_sak: 0, base_kg_day: 0, base_hours_day: 0, stretch_hours_day: 0, base_revenue_rp: 0, base_margin40_rp: 0 },
  { month: 'Mar', base_sak: 2000, stretch_sak: 2000, base_kg_day: 4167, base_hours_day: 8.3, stretch_hours_day: 8.3, base_revenue_rp: 1000000000, base_margin40_rp: 400000000 },
  { month: 'Apr', base_sak: 2000, stretch_sak: 2000, base_kg_day: 4167, base_hours_day: 8.3, stretch_hours_day: 8.3, base_revenue_rp: 1000000000, base_margin40_rp: 400000000 },
  { month: 'Mei', base_sak: 2000, stretch_sak: 3000, base_kg_day: 4167, base_hours_day: 8.3, stretch_hours_day: 12.5, base_revenue_rp: 1000000000, base_margin40_rp: 400000000 },
  { month: 'Jun', base_sak: 2500, stretch_sak: 4000, base_kg_day: 5208, base_hours_day: 10.4, stretch_hours_day: 16.7, base_revenue_rp: 1250000000, base_margin40_rp: 500000000 },
  { month: 'Jul', base_sak: 2500, stretch_sak: 4000, base_kg_day: 5208, base_hours_day: 10.4, stretch_hours_day: 16.7, base_revenue_rp: 1250000000, base_margin40_rp: 500000000 },
  { month: 'Agu', base_sak: 2500, stretch_sak: 4000, base_kg_day: 5208, base_hours_day: 10.4, stretch_hours_day: 16.7, base_revenue_rp: 1250000000, base_margin40_rp: 500000000 },
  { month: 'Sep', base_sak: 3000, stretch_sak: 5000, base_kg_day: 6250, base_hours_day: 12.5, stretch_hours_day: 20.8, base_revenue_rp: 1500000000, base_margin40_rp: 600000000 },
  { month: 'Okt', base_sak: 3000, stretch_sak: 4500, base_kg_day: 6250, base_hours_day: 12.5, stretch_hours_day: 18.8, base_revenue_rp: 1500000000, base_margin40_rp: 600000000 },
  { month: 'Nov', base_sak: 3000, stretch_sak: 4500, base_kg_day: 6250, base_hours_day: 12.5, stretch_hours_day: 18.8, base_revenue_rp: 1500000000, base_margin40_rp: 600000000 },
  { month: 'Des', base_sak: 4000, stretch_sak: 5000, base_kg_day: 8333, base_hours_day: 16.7, stretch_hours_day: 20.8, base_revenue_rp: 2000000000, base_margin40_rp: 800000000 },
];

const MARGIN_ALLOCATION_2027 = [
  { pos: 'SAP (Sponsorship & Pengembangan KPG)', pct: 25, base_rp: 1325000000, stretch_rp: 1900000000 },
  { pos: 'Komunitas & Sosial Papua', pct: 5, base_rp: 265000000, stretch_rp: 380000000 },
  { pos: 'Re-investasi Bisnis Pakan', pct: 25, base_rp: 1325000000, stretch_rp: 1900000000 },
  { pos: 'Capex Mesin / Pelunasan Hutang', pct: 30, base_rp: 1590000000, stretch_rp: 2280000000 },
  { pos: 'Profit Share Tim & SDM OAP', pct: 15, base_rp: 795000000, stretch_rp: 1140000000 },
];

const SHIFT_3_SCHEDULE = {
  source: 'Skenario_3_Shift_dan_SOP_Break_Maintenance_v2 (Papan Tulis 24 Nov 2026)',
  power_constraint: 'PLN 7.700 VA (maksimal 1 mesin pelet RUN per shift)',
  wet_capacity_kg_hr: 70.0,
  run_hours_per_day: 12.0,
  mixer_batch_kg: 70.8,
  dry_yield_ratio: 0.95,
  wet_output_kg_day: 840,
  dry_output_kg_day: 798,
  sacks_50kg_day: 16.0,
  sacks_50kg_month_20d: 319,
  person_hours_per_sack50: 3.01,
  shifts: [
    { shift: 'Shift 1', start: '07:30', end: '11:30', hours: 4, machine_run: 'Mesin 1 (LET180B)', maintenance_break: 'Mesin 2*, Mesin 3*', full_sop_box: '-', crew: ['Gabriel', 'Jerry', 'Pit', 'Theo'] },
    { shift: 'Shift 2', start: '11:30', end: '15:30', hours: 4, machine_run: 'Mesin 2 (LET160B #1)', maintenance_break: 'Mesin 1, Mesin 3', full_sop_box: '★ Mesin 1', crew: ['Gabriel', 'Jerry', 'Pit', 'Theo'] },
    { shift: 'Jeda OFF', start: '15:30', end: '17:30', hours: 2, machine_run: '—', maintenance_break: 'Pendinginan & Istirahat Semua Mesin', full_sop_box: '-', crew: [] },
    { shift: 'Shift 3', start: '17:30', end: '21:30', hours: 4, machine_run: 'Mesin 3 (LET160B #2)', maintenance_break: 'Mesin 1, Mesin 2', full_sop_box: '★ Mesin 2', crew: ['Gabriel', 'Jerry', 'Pit', 'Theo'] },
    { shift: 'OFF Malam', start: '21:30', end: '07:30', hours: 10, machine_run: '—', maintenance_break: 'Istirahat Malam', full_sop_box: '★ Mesin 3', crew: [] },
  ],
  roller_sop_steps: [
    { step: '1', level: 'Level 1 · Mandiri', actor: 'Operator', action: 'Buka baut atas pada roller 3 dan 4', tools: 'Kunci/baut 6 & 8' },
    { step: '2', level: 'Level 1 · Mandiri', actor: 'Operator', action: 'Angkat wadah roller atas (besi)', tools: '—' },
    { step: '3a-c', level: 'Level 1 · Mandiri', actor: 'Operator', action: 'Bersihkan wadah besi, roller (3,4), dan lubang penyaring/die', tools: 'Bor 3 mm, palu, palu rivet' },
    { step: '4-6', level: 'Level 1 · Mandiri', actor: 'Operator', action: 'Jika macet: semprot WD-40 (3×), lap kering, uji putaran roller; jika masih macet → eskalasi Level 2', tools: 'WD-40, lap kering' },
    { step: '7-10', level: 'Level 2 · Teknisi/Dion', actor: 'Dion / Teknisi', action: 'Buka roller & ring kunci, semprot WD-40 sampai lancar, keringkan bearing (laher)', tools: 'Ring/kunci pas, WD-40, lap' },
    { step: '11-13', level: 'Level 2 · Teknisi/Dion', actor: 'Dion / Teknisi', action: 'Beri gemuk Cobra suhu tinggi, kunci kembali ring, ulangi untuk semua roller macet', tools: 'Gemuk Cobra, kunci pas' },
    { step: '14', level: 'Level 3 · Bengkel', actor: 'Bengkel Luar', action: 'Jika bearing rusak permanen: ganti bearing baru di bengkel & pasang ulang roller', tools: 'Bearing baru' },
  ],
};

const SHIPPING_LOGISTICS_RATES = [
  { vendor: 'PT Samudera Tama Putra', size: '40ft (400 sak)', tariff_rp: 70660000, tariff_ppn_rp: 78432600, transit_days: 5, service: 'Door-to-Door', cost_per_sack_rp: 196082 },
  { vendor: 'LTI Container', size: '20ft', tariff_rp: 26100000, tariff_ppn_rp: 28971000, transit_days: 10, service: 'CY-CY / D2D', cost_per_sack_rp: 130500 },
  { vendor: 'LTI Container', size: '40ft', tariff_rp: 36500000, tariff_ppn_rp: 40515000, transit_days: 10, service: 'CY-CY / D2D', cost_per_sack_rp: 91250 },
  { vendor: 'Raja Container', size: '20ft', tariff_rp: 26000000, tariff_ppn_rp: 28860000, transit_days: 10, service: 'D2D', cost_per_sack_rp: 130000 },
  { vendor: 'Raja Container', size: '40ft', tariff_rp: 35000000, tariff_ppn_rp: 38850000, transit_days: 10, service: 'D2D', cost_per_sack_rp: 87500 },
  { vendor: 'LSJ Logistic / Express', size: '20ft', tariff_rp: 25000000, tariff_ppn_rp: 27750000, transit_days: 9, service: 'D2D / CY-CY', cost_per_sack_rp: 125000 },
  { vendor: 'LSJ Logistic / Express', size: '40ft', tariff_rp: 35000000, tariff_ppn_rp: 38850000, transit_days: 9, service: 'D2D / CY-CY', cost_per_sack_rp: 87500 },
];

const MARKETING_SEGMENTS = [
  {
    code: 'P1 — Primer',
    target: 'Peternak Menengah Nabire Kota (30–60 ekor)',
    budget_month: 'Rp 15–30 juta/bln',
    pain: 'Stok CP/De Heus telat 1–3 minggu saat kapal terlambat; harga CP 552 mencapai Rp 615.000/sak 50 kg (+73% di atas Jawa).',
    value_prop: 'Pakan lokal bergizi 20–31% lebih hemat (Rp 8.000–9.000/kg), selalu ready di Wonorejo (30 menit dari Nabire), + pendampingan kandang.',
    proof: 'ADG K2 650 g/hr & PoC Alpha Grower 677 g/hr (melampaui standar 450 g/hr).',
  },
  {
    code: 'P2 — Sekunder',
    target: 'Peternak Kecil Kab. Nabire (5–20 ekor)',
    budget_month: 'Rp 600 rb–3 juta/bln',
    pain: 'Kemasan 50 kg terlalu berat modalnya; beli eceran di toko mahal & self-mix tidak konsisten.',
    value_prop: 'Satu-satunya pakan komplit kemasan 25 kg di Nabire — modal ringan, kualitas standar pabrik.',
    proof: 'Kemasan 25 kg (Rp 270.000) mudah diangkut motor & hemat modal harian.',
  },
  {
    code: 'P3 — Strategis',
    target: 'Kandang Internal KPG Wonorejo & Peternak Binaan (50+ ekor)',
    budget_month: 'Konsumsi in-house ~Rp 8–12 juta/bln',
    pain: 'Butuh bukti lapangan ADG/FCR nyata (PoC) untuk meyakinkan pasar Nabire.',
    value_prop: 'Living showcase PoC Marten — bukti transparan bobot babi & kesehatan ternak tanpa AGP.',
    proof: 'PoC Alpha Sep2026 Grower 58,5 kg & Finisher 117,2 kg (H-25).',
  },
  {
    code: 'P4 — Ekspansi 2027',
    target: 'Koridor Dogiyai, Paniai, Mimika, Wondama, Biak, Manokwari, Sorong',
    budget_month: 'Potensi Rp 20–65 juta+/bln per kabupaten',
    pain: 'Akses pakan pabrikan sangat mahal akibat ongkos angkut berganda dari Jawa.',
    value_prop: 'Pusat distribusi Papua Tengah — dekat, segar, bahan baku lokal Papua (Jagung Lagari/Wanggar + Ikan Wadio/Supiori + Wolffia Papua).',
    proof: 'Target ekspansi 2027: 2.000–5.000 sak/bulan (Base 26.500 sak/tahun).',
  },
];

const QMS_TRAINING_MODULES = [
  { code: 'MOD-01', title: 'Cara Menggunakan SOP, Form, dan Checklist', domain: 'Tata Kelola', target_role: 'Semua Staf' },
  { code: 'MOD-02', title: 'Keselamatan Kerja di Area Produksi (Safety Pass)', domain: 'K3', target_role: 'Semua Staf (Wajib)' },
  { code: 'MOD-03', title: 'Alur Produksi dari Order sampai Penyerahan', domain: 'Produksi', target_role: 'Operator & Admin' },
  { code: 'MOD-04', title: 'Standar Kerja Produksi (Dua Sesi & Air Panas)', domain: 'Produksi', target_role: 'Operator' },
  { code: 'MOD-05', title: 'Dasar Pengendalian Mutu & Titik Mutu Kritis (QC)', domain: 'Mutu', target_role: 'Operator & QC' },
  { code: 'MOD-06', title: 'Dasar Gudang, FIFO & Pengendalian Stok 32 Hari', domain: 'Gudang', target_role: 'Admin & Operator' },
  { code: 'MOD-07', title: '5R dan Kedisiplinan Area Kerja', domain: 'K3 & Budaya', target_role: 'Semua Staf' },
  { code: 'MOD-08', title: 'Dasar Perawatan Mesin & Eskalasi Roller Level 1–3', domain: 'Mesin', target_role: 'Operator & Teknisi' },
  { code: 'MOD-09', title: 'Penanganan Produk Tidak Sesuai (NCR), Rework & Scrap', domain: 'Mutu', target_role: 'Supervisor & PJ' },
  { code: 'MOD-10', title: 'Analisis Akar Masalah dan CAPA', domain: 'Mutu', target_role: 'Supervisor & PJ' },
  { code: 'MOD-11', title: 'Pelacakan Lot dan Riwayat Produk (+90 Hari)', domain: 'Mutu', target_role: 'Admin & Supervisor' },
  { code: 'MOD-12', title: 'Dasar Perencanaan Produksi dan Kapasitas', domain: 'Manajemen', target_role: 'PJ & Supervisor' },
  { code: 'MOD-13', title: 'Darurat, P3K, dan Pemulihan Pasca Gangguan', domain: 'K3', target_role: 'Semua Staf' },
  { code: 'MOD-14', title: 'Jadwal Kerja, 3-Shift, dan Pengendalian Target', domain: 'Produksi', target_role: 'Supervisor & PJ' },
  { code: 'MOD-15', title: 'Keselamatan Conveyor dan Kunci-Tanda (LOTO)', domain: 'K3 & Mesin', target_role: 'Operator & Teknisi' },
];

const CRITICAL_DATA_GAPS = [
  { id: 1, item: 'Harga satuan bahan baku terbaru (Jagung, Dedak, Tepung Ikan) berlaku Nov–Des 2026', pic: 'Theo & Shanti', folder: '04_Supply_Chain', status: 'Sebagian di ePabrik' },
  { id: 2, item: 'Porsi permintaan riil Starter / Grower / Finisher dari pelanggan Nabire', pic: 'Jidon', folder: '11_Marketing', status: 'Perlu Verifikasi' },
  { id: 3, item: 'Tagihan PLN riil (kWh/bulan) & jam menyala aktual pabrik', pic: 'Theo', folder: '20_Listrik', status: 'Belum Lengkap' },
  { id: 4, item: 'Penawaran harga Genset 11 kVA, Katrol Listrik, & analisis sewa vs beli', pic: 'Shanti & Theo', folder: '06_PR_KPG', status: 'Dalam Proses PR' },
  { id: 5, item: 'Kebijakan skala gaji & jenjang karier SDM OAP Mandiri', pic: 'Siska & Dion', folder: '08_SDM_SOP', status: 'Perlu Finalisasi' },
  { id: 6, item: 'Hasil uji demo mesin ROT190 dengan formula asli MARTEN (3 batch)', pic: 'Dion & Maksindo', folder: '03_Pabrik_Pakan', status: 'Syarat Sebelum PO' },
  { id: 7, item: 'Daftar pelanggan terkonfirmasi & komitmen pemesanan awal (Pre-Order 2027)', pic: 'Jidon', folder: '11_Marketing', status: 'Berjalan di CRM' },
  { id: 8, item: 'Hasil uji lab proksimat (CP, ME, Asam Amino) + Aflatoksin (Lab Undip/IPB)', pic: 'Dion', folder: '01_Formulasi', status: 'Prioritas Tinggi' },
];

/**
 * Kalkulator Landed Cost Supply Chain (Malang vs Lokal Nabire + Ikan Supiori)
 * Berdasarkan 04_Supply_Chain/Kalkulator_Landed_Cost_Jagung_Malang_Nabire_v1 & Rencana_Ikan_Supiori_v1
 */
function calculateLandedCost(input = {}) {
  const mode = input.mode || 'jagung_kontainer';
  if (mode === 'ikan_supiori') {
    const rawPrice = Number(input.raw_price_rp ?? 3000);
    const dryPrice = Number(input.dry_price_rp ?? 5000);
    const useDry = input.use_dry !== false;
    const volumeKg = Math.max(100, Number(input.volume_kg ?? 2000));
    const truckRent = Number(input.truck_rent_rp ?? 1000000);
    const seaFreightPerKg = Number(input.sea_freight_per_kg ?? 1800);
    const handlingTotal = Number(input.handling_rp ?? 950000);
    const shrinkPct = Number(input.shrink_pct ?? 5);
    const localBenchmark = Number(input.benchmark_makassar_rp ?? 11000);

    const buyUnit = useDry ? dryPrice : rawPrice * 3.2; // 3.2 kg ikan basah -> 1 kg kering
    const goodsCost = buyUnit * volumeKg;
    const trips = Math.ceil(volumeKg / 2000);
    const landLogistics = trips * truckRent;
    const seaLogistics = volumeKg * seaFreightPerKg;
    const totalLogistics = landLogistics + seaLogistics + handlingTotal;
    const netKg = volumeKg * (1 - shrinkPct / 100);
    const totalCost = goodsCost + totalLogistics;
    const landedPerKg = Math.round(totalCost / Math.max(1, netKg));
    const diffVsMakassar = localBenchmark - landedPerKg;

    return {
      mode: 'ikan_supiori',
      volume_kg: volumeKg,
      net_kg: Math.round(netKg),
      goods_cost_rp: Math.round(goodsCost),
      total_logistics_rp: Math.round(totalLogistics),
      total_cost_rp: Math.round(totalCost),
      landed_cost_per_kg: landedPerKg,
      benchmark_per_kg: localBenchmark,
      savings_per_kg: diffVsMakassar,
      savings_total_rp: Math.round(diffVsMakassar * netKg),
      verdict: diffVsMakassar >= 1000 ? 'LAYAK KUAT' : diffVsMakassar > 0 ? 'TIPIS / LAYAK' : 'TIDAK LAYAK',
    };
  }

  // Default: Jagung Kontainer 20ft Malang -> Surabaya -> Nabire -> Wonorejo
  const localPrice = Number(input.local_nabire_rp ?? 6000);
  const seaFreight = Number(input.sea_freight_rp ?? 11000000);
  const thcRp = Number(input.thc_rp ?? 1000000);
  const skktRp = Number(input.skkt_rp ?? 300000);
  const thresholdPct = Number(input.layak_threshold_pct ?? 10);

  // Skenario A: Tongkol -> Pipil sendiri
  const aWeight = Number(input.tongkol_kg ?? 13000);
  const aPrice = Number(input.tongkol_price_rp ?? 3400);
  const aGoods = aWeight * aPrice;
  const aLogistics = 2400000 + thcRp + skktRp + seaFreight + 650000;
  const aArrived = aWeight * 0.98;
  const aNetPipil = aArrived * 0.78;
  const aShellingCost = 1589952 + 894348 + 670761;
  const aTotal = aGoods + aLogistics + aShellingCost;
  const aLanded = Math.round(aTotal / aNetPipil);
  const aDiff = localPrice - aLanded;
  const aDiffPct = Math.round((aDiff / localPrice) * 1000) / 10;

  // Skenario B: Pipil langsung dari Malang
  const bWeight = Number(input.pipil_kg ?? 22000);
  const bPrice = Number(input.pipil_price_rp ?? 4700);
  const bGoods = bWeight * bPrice;
  const bLogistics = 3600000 + thcRp + skktRp + seaFreight + 880000;
  const bNetPipil = bWeight * 0.985;
  const bTotal = bGoods + bLogistics;
  const bLanded = Math.round(bTotal / bNetPipil);
  const bDiff = localPrice - bLanded;
  const bDiffPct = Math.round((bDiff / localPrice) * 1000) / 10;

  const verdictOf = (diffPct) => {
    if (diffPct >= thresholdPct) return 'LAYAK';
    if (diffPct > 0) return 'TIPIS';
    return 'TIDAK LAYAK';
  };

  return {
    mode: 'jagung_kontainer',
    local_benchmark_rp: localPrice,
    sea_freight_rp: seaFreight,
    scenario_a_tongkol: {
      label: 'A. Beli Tongkol → Pipil Sendiri di Nabire',
      buy_kg: aWeight,
      buy_price_rp: aPrice,
      net_pipil_kg: Math.round(aNetPipil),
      logistics_rp: aLogistics,
      shelling_rp: aShellingCost,
      total_cost_rp: Math.round(aTotal),
      landed_cost_per_kg: aLanded,
      diff_vs_local_rp: aDiff,
      diff_vs_local_pct: aDiffPct,
      savings_per_container_rp: Math.round(aDiff * aNetPipil),
      verdict: verdictOf(aDiffPct),
    },
    scenario_b_pipil: {
      label: 'B. Beli Pipil Kering Langsung di Malang',
      buy_kg: bWeight,
      buy_price_rp: bPrice,
      net_pipil_kg: Math.round(bNetPipil),
      logistics_rp: bLogistics,
      shelling_rp: 0,
      total_cost_rp: Math.round(bTotal),
      landed_cost_per_kg: bLanded,
      diff_vs_local_rp: bDiff,
      diff_vs_local_pct: bDiffPct,
      savings_per_container_rp: Math.round(bDiff * bNetPipil),
      verdict: verdictOf(bDiffPct),
    },
  };
}

/**
 * Kalkulator Estimasi Bobot Babi (LD-PB) & Rekomendasi Pakan Fase Gompertz (NRC 2012 / DanBred)
 * Berdasarkan 02_TDU_Ternak/PoC_Marten_v7 & 13_Analisis_Kinerja/Analisis Performa & Proyeksi Pakan Wonorejo v5
 */
function calculatePigWeightAndFeeding(input = {}) {
  const chestGirthCm = Number(input.chest_girth_cm ?? 92);
  const bodyLengthCm = Number(input.body_length_cm ?? 105);
  const ageDays = Number(input.age_days ?? 120);
  const measuredWeightKg = input.measured_weight_kg ? Number(input.measured_weight_kg) : null;

  // Rumus Winter/Modifikasi untuk babi: BB (kg) = (LD^2 * PB) / 11800 (cm -> kg)
  const estimatedWeightKg = Math.round(((chestGirthCm * chestGirthCm * bodyLengthCm) / 11800) * 10) / 10;
  const activeWeight = measuredWeightKg && measuredWeightKg > 0 ? measuredWeightKg : estimatedWeightKg;

  let phase = 'Starter';
  let feedType = 'MARTEN Starter (CP 18-19%)';
  let feedKgDay = 1.1;
  let targetAdgG = 450;

  if (activeWeight < 15) {
    phase = 'Prestarter';
    feedType = 'Prestarter / Creep Feed';
    feedKgDay = 0.65;
    targetAdgG = 320;
  } else if (activeWeight < 35) {
    phase = 'Starter';
    feedType = 'MARTEN Starter (setara BB2)';
    feedKgDay = Math.round((0.75 + ((activeWeight - 15) / 20) * 0.55) * 100) / 100;
    targetAdgG = 480;
  } else if (activeWeight < 70) {
    phase = 'Grower';
    feedType = 'MARTEN Grower (setara BB3)';
    feedKgDay = Math.round((1.5 + ((activeWeight - 35) / 35) * 0.9) * 100) / 100;
    targetAdgG = 680;
  } else if (activeWeight < 100) {
    phase = 'Finisher I';
    feedType = 'MARTEN Finisher (setara BB4)';
    feedKgDay = Math.round((2.5 + ((activeWeight - 70) / 30) * 0.8) * 100) / 100;
    targetAdgG = 850;
  } else {
    phase = 'Finisher II (Flat Cap NRC)';
    feedType = 'MARTEN Finisher (Flat Cap 3,50 kg/hr)';
    feedKgDay = 3.5;
    targetAdgG = 800;
  }

  const daysTo100Kg = activeWeight >= 100 ? 0 : Math.ceil(((100 - activeWeight) * 1000) / Math.max(300, targetAdgG));
  const estFeedTo100Kg = Math.round(daysTo100Kg * feedKgDay * 10) / 10;

  return {
    chest_girth_cm: chestGirthCm,
    body_length_cm: bodyLengthCm,
    age_days: ageDays,
    estimated_weight_kg: estimatedWeightKg,
    active_weight_kg: activeWeight,
    phase,
    recommended_feed: feedType,
    recommended_feed_kg_day: feedKgDay,
    target_adg_g_day: targetAdgG,
    days_to_100kg: daysTo100Kg,
    estimated_feed_needed_to_100kg: estFeedTo100Kg,
    flat_cap_rule: 'Batas maksimum 3,50 kg/ekor/hari pada bobot >100 kg (NRC 2012 & DanBred) untuk mencegah penimbunan lemak berlebih.',
  };
}

function getBusinessFrameworkSummary(db) {
  const dashboard = computeDashboard(db);
  const inventory = computeInventory(db, 'Grower');

  // 1. 23-Folder Knowledge Map with live counts from gdrive_files
  const driveRows = db
    .prepare(`
      SELECT subfolder_code, COUNT(*) AS cnt, MAX(modified_time) AS latest_mod
      FROM gdrive_files
      GROUP BY subfolder_code
    `)
    .all();
  const countMap = new Map(driveRows.map((r) => [r.subfolder_code, r]));

  const folderEcosystem = FOLDER_ECOSYSTEM_META.map((meta) => {
    const live = countMap.get(meta.code);
    return {
      ...meta,
      domain_bisnis: SUBFOLDER_DOMAIN_MAP[meta.code] || meta.title,
      file_count: live ? live.cnt : 0,
      latest_modified: live ? live.latest_mod : '',
      integrated: true,
    };
  });
  const totalIndexedFiles = db.prepare('SELECT COUNT(*) AS cnt FROM gdrive_files').get().cnt;

  // 2. QMS SOP v1.4, NCR/CAPA, Farm PoC, Risks, Vendors, Competitors
  const sops = db.prepare('SELECT * FROM qms_sop_registry ORDER BY sop_code ASC').all();
  const ncrs = db.prepare('SELECT * FROM qms_ncr_capa ORDER BY id DESC').all();
  const pocTrials = db.prepare('SELECT * FROM farm_poc_trials ORDER BY id ASC').all();
  const risks = db.prepare('SELECT * FROM business_risks ORDER BY score DESC, risk_no ASC').all();
  const vendors = db.prepare('SELECT * FROM strategic_vendors ORDER BY id ASC').all();
  const competitors = db.prepare('SELECT * FROM competitor_benchmarks ORDER BY id ASC').all();

  // 3. SDM OAP Pelepasan Bertahap Readiness (5 Jan - Mei 2027)
  const hrProfiles = db.prepare('SELECT * FROM hr_profiles WHERE active = 1 ORDER BY id ASC').all();
  const oapAutonomy = hrProfiles.map((p) => {
    const observableScore =
      (p.obs_log_same_day ? 1 : 0) +
      (p.obs_decision_authority ? 1 : 0) +
      (p.obs_proactive_report ? 1 : 0) +
      (p.obs_peer_coaching ? 1 : 0);
    const bmkAvg = Math.round(((p.bmk_bahasa || 70) + (p.bmk_matematika || 70) + (p.bmk_komputer || 68)) / 3);
    return {
      username: p.username,
      full_name: p.full_name,
      role_title: p.role_title,
      autonomy_stage: p.autonomy_stage || 'Dampingi',
      bmk_bahasa: p.bmk_bahasa ?? 72,
      bmk_matematika: p.bmk_matematika ?? 70,
      bmk_komputer: p.bmk_komputer ?? 68,
      bmk_avg: bmkAvg,
      obs_log_same_day: Boolean(p.obs_log_same_day),
      obs_decision_authority: Boolean(p.obs_decision_authority),
      obs_proactive_report: Boolean(p.obs_proactive_report),
      obs_peer_coaching: Boolean(p.obs_peer_coaching),
      observable_passed: observableScore,
      observable_total: 4,
      certified_operator: Boolean(p.certified_operator),
    };
  });

  const openNcrCount = ncrs.filter((n) => n.status !== 'Ditutup' && n.status !== 'Selesai').length;
  const highRiskCount = risks.filter((r) => r.score >= 16 && r.status !== 'Selesai').length;

  return {
    root_gdrive: {
      id: DEFAULT_GDRIVE_ROOT_FOLDER_ID,
      name: 'Proyek Marten - Pakan Babi KPG',
      url: `https://drive.google.com/drive/folders/${DEFAULT_GDRIVE_ROOT_FOLDER_ID}?usp=sharing`,
      subfolder_count: folderEcosystem.length,
      total_indexed_files: totalIndexedFiles,
    },
    executive_summary: {
      total_subfolders: folderEcosystem.length,
      total_indexed_files: totalIndexedFiles,
      total_sops_v14: sops.length,
      total_training_modules: QMS_TRAINING_MODULES.length,
      open_ncr_count: openNcrCount,
      poc_trials_count: pocTrials.length,
      high_risks_count: highRiskCount,
      strategic_vendors_count: vendors.length,
      current_monthly_capacity_sak50: SHIFT_3_SCHEDULE.sacks_50kg_month_20d,
      target_2027_base_sak50: 26500,
      target_2027_stretch_sak50: 38000,
      target_2027_base_revenue_rp: 13250000000,
      target_2027_base_margin40_rp: 5300000000,
      live_limiting_material: inventory.capacity_from_stock?.limiting_material || '—',
      live_limiting_days: inventory.capacity_from_stock?.shortest_coverage_days ?? 0,
      live_avg_yield_pct: dashboard.production?.valid_yield_pct ?? 0,
    },
    folder_ecosystem: folderEcosystem,
    projection_2027: {
      summary: {
        base_total_sak: 26500,
        stretch_total_sak: 38000,
        price_per_sak50_rp: 500000,
        base_revenue_rp: 13250000000,
        stretch_revenue_rp: 19000000000,
        base_margin_40_rp: 5300000000,
        stretch_margin_40_rp: 7600000000,
        real_gross_margin_per_sak_rp: 199820,
        invest_phase_1_2_nabire_rp: 246962000,
        headcount_dec_2027: 10,
        payroll_dec_2027_rp: 35000000,
        tambal_sulam_upper_sak: 409,
        tambal_sulam_lower_sak: 170,
        mar_2027_gap_multiplier_upper: 4.9,
        mar_2027_gap_multiplier_lower: 11.8,
      },
      monthly: PROJECTION_2027_MONTHLY,
      margin_allocation: MARGIN_ALLOCATION_2027,
    },
    shift_3_operations: SHIFT_3_SCHEDULE,
    supply_chain: {
      default_landed_cost: calculateLandedCost({ mode: 'jagung_kontainer' }),
      default_ikan_supiori: calculateLandedCost({ mode: 'ikan_supiori' }),
      shipping_rates: SHIPPING_LOGISTICS_RATES,
      vendors,
    },
    marketing_and_competitors: {
      segments: MARKETING_SEGMENTS,
      competitors,
    },
    farm_poc: {
      trials: pocTrials,
      default_weight_calc: calculatePigWeightAndFeeding({ chest_girth_cm: 92, body_length_cm: 105, age_days: 120 }),
    },
    qms: {
      version: 'v1.4 Terkendali',
      sops,
      ncrs,
      training_modules: QMS_TRAINING_MODULES,
    },
    risks,
    critical_data_gaps: CRITICAL_DATA_GAPS,
    oap_autonomy: {
      framework_name: 'Pelepasan Bertahap SDM OAP Mandiri (5 Jan – Mei 2027)',
      working_definition: 'Ditinggal sebulan, pekerjaan tetap berjalan benar.',
      stages: ['Dampingi (4–6 mgg)', 'Lepas Sebagian (4–6 mgg)', 'Lepas Penuh (Mei 2027)'],
      observable_criteria: [
        'Log terisi hari itu juga',
        'Keputusan diambil sesuai kewenangan',
        'Melapor sebelum diminta',
        'Mampu mengajari rekan',
      ],
      bmk_pillars: [
        { code: 'B', name: 'Bahasa', desc: 'Melapor dan berkomunikasi lengkap dengan data, tanpa asumsi.' },
        { code: 'M', name: 'Matematika', desc: 'Logika takaran formula, stok, hitungan hari cakupan.' },
        { code: 'K', name: 'Komputer', desc: 'Data dan prosedur terstruktur: mencatat, membaca, menjalankan SOP di ePabrik.' },
      ],
      staff: oapAutonomy,
    },
  };
}

module.exports = {
  FOLDER_ECOSYSTEM_META,
  PROJECTION_2027_MONTHLY,
  MARGIN_ALLOCATION_2027,
  SHIFT_3_SCHEDULE,
  SHIPPING_LOGISTICS_RATES,
  MARKETING_SEGMENTS,
  QMS_TRAINING_MODULES,
  CRITICAL_DATA_GAPS,
  calculateLandedCost,
  calculatePigWeightAndFeeding,
  getBusinessFrameworkSummary,
};
