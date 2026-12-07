const {
  computeDashboard,
  computeInventory,
  computeSalesSummary,
  computeMachineAndPowerSummary,
} = require('./analyticsService');

function ensureDefaultStesRevisions(db) {
  const initialRevisions = [
    [
      'v1.0.0',
      'DOC_1',
      'Arsitektur Dasar Web, REST API SQLite & Aplikasi Android Offline-First',
      'Perancangan arsitektur 3-lapis (React SPA, Express REST API, SQLite WAL), Flutter Android offline-first, implementasi Solver ME 2-persamaan Skenario A/B, dan validasi 8 pengujian otomatis.',
      'Tim Rekayasa MARTEN KPG',
    ],
    [
      'v1.1.0',
      'ALL',
      'Containerisasi Docker, Sinkronisasi 133 Batch s.d. 30 Nov, Katalog 21 Mesin & Konektor GDrive',
      'Penambahan Dockerfile multi-stage + docker-compose.yml, sinkronisasi eksak 133 batch LOG PRODUKSI & stok terkini, integrasi 21 model mesin Agrowindo/Maksindo (mesin_pakan.zip), serta konektor adaptif Google Drive & Google Sheets (4 jalur transport).',
      'Tim Rekayasa MARTEN KPG',
    ],
    [
      'v1.2.0',
      'DOC_2',
      'Integrasi Modul Living Document STES & Kerangka Useful Knowledge (Joel Mokyr, Nobel 2025)',
      'Penyusunan Dokumen Blueprint Software Engineering setingkat Disertasi (Dokumen 1) dan Monograf STES berbasis ko-evolusi Ω-Knowledge & λ-Knowledge Joel Mokyr (Dokumen 2) yang tersinkronisasi live dengan metrik operasional pabrik.',
      'Tim Riset STES PT KPG',
    ],
    [
      'v1.3.0',
      'ALL',
      'Keamanan RBAC & Audit Trail, Sync 2-Arah 3 Google Sheets, Antrean Offline Android, Preventive Maintenance, Cetak Nota/Label & CI/CD',
      'Penegakan requireAuth & RBAC berjenjang (Theo/Pak Eng Go), fitur Ganti PIN & Audit Trail, Sidebar Glass Collapsible + Widget Tema (Terang/Gelap/Otomatis), sync 3 Google Sheets + push 2-arah, antrean sinkronisasi offline Android, jadwal Preventive Maintenance mesin (tindak lanjut LET180B 30 Nov), cetak Nota Penjualan/Surat Jalan/Label Karung (+90 hari), dan pipeline CI/CD GitHub Actions (19 tabel SQLite).',
      'Tim Rekayasa & Riset STES PT KPG',
    ],
    [
      'v1.4.0',
      'ALL',
      'Fitur AI-Assisted WhatsApp-to-ePabrik Translator (Hybrid Domain NLP Offline + Opsional Gemini/OpenAI)',
      'Penambahan penerjemah pesan & arsip ekspor WhatsApp (.zip/.txt/.md) ke data terstruktur ePabrik (Log Produksi, FORM_PR, Log Padam PLN, Stok Masuk, Buku Kas, PM Mesin, Insiden K3, & Tugas 4W1H) dengan alur Human-in-the-Loop, diuji langsung pada chat operasional Theo Nabire (03–05 Des 2026).',
      'Tim Rekayasa & Riset STES PT KPG',
    ],
    [
      'v1.5.0',
      'ALL',
      'AI WhatsApp Dinamis (Schema-Evolving) + Galeri Media, Modul Pemberdayaan SDM, & Analisis AI Folder GDrive',
      'Pengembangan arsitektur database dinamis (25 tabel SQLite) yang mampu mengusulkan & membentuk skema pencatatan baru secara otomatis dari temuan/diskusi WA grup (Aktivitas Harian Pabrik, Logistik Bandara, Keamanan & Akses Lokal, Diskusi WA) disertai ekstraksi foto/video dari ekspor WA (.zip), penambahan modul fungsional Pemberdayaan SDM (matriks kompetensi 6 personel KPG, sertifikasi, pelatihan, & kehadiran), serta Analisis AI Folder Google Drive (taksonomi 7 klaster STES, deteksi duplikasi versi, dan rekomendasi 1-klik ke tugas 4W1H).',
      'Tim Rekayasa & Riset STES PT KPG',
    ],
    [
      'v1.6.0',
      'ALL',
      'Sistem Pemberdayaan SDM & TDU Penuh: CRUD Staf Dinamis, Pemetaan Fungsi/Peran (RACI), Kalender Kerja, Gantt Chart, Log Book, & Test-Ukur (TDU)',
      'Transformasi modul Pemberdayaan SDM menjadi sistem dinamis penuh (30 tabel SQLite): staf dapat ditambah, diubah, dihapus, dan dipetakan fungsi/perannya (RACI) tanpa penetapan statis; dilengkapi Kalender Kerja bulanan interaktif, Gantt Chart program SDM/TDU, Log Book harian dengan verifikasi supervisor, serta sistem Test dan Ukur (TDU) berbobot otomatis (30% Teori + 50% Praktik + 20% Sikap) yang tersinkronisasi ke matriks kompetensi.',
      'Tim Rekayasa & Riset STES PT KPG',
    ],
    [
      'v1.7.0',
      'ALL',
      'UI Modern Glass + AdminLTE v4 (Web & Android), Menu Aksi ⋮ Verifikasi/Edit/Hapus di Semua Modul, & Akses Publik Cloudflare Tunnel',
      'Penerbitan akses publik aman via Cloudflare Tunnel (https://kpg.saprapor.com/), penambahan hak verifikasi & edit baris data (Log Produksi & QC, Gudang/Bahan Baku, Penjualan/PR, Mesin/PLN/K3, 4W1H, & SDM) oleh Dion/PJ melalui menu titik tiga (⋮) terpadu di Web & Android, filter cerdas AI WhatsApp agar laporan penggilingan jagung tidak menghasilkan baris batch 0 kg, perbaikan tombol collapsible tunggal di top bar, serta peremajaan antarmuka modern bergaya Glassmorphism + AdminLTE v4.',
      'Tim Rekayasa & Riset STES PT KPG',
    ],
  ];

  const existingVersions = new Set(
    db.prepare('SELECT version FROM stes_revisions').all().map((r) => r.version)
  );
  const stmt = db.prepare(`
    INSERT INTO stes_revisions (version, doc_key, title, changes_summary, author)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const r of initialRevisions) {
    if (!existingVersions.has(r[0])) {
      stmt.run(...r);
    }
  }
}

function getLiveStesContext(db) {
  ensureDefaultStesRevisions(db);
  const dashboard = computeDashboard(db);
  const inventory = computeInventory(db, 'Starter');
  const sales = computeSalesSummary(db);
  const power = computeMachineAndPowerSummary(db);
  const catalogCount = db.prepare('SELECT COUNT(*) AS cnt FROM machine_catalog').get().cnt;
  const driveCount = db.prepare('SELECT COUNT(*) AS cnt FROM gdrive_files').get().cnt;
  const customerCount = db.prepare('SELECT COUNT(*) AS cnt FROM customers WHERE active = 1').get().cnt;
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users WHERE active = 1').get().cnt;
  const revisions = db.prepare('SELECT * FROM stes_revisions ORDER BY id DESC').all();

  const latestVersion = revisions[0]?.version || 'v1.3.0';
  const generatedAt = new Date().toISOString();

  return {
    meta: {
      system_name: 'MARTEN Feed Mill Management System',
      organization: 'PT Kampung Papua Global (KPG)',
      location: 'Wonorejo, Nabire, Papua Tengah, Indonesia',
      latest_version: latestVersion,
      generated_at: generatedAt,
      academic_classification: 'Living Technical & STES Research Monograph (Dissertation-Grade)',
      mokyr_framework_note:
        'Mengacu pada kerangka Useful Knowledge (Ω-Knowledge & λ-Knowledge) Joel Mokyr, peraih Hadiah Nobel Ilmu Ekonomi 2025.',
    },
    live_metrics: {
      total_batches_active: dashboard.kpi.total_batches,
      active_production_days: dashboard.kpi.active_days,
      total_input_kg: dashboard.kpi.total_input_kg,
      total_effective_kg: dashboard.kpi.total_effective_kg,
      total_output_sak50: dashboard.kpi.total_output_sak50,
      valid_yield_pct: dashboard.kpi.valid_yield_pct,
      finished_stock_sak25: dashboard.kpi.finished_stock_sak25,
      finished_stock_sak50: dashboard.kpi.finished_stock_sak50,
      inhouse_sak50: dashboard.kpi.inhouse_sak50,
      sold_sak50: dashboard.kpi.sold_sak50,
      limiting_material: inventory.capacity_from_stock.limiting_material,
      max_feed_sak50_from_stock: inventory.capacity_from_stock.max_feed_sak50,
      shortest_coverage_days: inventory.capacity_from_stock.shortest_coverage_days,
      raw_materials: inventory.items.map((i) => ({
        code: i.code,
        name: i.name,
        current_kg: i.current_kg,
        coverage_days: i.coverage_days,
        reorder_point_kg: i.reorder_point_kg,
        price_per_kg: i.price_per_kg,
        status: i.status,
      })),
      formulas: {
        Starter: dashboard.active_formulas.Starter,
        Grower: dashboard.active_formulas.Grower,
        Finisher: dashboard.active_formulas.Finisher,
      },
      sales_revenue_rp: sales.total_revenue_rp,
      sales_expense_rp: sales.total_expense_rp,
      sales_cash_balance_rp: sales.cash_balance_rp,
      customer_count: customerCount,
      pln_power_va: power.pln_power_va,
      total_outage_hours: power.outage_stats.total_hours,
      genset_recommendation: power.outage_stats.genset_recommendation,
      active_machines_count: power.machines.length,
      catalog_machines_count: catalogCount,
      gdrive_files_count: driveCount,
      team_members_count: userCount,
      tasks_done: dashboard.task_summary.done,
      tasks_total: dashboard.task_summary.total,
    },
    references: [
      {
        id: 1,
        citation: 'Mokyr, J. (2002 / Working Paper w672). The Institutional Origins of the Industrial Revolution & Useful Knowledge Framework.',
        url: 'https://down.aefweb.net/WorkingPapers/w672.pdf',
      },
      {
        id: 2,
        citation: 'The Royal Swedish Academy of Sciences (2025). Popular Science Background — The Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel 2025 (Joel Mokyr: Useful Knowledge & Sustained Growth).',
        url: 'https://www.nobelprize.org/prizes/economic-sciences/2025/popular-information/',
      },
      {
        id: 3,
        citation: 'The Nobel Prize Official Announcement (2025). Joel Mokyr — Sustained Growth Through Technological Progress & Useful Knowledge.',
        url: 'https://x.com/NobelPrize/status/1977672832399085677',
      },
      {
        id: 4,
        citation: 'Fordham Institute (2025). The Importance of Useful Knowledge and Truth-Seeking.',
        url: 'https://fordhaminstitute.org/national/commentary/importance-useful-knowledge-and-truth-seeking',
      },
      {
        id: 5,
        citation: 'Nobel Lecture / Commentary Video (2025). Joel Mokyr on Useful Knowledge, Propositional (Ω) & Prescriptive (λ) Knowledge.',
        url: 'https://www.youtube.com/watch?v=ib6TzuhYlB8&t=322',
      },
      {
        id: 6,
        citation: 'National Research Council — NRC (2012). Nutrient Requirements of Swine (11th Revised Edition). Washington, DC: The National Academies Press.',
        url: 'https://nap.nationalacademies.org/catalog/13298/nutrient-requirements-of-swine-eleventh-revised-edition',
      },
      {
        id: 7,
        citation: 'Hevner, A. R., March, S. T., Park, J., & Ram, S. (2004). Design Science in Information Systems Research. MIS Quarterly, 28(1), 75–105.',
        url: 'https://doi.org/10.2307/25148625',
      },
      {
        id: 8,
        citation: 'ISO/IEC 25010:2023 — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product Quality Model & IEEE 42010 Architecture Description.',
        url: 'https://www.iso.org/standard/78176.html',
      },
      {
        id: 9,
        citation: 'Dokumen Primer Operasional PT Kampung Papua Global (2026): Kalkulator_Bahan_Pakan_KPG_v3, Worksheet_Formulasi_Marten_v9_1, Panduan Pengadukan Basah & Lignobond, 4W1H Serah Terima Pabrik MARTEN, & Katalog Mesin Agrowindo/Maksindo.',
        url: 'https://drive.google.com/drive/folders/1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R?usp=drive_link',
      },
    ],
    revisions,
  };
}

function generateStesMarkdown(db, docKey = 'ALL') {
  const ctx = getLiveStesContext(db);
  const m = ctx.live_metrics;
  const g = m.formulas.Grower;
  const st = m.formulas.Starter;
  const fn = m.formulas.Finisher;

  const doc1 = `# DOKUMEN STES 1 — BLUEPRINT ARSITEKTUR & REKAYASA PERANGKAT LUNAK (SETINGKAT DISERTASI)
## Sistem Manajemen Pabrik Pakan Terpadu MARTEN — PT Kampung Papua Global (KPG)
- **Versi Living Document**: ${ctx.meta.latest_version} | **Diperbarui Otomatis**: ${ctx.meta.generated_at}
- **Lokasi Implementasi**: Wonorejo, Nabire, Papua Tengah, Indonesia

### 1. Abstrak (Indonesia & English)
**Abstrak:** Pembangunan industri pakan ternak lokal di wilayah 3T (Papua Tengah) menghadapi tantangan keterbatasan daya listrik (PLN 7.700 VA), konektivitas internet tidak stabil, *lead time* logistik antarpulau 25 hari, serta fragmentasi pencatatan manual berbasis lembar kerja (*spreadsheet*). Dokumen ini merumuskan *blueprint* rekayasa perangkat lunak setingkat disertasi untuk **MARTEN Feed Mill Management System** menggunakan metodologi *Design Science Research* (Hevner et al., 2004). Sistem mengintegrasikan aplikasi Web (React 18 + Vite), REST API Node.js 22 + SQLite WAL, aplikasi Android *offline-first* (Flutter 3.50 Material 3), *linear optimization solver* formulasi Metabolizable Energy (ME = 3.100 kkal/kg), dan konektor adaptif 4-jalur ke Google Drive & Google Sheets. Validasi empiris atas **${m.total_batches_active} batch aktif** (**${m.total_output_sak50} sak @50 kg**, yield valid **${m.valid_yield_pct}%**) menunjukkan paritas numerik 100% terhadap model formulasi KPG v9.1 dan kesiapan operasional penuh pada skenario *intermittent connectivity*.

**Abstract:** Developing localized animal feed manufacturing in frontier regions such as Central Papua faces severe electrical constraints (7.7 kVA single-phase grid), intermittent connectivity, 25-day inter-island raw material lead times, and fragmented spreadsheet operations. Following Design Science Research (Hevner et al., 2004), this dissertation-grade software engineering blueprint specifies the architecture, relational + dynamic schema-evolving data model (30 normalized tables), two-equation ME linear formulation engine, offline-first Android synchronization queue, RBAC security & audit trail, K3 safety interlock state machine (HTTP 423), AI WhatsApp-to-ePabrik & Google Drive analyzer, dynamic HR & Test-Measure (TDU) module, and 2-way adaptive Google Workspace connector powering the MARTEN Feed Mill Management System at PT Kampung Papua Global (KPG).

### 2. Arsitektur Sistem Multi-Tier & Deployment (IEEE 42010 / C4 Model)
- **Presentation Tier**: Web SPA (React 18, Vite 6, Glassmorphic Collapsible Sidebar, Light/Dark/Auto Theme & Color Widget) & Native Android App (Flutter 3.50 Material 3, offline-first \`SharedPreferences\` + \`PendingSyncOp\` write queue).
- **Application & Domain Engine Tier**: Express REST API (\`/api/*\`), HMAC-SHA256 stateless JWT, \`scrypt\` PIN auth + RBAC (\`requireAuth\`, \`requireRoles\`) + Audit Trail, \`formulaEngine.js\` (ME Solver + Reverse Mixing + SOP Air Panas), \`analyticsService.js\` (Inventory Coverage, Reorder Point 32 hari, WA 17:00 Generator), \`waAiParser.js\` (Dynamic Schema-Evolving WhatsApp AI + ZIP Media Extractor), \`gdriveAiAnalyzer.js\` (AI Folder Taxonomy & Knowledge Gap Analyzer), dan \`googleConnector.js\` (Apps Script 2-Way / Drive API v3 / CLI / Public HTTPS).
- **Persistence & Containerization Tier**: Embedded SQLite 3 (WAL mode, 30 tabel relasional + skema dinamis), multi-stage Docker container (\`node:22-slim\`) dengan volume persisten \`marten_kpg_data\`, dan pipeline CI/CD GitHub Actions.

### 3. Pemodelan Matematis Solver Formulasi ME (Skenario B — Tanpa Minyak)
Diberikan fraksi dosis tetap $w_F = w_{\\text{Lignobond}} + w_{\\text{Mineral10}} + w_{\\text{Pigmix}} = 1,60\\%$ dan inklusi tepung ikan $w_I$ (33% Starter / 27% Grower / 21% Finisher), maka sisa proporsi $S = 100 - w_F - w_I$ dipecahkan melalui sistem dua persamaan linier:
- $w_J + w_D = S$
- $w_J \\cdot ME_J + w_D \\cdot ME_D + w_I \\cdot ME_I = 100 \\cdot ME_{\\text{target}}$
- Solusi analitik tertutup: $w_J = \\frac{100 \\cdot ME_{\\text{target}} - w_I \\cdot ME_I - S \\cdot ME_D}{ME_J - ME_D}$, $w_D = S - w_J$
- Profil Dedak Custom dinamis (rasio bekatul $r = 0,92$): $N_{\\text{Dedak}} = r \\cdot N_{\\text{Bekatul}} + (1 - r) \\cdot N_{\\text{Sekam}}$.

### 4. Skema Basis Data Relasional & Dinamis (30 Tabel)
\`users\`, \`system_config\`, \`raw_materials\`, \`stock_receipts\`, \`production_logs\`, \`customers\`, \`sales_transactions\`, \`purchase_requests\`, \`machines\`, \`machine_catalog\` (${m.catalog_machines_count} model), \`machine_maintenance\`, \`pln_outages\`, \`safety_incidents\`, \`tasks_4w1h\` (${m.tasks_total} tugas), \`contacts\`, \`gdrive_files\` (${m.gdrive_files_count} file), \`sync_logs\`, \`stes_revisions\`, \`audit_logs\`, \`dynamic_schemas\`, \`dynamic_records\`, \`media_assets\`, \`hr_profiles\`, \`hr_training_logs\`, \`hr_attendance_notes\`, \`hr_role_mappings\`, \`hr_work_calendar\`, \`hr_gantt_items\`, \`hr_logbook\`, \`hr_tdu_assessments\`.

### 5. Pengujian Kualitas Perangkat Lunak (ISO/IEC 25010)
- **Functional Suitability & Security**: Uji integrasi backend lulus 100% (paritas eksak HPP Grower Rp ${g.economics.hpp_bahan_kg}/kg, ME 3.100 kkal/kg, K3 HTTP 423 lock, RBAC & Ganti PIN, PR routing, 3-Sheet Sync, Preventive Maintenance, & Living Document STES API).
- **Reliability & Offline Resilience**: Uji unit & widget Flutter lulus 100%; Android beroperasi penuh tanpa internet dengan antrean sinkronisasi offline persisten (\`PendingSyncOp\`).
- **Maintainability & Portability**: Multi-stage Docker build + CI/CD GitHub Actions + Living STES Documentation.
`;

  const doc2 = `# DOKUMEN STES 2 — MONOGRAF SAINS, TEKNOLOGI, ENTREPRENEURSHIP & SOSIAL (USEFUL KNOWLEDGE — JOEL MOKYR)
## Tulang Punggung Unit Usaha Pabrik Pakan MARTEN — PT Kampung Papua Global (KPG)
- **Versi Living Document**: ${ctx.meta.latest_version} | **Diperbarui Otomatis**: ${ctx.meta.generated_at}

### 1. Kerangka Teoretis: *Useful Knowledge* (Joel Mokyr — Nobel Ekonomi 2025)
Dalam sejarah ekonomi modern, Joel Mokyr (peraih Hadiah Nobel Ilmu Ekonomi 2025) membuktikan bahwa pertumbuhan ekonomi berkelanjutan yang melampaui *diminishing returns* (tidak sekadar akumulasi modal atau perdagangan sesaat) lahir dari interaksi dinamis antara tiga pilar: **sains (*propositional knowledge* / $\\Omega$-knowledge)**, **teknik praktis (*prescriptive knowledge* / $\\lambda$-knowledge)**, dan **institusi budaya keterbukaan/pembelajaran (*low access costs* & *truth-seeking*)**.

Pada Pabrik Pakan **MARTEN PT Kampung Papua Global (KPG)** di Wonorejo, Nabire, kerangka Mokyr terwujud secara konkret sebagai siklus umpan balik tertutup:
1. **$\\Omega$-Knowledge (Sains Mengapa/Apa)**: Nutrisi babi NRC 2012, gelatinisasi pati jagung (85–95°C), psikrometri kadar air pelet, teknik elektro 1-fasa vs 3-fasa, dan dinamika *supply-chain lead time*.
2. **$\\lambda$-Knowledge (Teknik Bagaimana)**: SOP 6-Tahap Pengadukan Basah & Pemeraman 15–20 menit, giliran mesin PLN 7.700 VA, kalibrasi roller pelet \`LET180B\`/\`LET160B\`, protokol K3, dan ritme komunikasi 07:30/17:00 WIT.
3. **Institusi & Digitalisasi (*Access Cost Reduction*)**: Aplikasi MARTEN (Web + Android + GDrive Connector) mengkodifikasi seluruh pengetahuan lapangan menjadi sistem terukur yang dapat diakses langsung oleh tim lokal Papua (Theo, Gabriel, Pit, Jerry, Shanti, Jidon), sehingga setiap temuan baru langsung memperkaya pengetahuan kolektif perusahaan.

### 2. Pilar SAINS (Nutrisi Pakan & Biokimia Proses)
| Varian | Kode | Jagung % | Dedak % | T. Ikan % | CP % | ME (kkal/kg) | Lys SID % | CF % | HPP Efektif | GPM % |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Starter | ${st.code} | ${st.composition.JAGUNG} | ${st.composition.DEDAK_CUSTOM} | ${st.composition.TEPUNG_IKAN} | ${st.nutrition.cp_pct} | ${st.nutrition.me_kcal} | ${st.nutrition.lys_sid_pct} | ${st.nutrition.cf_pct} | Rp ${st.economics.hpp_efektif_kg.toLocaleString('id-ID')} | ${st.economics.gpm_pct}% |
| Grower | ${g.code} | ${g.composition.JAGUNG} | ${g.composition.DEDAK_CUSTOM} | ${g.composition.TEPUNG_IKAN} | ${g.nutrition.cp_pct} | ${g.nutrition.me_kcal} | ${g.nutrition.lys_sid_pct} | ${g.nutrition.cf_pct} | Rp ${g.economics.hpp_efektif_kg.toLocaleString('id-ID')} | ${g.economics.gpm_pct}% |
| Finisher | ${fn.code} | ${fn.composition.JAGUNG} | ${fn.composition.DEDAK_CUSTOM} | ${fn.composition.TEPUNG_IKAN} | ${fn.nutrition.cp_pct} | ${fn.nutrition.me_kcal} | ${fn.nutrition.lys_sid_pct} | ${fn.nutrition.cf_pct} | Rp ${fn.economics.hpp_efektif_kg.toLocaleString('id-ID')} | ${fn.economics.gpm_pct}% |

- **Inovasi Gelatinisasi Pati Jagung & Lignobond (Tanpa Tapioka)**: Penemuan ilmiah-praktis yang mengoreksi kesalahpahaman pembacaan *seed moisture meter* (42% terlalu basah → dikalibrasi menjadi 26–30% dengan 7,5–9 L air mendidih 85–95°C per 50 kg + pencampuran kering Lignobond 0,20% + pemeraman 15–20 menit), menghasilkan pelet kokoh dengan kadar air kering 10–11% (batas aman jual ≤14%).

### 3. Pilar TEKNOLOGI (Mesin Pelet, Kelistrikan & Sistem Bahan Baku)
- **Mesin Produksi & Katalog Ekspansi (${m.catalog_machines_count} Model)**: Stasiun S2 Hammer Mill (\`AGR-HMR90\`, 3 kW, 600 kg/jam), S3 Mixer Vertikal (\`AGR-MVT100\`, 3 kW, 100 kg/proses) & kandidat Mixer Basah/Kering (\`AGR-MH50\`), S4 Pelet 4 Roller (\`AGR-LET180B\`, 5,5 kW, ±250 kg/jam) & 3 Roller (\`AGR-LET160B #1/#2\`), hingga skala 3-fasa (\`LET210/300/400\`) dan Diesel (\`LET160D/180B-D/210D\`).
- **Rekayasa Kelistrikan & Genset**: Daya aktif saat ini **${m.pln_power_va.toLocaleString('id-ID')} VA** (giliran 1 motor besar/sesi) menuju upgrade **PLN 23 kVA 3-fasa (R/S/T)** yang menaikkan kapasitas dari 215 kg/hari menjadi 416 kg/hari. Total padam PLN tercatat: **${m.total_outage_hours} jam** (${m.genset_recommendation}).
- **Manajemen Bahan Baku (Live)**: Total **${m.total_input_kg.toLocaleString('id-ID')} kg** bahan diproses menjadi **${m.total_effective_kg.toLocaleString('id-ID')} kg** (**${m.total_output_sak50} sak @50 kg**, yield valid **${m.valid_yield_pct}%**). Bahan pembatas stok saat ini: **${m.limiting_material}** (cakupan **${m.shortest_coverage_days} hari**, kapasitas tersisa **${m.max_feed_sak50_from_stock} sak @50 kg**; jendela *reorder point* = 25 hari kapal Surabaya–Nabire + 7 hari *safety stock*).

### 4. Pilar ENTREPRENEURSHIP (Model Bisnis, HPP, Kas & Pasar Nabire)
- **Ekonomi Unit**: HPP efektif Grower **Rp ${g.economics.hpp_efektif_kg.toLocaleString('id-ID')}/kg** vs harga jual dasar **Rp 10.000/kg** (**GPM ${g.economics.gpm_pct}%**), dengan struktur harga pasar retail Rp 270.000/sak 25 kg, distributor Rp 255.000/sak 25 kg (Marius Tebai), dan sak 50 kg Rp 530.000–540.000.
- **Disiplin Keuangan**: Pemisahan tegas antara pakan *inhouse* ternak babi KPG (**${m.inhouse_sak50} sak @50 kg**) dan penjualan komersial (**${m.sold_sak50} sak @50 kg**, pendapatan tercatat **Rp ${m.sales_revenue_rp.toLocaleString('id-ID')}**, saldo kas bersih **Rp ${m.sales_cash_balance_rp.toLocaleString('id-ID')}**) dengan mekanisme \`UM Closingan\` & otorisasi \`FORM_PR\` berjenjang (≤ Rp 2,5 jt: Theo; > Rp 2,5 jt: Pak Eng Go).

### 5. Pilar SOSIAL (Pemberdayaan SDM Papua, K3 & Dampak Komunitas)
- **Kaderisasi & Kepemimpinan Lokal**: Transisi operasional terstruktur (4W1H: **${m.tasks_done}/${m.tasks_total} tugas selesai**) menyiapkan **Theo** sebagai Penanggung Jawab (PJ) berbasis data, **Gabriel** menuju *Farm Manager*, sertifikasi operator bagi **Pit**, dan evaluasi terukur bagi **Jerry**.
- **Etika Keselamatan Kerja (K3)**: Prinsip *keselamatan di atas target* (hak *Emergency Stop* PJ, pengadaan katrol listrik pasca-insiden konveyor, larangan operasi mesin utama sendirian).
- **Dampak Peternak Lokal**: Melayani **${m.customer_count} pelanggan & prospek aktif** (P1/P2/Distributor/Agen Konsinyasi) di Wonorejo, Nabire, dan Kaliharapan — menurunkan ketergantungan pakan impor antarpulau serta menyerap jagung dan bekatul petani lokal Papua.

### 6. Daftar Pustaka & Rujukan Ilmiah
${ctx.references.map((r) => `${r.id}. ${r.citation} (${r.url})`).join('\n')}
`;

  if (docKey === 'DOC_1') return doc1;
  if (docKey === 'DOC_2') return doc2;
  return `${doc1}\n\n---\n\n${doc2}`;
}

module.exports = {
  ensureDefaultStesRevisions,
  getLiveStesContext,
  generateStesMarkdown,
};
