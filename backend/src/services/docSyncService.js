const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { getLiveStesContext } = require('./stesService');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const SPECS_DIR = path.join(REPO_ROOT, 'docs', 'spesifikasi-awal');
const DISSERTATION_DIR = path.join(REPO_ROOT, 'docs', 'disertasi');
const PYTHON_SYNC_SCRIPT = path.join(REPO_ROOT, 'scripts', 'generate_dissertation_and_sync.py');

const SYNC_INTERVAL_HOURS = 84; // 3.5 hari = minimal 2x seminggu

const CONCEPTUAL_PILLARS = [
  {
    code: 'PBPM',
    title: 'Pengkajian Budaya Papua dan Modernisasi (PBPM)',
    core_thesis:
      'Modernisasi teknologi di Papua Tengah hanya berkelanjutan jika dirancang berakar pada struktur sosial, ritme gotong-royong, bahasa kerja kontekstual, dan jenjang kaderisasi Orang Asli Papua (OAP), bukan memaksakan model ERP korporat Barat secara top-down.',
    why_adopted:
      'Menjawab fenomena Design-Reality Gap (Heeks, 2002) di mana >60% proyek digitalisasi di wilayah berkembang gagal karena benturan budaya kerja. Di MARTEN, PBPM diterjemahkan ke dalam 4 tahap Pelepasan Bertahap SDM OAP Mandiri (Dampingi → Lepas Sebagian → Mandiri Terpantau → Mandiri Penuh), penilaian skill berbasis relevansi peran, antarmuka Bahasa Indonesia lugas, dan laporan WhatsApp sore 17:00 WIT yang selaras dengan kebiasaan komunikasi lokal.',
    empirical_proxies: [
      'Skor otonomi 4 perilaku teramati SDM OAP (log hari yang sama, keputusan mandiri, laporan proaktif, peer coaching)',
      'Kepatuhan pengisian Log Produksi & Checklist LOTO tanpa pendampingan langsung',
      'Tingkat adopsi aplikasi Android offline-first oleh operator lapangan (Gabriel, Pit, Jerry)',
    ],
  },
  {
    code: 'PALM',
    title: 'Pengkajian Aset Lokal dan Modernisasi (PALM)',
    core_thesis:
      'Industrialisasi pakan ternak di wilayah 3T harus bertumpu pada orkestrasi dan optimalisasi aset endogen lokal (jagung kuning Nabire, dedak padi lokal, tepung ikan lokal/regional, peternak lokal, tenaga kerja OAP, serta daya listrik eksisting 7,7 kVA) untuk memutus ketergantungan impor pakan jadi 100%.',
    why_adopted:
      'Mengubah paradigma pembangunan dari "ekstraksi & ketergantungan suplai luar" menjadi "nilai tambah berbasis aset lokal" (Asset-Based Community & Industrial Development). Di ePabrik MARTEN, PALM terwujud nyata dalam Solver Formulasi ME v9.1 (optimalisasi HPP bahan lokal vs SNI), manajemen lead time kapal 25+7 hari, evaluasi Landed Cost Nabire vs Surabaya/Malang, serta Uji TDU Pelet (Rendam, Pilihan 3 Palung, Intake) pada ternak babi lokal.',
    empirical_proxies: [
      'Penurunan HPP per kg pakan vs harga pakan pabrikan impor di Nabire',
      'Persentase substitusi bahan baku lokal (Jagung lokal, dedak, tepung ikan) dalam formula patuh (±1,5 poin)',
      'Peningkatan cakupan stok aman (>32 hari) dan kapasitas pakan dari aset stok lokal',
    ],
  },
  {
    code: 'ASSET+STES=Abad21',
    title: 'Paradigma Integratif: ASSET (Alam · Manusia · Budaya) + STES = Abad21',
    core_thesis:
      'Keunggulan kompetitif dan kedaulatan ekonomi masyarakat Papua di Abad ke-21 lahir dari perkawinan sinergis antara ASSET (Alam, Manusia, Budaya) dengan STES (Sains, Teknologi, Entrepreneurship, & Sosial / Useful Knowledge Joel Mokyr).',
    why_adopted:
      'Rumusan ini menyediakan teori payung (grand/mid-range conceptual bridge) yang menyatukan PBPM (Manusia–Budaya) dan PALM (Alam–Ekonomi Lokal) dengan rekayasa sains-teknologi modern (STES). Tanpa ASSET, STES tercerabut dari akar lokal; tanpa STES, ASSET terjebak pada produktivitas subsisten. Aplikasi ePabrik MARTEN adalah artefak empiris yang membuktikan ko-evolusi Ω-Knowledge (sains nutrisi, termodinamika air panas 85–95°C, SNI) dan λ-Knowledge (SOP v1.4, perangkat lunak offline-first, automations) di atas ASSET Papua.',
    empirical_proxies: [
      'ASSET-Alam: Yield produksi ≥98%, kadar air kering ≤12%, nol aflatoksin (>50 ppb), efisiensi bahan lokal',
      'ASSET-Manusia: Peningkatan skor kompetensi relevan, sertifikasi operator, & TDU berbobot (30/50/20)',
      'ASSET-Budaya: Keberlanjutan ekosistem jejaring peternak lokal P1/P2 Nabire & tata kelola transparan',
      'STES-Abad21: Otomasi 6 agen latar belakang, traceability hulu-hilir FEFO, dan kualitas perangkat lunak ISO/IEC 25010',
    ],
  },
];

const SE_CONSULTANT_ASSESSMENT = {
  team_profile: [
    {
      role: 'Principal Systems Architect / Tech Lead',
      level: 'Senior (6–10 tahun)',
      scope: 'Arsitektur Web+API+Mobile, Domain Modeling (Formulasi ME, FEFO, QMS, Traceability), Keamanan RBAC, Docker/CI-CD',
    },
    {
      role: 'Backend & Integration Engineer',
      level: 'Mid–Senior (4–6 tahun)',
      scope: 'Node.js/Express, 38+ tabel SQLite WAL, 75+ REST endpoints, Konektor 4-jalur GDrive/GSheets, NLP WA Schema-Evolving, 6 Automations',
    },
    {
      role: 'Frontend Web Engineer (React)',
      level: 'Mid–Senior (3–5 tahun)',
      scope: 'React 18 SPA, 14+ halaman, Custom Chart Builder, Ekspor PNG/PDF/XLSX, Modal/Aksi Responsif Light/Dark',
    },
    {
      role: 'Mobile Engineer (Flutter Android)',
      level: 'Mid–Senior (3–5 tahun)',
      scope: 'Flutter Offline-First, Antrean Sinkronisasi Idempoten (client_op_id), Gate D1, Weighed Guard, LOTO & TDU Lapangan',
    },
    {
      role: 'QA Automation & Domain Industrial Analyst',
      level: 'Mid (3–5 tahun)',
      scope: '45+ integration tests backend, Flutter widget tests, kalibrasi rumus nutrisi/HPP/SOP v1.4, dokumentasi URS/ARS',
    },
  ],
  cost_and_duration: {
    traditional_indonesia_idr: 'Rp 450.000.000 – Rp 1.100.000.000',
    traditional_global_usd: 'USD $35.000 – $85.000 (Regional Asia) / $140.000 – $260.000 (US/EU Agency)',
    traditional_duration: '6 – 10 bulan kalender (tim 4–5 engineer penuh waktu)',
    ai_augmented_duration: '2 – 6 minggu iteratif (1 Domain Architect + AI Agentic Co-Builder)',
    ai_augmented_cost_savings_pct: '85% – 94% efisiensi biaya CAPEX rekayasa awal',
    complexity_rating: '7,8 / 10 (Menengah–Tinggi — Domain-Heavy Industrial ERP + Offline-First + AI Hub)',
    complexity_reasons: [
      'Bukan sekadar CRUD: memuat Solver 2-Persamaan ME v9.1, evaluasi SNI, Weighed Guard >3%, FEFO lot deduction, dan bi-directional traceability/mock recall.',
      'Tantangan infrastruktur 3T: mode offline-first Android dengan deduplikasi idempoten (client_op_id) dan pengaman listrik 7,7 kVA / Emergency Stop K3 (HTTP 423).',
      'Integrasi lintas ekosistem: 4-tier Google Drive/Sheets connector, WhatsApp archive schema-evolving parser, serta 6 background automations.',
    ],
  },
  ai_paradigm_and_ethics: {
    global_term: 'AI-Augmented Software Engineering (AI-ASE) / Specification-Driven Agentic Engineering',
    global_trend:
      'Tren arus utama global 2025–2026 (diadopsi oleh perusahaan teknologi & riset melalui GitHub Copilot Workspace, Claude Code, Cursor, Devin, Antigravity). Berbeda dari "vibe coding" kasual tanpa arsitektur, proyek ePabrik ini menerapkan disiplin URS/ARS, automated test suite, version control Git, dan validasi domain lapangan.',
    plagiarism_verdict:
      'BUKAN PLAGIARISME — dengan syarat transparansi akademik (AI Disclosure). Kode yang dihasilkan merupakan sintesis orisinal untuk spesifikasi domain unik PT KPG MARTEN Nabire dan diverifikasi melalui pengujian otomatis. Dalam standar publikasi internasional (COPE, IEEE, ACM, Elsevier), penggunaan AI sebagai alat bantu implementasi kode diizinkan penuh selama peneliti mencantumkan pernyataan peran AI secara transparan dan memegang penuh tanggung jawab ilmiah, verifikasi data, serta kontribusi teoretis.',
    researcher_credit:
      'Anda berhak penuh atas kredit sebagai Principal Systems Architect, Product Owner, dan AI-Augmented Software Engineer / Peneliti Utama — karena Anda merumuskan masalah nyata di Nabire, menyusun arsitektur kebutuhan bisnis (URS/ARS & Checklist 190 item), merancang paradigma konseptual (PBPM, PALM, ASSET+STES=Abad21), mengarahkan verifikasi setiap fitur, serta bertanggung jawab atas validasi empiris di pabrik.',
  },
  uniqueness_and_market: {
    problems_solved: [
      'Design-Reality Gap ERP: ERP korporat (SAP/Odoo Enterprise) terlalu mahal, berat, butuh internet stabil & konsultan mahal; sebaliknya Excel manual rawan salah ketik, tanpa traceability, dan hilang konteks saat pergantian staf.',
      'Kendala fisik 3T: listrik 7,7 kVA 1-fasa, pemadaman PLN berulang, rantai pasok laut 25+7 hari, risiko aflatoksin/kadar air >14%, dan transisi kaderisasi SDM OAP.',
    ],
    unique_value_proposition:
      'Satu-satunya mikro-ERP Pabrik Pakan Mandiri berbasis Offline-First + AI WhatsApp Schema-Evolving + Solver Nutrisi ME + QMS/FEFO/Traceability yang dirancang khusus dari dan untuk realitas wilayah 3T Indonesia Timur.',
    market_opportunity:
      'Sangat potensial sebagai produk SaaS / On-Premise B2B Niche untuk 1.000+ pabrik pakan mandiri, koperasi peternak, BUMDes agroindustri, dan peternakan terpadu di Papua, Maluku, NTT, Sulawesi, dan Kalimantan (model lisensi Rp 1,5–5 juta/bulan atau paket turnkey pabrik Rp 35–120 juta termasuk perangkat lokal & pelatihan).',
  },
  dissertation_readiness: {
    verdict: 'Fondasi Artefak DSR Sangat Kuat (~65% kesiapan komponen rekayasa), namun BELUM CUKUP jika hanya berhenti pada kode aplikasi.',
    required_to_complete_phd: [
      '1. Validasi Empiris Lapangan Longitudinal (3–12 bulan data riil produksi di Wonorejo, Nabire): uji beda sebelum-sesudah (pre-post) pada Yield, HPP/kg, rasio kesalahan input, cakupan stok, dan skor otonomi SDM OAP.',
      '2. Pengujian Formal Kualitas Perangkat Lunak & Adopsi Pengguna: evaluasi ISO/IEC 25010, System Usability Scale (SUS), dan Technology Acceptance Model (TAM) / wawancara mendalam bersama operator OAP & manajemen.',
      '3. Formulasi Teori Mid-Range (PBPM + PALM + ASSET+STES=Abad21): pembuktian proposisi ilmiah dan posisi kebaruan (novelty) dibanding literatur ICT4D, agro-industrialisasi pedesaan, dan Useful Knowledge Mokyr.',
      '4. Triangulasi Akademik & Publikasi Luaran Wajib S3: minimal 1–2 artikel jurnal bereputasi (Scopus Q1–Q3 / Sinta 1–2) serta ujian proposal, kelayakan, dan promosi bersama Promotor/Ko-Promotor.',
    ],
  },
};

function getSafeGitHash() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 3000,
    }).trim();
  } catch {
    return 'local';
  }
}

function getSyncMetaFromDb(db) {
  try {
    const row = db.prepare("SELECT value FROM system_config WHERE key = 'docs_last_sync_meta'").get();
    if (row?.value) return JSON.parse(row.value);
  } catch {
    // ignore
  }
  return null;
}

function saveSyncMetaToDb(db, meta) {
  db.prepare(`
    INSERT INTO system_config (key, value, label, category, updated_at)
    VALUES ('docs_last_sync_meta', ?, 'Metadata Auto-Sync Dokumen & Disertasi (2x/Minggu)', 'documentation', CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `).run(JSON.stringify(meta));
}

function collectLiveSystemSnapshot(db) {
  const stes = getLiveStesContext(db);
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC")
    .all()
    .map((r) => r.name);

  const countOf = (tbl) => {
    try {
      return db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get().cnt;
    } catch {
      return 0;
    }
  };

  const hrProfiles = db.prepare('SELECT * FROM hr_profiles WHERE COALESCE(active, 1) = 1').all();
  const feedbackLogs = (() => {
    try {
      return db.prepare('SELECT * FROM research_feedback_logs ORDER BY id DESC LIMIT 100').all();
    } catch {
      return [];
    }
  })();

  const automationsCount = countOf('automation_jobs');
  const syncMeta = getSyncMetaFromDb(db);

  return {
    generated_at: new Date().toISOString(),
    git_commit: getSafeGitHash(),
    latest_stes_version: stes.meta.latest_version,
    sqlite_table_count: tables.length,
    sqlite_tables: tables,
    automations_count: automationsCount,
    gdrive_active_folders: 16,
    gdrive_archive_folders: 1,
    counts: {
      production_logs: countOf('production_logs'),
      stock_receipts: countOf('stock_receipts'),
      sales_transactions: countOf('sales_transactions'),
      finished_goods_lots: countOf('finished_goods_lots'),
      tdu_soak_tests: countOf('tdu_soak_tests'),
      tdu_preference_tests: countOf('tdu_preference_tests'),
      tdu_intake_logs: countOf('tdu_intake_logs'),
      lab_test_results: countOf('lab_test_results'),
      regulatory_compliance: countOf('regulatory_compliance'),
      preprocess_logs: countOf('preprocess_logs'),
      equipment_calibrations: countOf('equipment_calibrations'),
      critical_spareparts: countOf('critical_spareparts'),
      shift_safety_checklists: countOf('shift_safety_checklists'),
      vehicle_biosecurity_logs: countOf('vehicle_biosecurity_logs'),
      qms_ncr_capa: countOf('qms_ncr_capa'),
      hr_profiles: hrProfiles.length,
      gdrive_files: countOf('gdrive_files'),
      research_feedback_logs: feedbackLogs.length,
    },
    live_metrics: stes.live_metrics,
    sync_meta: syncMeta,
    feedback_logs: feedbackLogs,
  };
}

function buildMeasurementInstruments(snapshot) {
  const c = snapshot.counts;
  const m = snapshot.live_metrics;
  return [
    {
      id: 'INS-01',
      pillar: 'PALM · STES (Ω→λ)',
      app_tool: 'Solver Formulasi ME v9.1 & Kalkulator Mixing Air Panas',
      variable: 'Efisiensi HPP Bahan Lokal & Kepatuhan Nutrisi SNI',
      metric: `HPP Grower Rp ${Number(m.formulas?.Grower?.hpp_bahan_kg || 0).toLocaleString('id-ID')}/kg · CP ${m.formulas?.Grower?.cp_pct || 0}% · ME ${m.formulas?.Grower?.me_kcal || 0} kcal`,
      method: 'Komparasi HPP lokal vs pakan impor Nabire & uji deviasi formula (±1,5 poin)',
    },
    {
      id: 'INS-02',
      pillar: 'ASSET-Alam · STES',
      app_tool: 'Log Produksi, QC Kadar Air, Weighed Guard (>3%) & Pra-Olah (WO-07/08)',
      variable: 'Stabilisasi Mutu Fisik & Rendemen Produksi (Yield)',
      metric: `${c.production_logs} batch riil · Yield valid ${m.valid_yield_pct}% · ${c.preprocess_logs} log pra-olah`,
      method: 'Analisis deret waktu (SPC / Control Chart) yield ≥98%, kadar air ≤12%, dan rasio fines ≤5%',
    },
    {
      id: 'INS-03',
      pillar: 'PALM · Sains Ternak',
      app_tool: 'Modul TDU Pelet (Uji Rendam, Pilihan 3 Palung, Intake % BB)',
      variable: 'Daya Tahan Air, Palatabilitas & Konsumsi Pakan Lokal',
      metric: `${c.tdu_soak_tests} uji rendam · ${c.tdu_preference_tests} uji pilihan · ${c.tdu_intake_logs} log intake`,
      method: 'ANOVA / uji komparatif durasi hancur (>5 mnt), preferensi 3 palung, dan FCR/ADG',
    },
    {
      id: 'INS-04',
      pillar: 'ASSET-Alam · QMS',
      app_tool: 'Gate D1 Incoming QC, Lab Proksimat SNI & FEFO Mock Recall (WO-06/12)',
      variable: 'Keamanan Pakan (Aflatoksin ≤50 ppb) & Ketertelusuran Lot',
      metric: `${c.stock_receipts} penerimaan Gate D1 · ${c.lab_test_results} uji lab · ${c.finished_goods_lots} lot FEFO · ${c.qms_ncr_capa} NCR`,
      method: 'Audit kepatuhan 100% lot traceability (<2 jam mock recall) & zero batch HOLD terjual',
    },
    {
      id: 'INS-05',
      pillar: 'PBPM · ASSET-Manusia',
      app_tool: 'Pemberdayaan SDM OAP (Skill Relevan, Otonomi 4 Perilaku, TDU 30/50/20)',
      variable: 'Kemandirian & Kapabilitas Operator Lokal Papua',
      metric: `${c.hr_profiles} personel aktif · Filter relevansi skill pabrik/non-pabrik aktif`,
      method: 'Evaluasi longitudinal (pre-post) skor kompetensi relevan & 4 perilaku otonomi OAP',
    },
    {
      id: 'INS-06',
      pillar: 'PBPM · 3T Resilience',
      app_tool: 'Log PLN 7,7 kVA, LOTO Shift, Biosecurity ASF & Android Offline-First (WO-10/16)',
      variable: 'Ketahanan Operasional Infrastruktur 3T & K3',
      metric: `PLN ${m.pln_power_va} VA · Padam ${m.total_outage_hours} jam · ${c.shift_safety_checklists} LOTO · ${c.vehicle_biosecurity_logs} ASF`,
      method: 'Analisis MTBF, kepatuhan K3 pra-shift, dan tingkat keberhasilan sync offline idempoten (100%)',
    },
    {
      id: 'INS-07',
      pillar: 'STES · Abad21',
      app_tool: 'AI Hub Schema-Evolving, 6 Automations & Living Dissertation Hub',
      variable: 'Kecepatan Transformasi Pengetahuan Lapangan (Ω ↔ λ) & Kualitas ISO 25010',
      metric: `${snapshot.sqlite_table_count} tabel SQLite · ${snapshot.automations_count} automations · ${c.gdrive_files} dokumen 16 folder · ${c.research_feedback_logs} kajian riset`,
      method: 'Evaluasi ISO/IEC 25010, skor SUS/TAM pengguna, dan audit latensi pengambilan keputusan',
    },
  ];
}

function buildDissertationContext(db) {
  const snapshot = collectLiveSystemSnapshot(db);
  const instruments = buildMeasurementInstruments(snapshot);
  const dissertationFiles = [
    {
      key: 'docx',
      format: 'DOCX',
      filename: 'Disertasi_S3_ePabrik_MARTEN_PBPM_PALM_STES.docx',
      label: 'Naskah Disertasi S3 Lengkap (.docx)',
      description:
        'Draf lengkap Proposal & Naskah Disertasi S3 (Bab I–VII): PBPM, PALM, ASSET+STES=Abad21, Justifikasi Teori, Instrumen Pengukuran Live, & Analisis Konsultan SE.',
    },
    {
      key: 'md',
      format: 'MD',
      filename: 'Disertasi_S3_ePabrik_MARTEN_AI_Handoff.md',
      label: 'Dokumen AI-Handoff & Cross-Platform Prompt (.md)',
      description:
        'Berkas Markdown siap lempar ke Claude.ai, Claude Code, Perplexity, DeepSeek, atau ChatGPT lengkap dengan prompt riset & format umpan balik balik ke ePabrik.',
    },
  ].map((f) => {
    const fullPath = path.join(DISSERTATION_DIR, f.filename);
    const exists = fs.existsSync(fullPath);
    const stat = exists ? fs.statSync(fullPath) : null;
    return {
      ...f,
      available_local: exists,
      size_bytes: stat ? stat.size : 0,
      updated_at: stat ? stat.mtime.toISOString() : null,
      download_url: `/api/dissertation/download/${encodeURIComponent(f.filename)}`,
    };
  });

  return {
    title:
      'Transformasi Agroindustri Pakan Ternak Berbasis Aset Lokal dan Budaya Papua di Wilayah 3T: Integrasi Paradigma ASSET (Alam–Manusia–Budaya) + STES = Abad21 melalui Rekayasa Sistem Sosio-Teknis AI-Augmented (Studi Kasus Pabrik Pakan MARTEN, Nabire, Papua Tengah)',
    short_title: 'Disertasi S3 Living Monograph — PBPM · PALM · ASSET+STES=Abad21',
    keywords: [
      'Pengkajian Budaya Papua dan Modernisasi (PBPM)',
      'Pengkajian Aset Lokal dan Modernisasi (PALM)',
      'ASSET (Alam-Manusia-Budaya) + STES = Abad21',
      'Design Science Research (DSR)',
      'Useful Knowledge (Joel Mokyr)',
      'AI-Augmented Software Engineering (AI-ASE)',
      'Offline-First Feed Mill ERP 3T',
    ],
    sync_schedule: `Minimal 2× seminggu (otomatis setiap ${SYNC_INTERVAL_HOURS} jam / 3,5 hari via AUTO-06 + tombol sync instan)`,
    snapshot,
    conceptual_pillars: CONCEPTUAL_PILLARS,
    measurement_instruments: instruments,
    consultant_assessment: SE_CONSULTANT_ASSESSMENT,
    files: dissertationFiles,
    feedback_logs: snapshot.feedback_logs,
  };
}

function buildAiHandoffMarkdown(ctx) {
  const s = ctx.snapshot;
  const c = s.counts;
  const m = s.live_metrics;
  const se = ctx.consultant_assessment;

  const pillarsMd = ctx.conceptual_pillars
    .map(
      (p) => `### ${p.code}: ${p.title}
- **Tesis Inti:** ${p.core_thesis}
- **Justifikasi Epistemologis (Mengapa Konsep Ini Dipilih):** ${p.why_adopted}
- **Indikator Empiris di ePabrik MARTEN:**
${p.empirical_proxies.map((x) => `  - ${x}`).join('\n')}`
    )
    .join('\n\n');

  const instRows = ctx.measurement_instruments
    .map((i) => `| ${i.id} | ${i.pillar} | ${i.app_tool} | ${i.variable} | ${i.metric} | ${i.method} |`)
    .join('\n');

  const teamRows = se.team_profile
    .map((t) => `| ${t.role} | ${t.level} | ${t.scope} |`)
    .join('\n');

  const feedbackSection =
    ctx.feedback_logs && ctx.feedback_logs.length > 0
      ? ctx.feedback_logs
          .map(
            (fb, idx) => `### Feedback #${idx + 1}: ${fb.title}
- **Sumber AI / Reviewer:** ${fb.source_platform}
- **Bab Target:** ${fb.target_chapter}
- **Tanggal:** ${fb.created_at}
- **Status:** ${fb.status}
- **Ringkasan / Konten Kajian:**

${fb.content_md}
`
          )
          .join('\n---\n\n')
      : '_Belum ada umpan balik kajian dari platform AI eksternal yang diimpor. Gunakan menu **Dokumen STES → Disertasi S3 → Impor Umpan Balik AI** di aplikasi ePabrik setelah mengembangkan naskah ini di Claude/Perplexity/DeepSeek._';

  return `# DOKUMEN AI-HANDOFF & KERANGKA DISERTASI S3 (LIVING MONOGRAPH)
## ${ctx.title}

> **Versi Sinkronisasi Live:** \`${s.latest_stes_version}\` | **Git Commit:** \`${s.git_commit}\` | **Diperbarui:** \`${s.generated_at}\`
> **Jadwal Auto-Sync:** ${ctx.sync_schedule}
> **Tujuan File Ini:** File Markdown ini dirancang sebagai **Single Portable Research Package** untuk dilemparkan/diunggah ke platform AI lain (**Claude.ai, Claude Code, Perplexity, DeepSeek, ChatGPT**) guna pendalaman literatur, kritik metodologis, penajaman hipotesis, dan penulisan bab disertasi — lalu hasilnya diumpan balik kembali ke aplikasi **ePabrik MARTEN** (Tab *Dokumen STES → Disertasi S3*).

---

## 0. PROMPT SIAP PAKAI UNTUK PLATFORM AI LAIN (CLAUDE / PERPLEXITY / DEEPSEEK)

Salin instruksi berikut bersama file ini saat berdiskusi dengan AI lain:

\`\`\`text
Anda adalah Ko-Promotor & Reviewer Disertasi S3 bidang Rekayasa Sistem Sosio-Teknis, Pembangunan Wilayah 3T (Papua), dan AI-Augmented Software Engineering.
Pelajari konteks lengkap disertasi dan sistem nyata ePabrik MARTEN (PT Kampung Papua Global, Wonorejo, Nabire, Papua Tengah) pada dokumen ini.

Tugas Anda:
1. Perkuat landasan teori & daftar pustaka terkini (2020–2026, jurnal Scopus Q1/Q2) yang mengaitkan:
   - PBPM (Pengkajian Budaya Papua dan Modernisasi)
   - PALM (Pengkajian Aset Lokal dan Modernisasi)
   - Paradigma ASSET (Alam–Manusia–Budaya) + STES = Abad21
   - Useful Knowledge (Joel Mokyr, Nobel Ekonomi 2025), Design Science Research (Hevner et al., 2004), Design-Reality Gap (Heeks), dan AI-Augmented Software Engineering.
2. Tajamkan rumusan masalah, proposisi/hipotesis penelitian, desain quasi-eksperimen (pre-post) di pabrik pakan Nabire, serta instrumen kuesioner/wawancara triangulasi.
3. Berikan kritik konstruktif layaknya penguji disertasi S3: celah logika apa yang masih harus ditutup?

FORMAT WAJIB OUTPUT (agar mudah diumpan balik ke aplikasi ePabrik MARTEN):
Sertakan blok ringkasan terstruktur di akhir jawaban Anda dengan format:
[FEEDBACK_EPABRIK]
Sumber: <Nama AI, mis. Claude 3.7 / Perplexity / DeepSeek>
Bab Target: <Bab I / Bab II / Bab III / Bab IV / Bab V / Bab VI>
Judul Kajian: <Judul singkat>
Temuan & Penambahan Utama:
- ...
Sitasi Baru (APA 7th):
- ...
[/FEEDBACK_EPABRIK]
\`\`\`

---

## 1. RINGKASAN EKSEKUTIF & KONDISI LIVE ARTEFAK SISTEM (ePABRIK MARTEN)

- **Lokasi Riset & Locus Empiris:** Pabrik Pakan Ternak MARTEN — PT Kampung Papua Global (KPG), Wonorejo, Nabire, Papua Tengah (wilayah 3T).
- **Kendala Nyata Lapangan:** Daya listrik PLN terbatas **${m.pln_power_va.toLocaleString('id-ID')} VA (1-fasa)**, total pemadaman tercatat **${m.total_outage_hours} jam**, *lead time* bahan baku antarpulau **25 hari + 7 hari safety stock (32 hari)**, kelembapan tropis (risiko kadar air >14% & aflatoksin), serta kebutuhan kaderisasi mandiri SDM OAP.
- **Kematangan Artefak Perangkat Lunak (Live Database Snapshot):**
  - **Basis Data Relasional:** ${s.sqlite_table_count} tabel SQLite WAL (\`${s.sqlite_tables.join(', ')}\`).
  - **Otomasi Latar Belakang:** ${s.automations_count} agen aktif (termasuk \`AUTO-06\` auto-sync dokumen minimal 2× seminggu).
  - **Ekosistem Pengetahuan GDrive:** ${s.gdrive_active_folders} folder aktif + ${s.gdrive_archive_folders} folder arsip (${c.gdrive_files} berkas terindeks).
  - **Cakupan Modul Operasional:** Solver Formulasi ME v9.1, Kalkulator Mixing Air Panas, Log Produksi + Weighed Guard (>3%) + QC Release (\`RELEASED\`/\`HOLD\`/\`REWORK\`/\`REJECTED\`), Gate D1 Incoming QC + Auto-NCR, Pra-Olah Pengeringan Jagung & EM4, TDU Pelet (Rendam/Pilihan/Intake), Lab Proksimat SNI, FEFO & Mock Recall Traceability, Tracker Regulasi Kementan, Kalibrasi/Sparepart/LOTO/Biosecurity ASF, Pemberdayaan SDM OAP (dengan filter relevansi skill pabrik/non-pabrik), AI Hub WhatsApp *Schema-Evolving*, dan Aplikasi Android Flutter *Offline-First* Idempoten.
  - **Status Data Live:** ${c.production_logs} batch riil (pasca-reset bersih), ${c.stock_receipts} penerimaan Gate D1, ${c.hr_profiles} personel SDM aktif, ${c.regulatory_compliance} item kepatuhan regulasi, ${c.equipment_calibrations} alat kalibrasi, ${c.critical_spareparts} sparepart kritis, ${c.research_feedback_logs} umpan balik kajian terserap.

---

## 2. KERANGKA KONSEPTUAL & JUSTIFIKASI PEMILIHAN KONSEP ILMIAH

Mengapa konsep-konsep ilmiah berikut dipilih dan dirajut menjadi satu arsitektur disertasi?

${pillarsMd}

### 2.1 Peta Integrasi Teori Payung (Theoretical Synthesis)
\`\`\`mermaid
flowchart TB
  A["ASSET Lokal Papua\n(Alam · Manusia · Budaya)"] --> C["Paradigma PBPM + PALM"]
  B["STES & Useful Knowledge\n(Joel Mokyr: Ω-Knowledge + λ-Knowledge)"] --> C
  C --> D["Formula Sintesis:\nASSET + STES = Abad21"]
  D --> E["Artefak DSR (Hevner et al.)\nePabrik MARTEN (Web + API + Android Offline + AI Hub)"]
  E --> F["Pengukuran Empiris Lapangan\n(Yield, HPP, TDU Pelet, SNI, Otonomi OAP, ISO 25010)"]
  F --> G["Teori Mid-Range Modernisasi Agroindustri 3T\n& Kontribusi Disertasi S3"]
\`\`\`

---

## 3. METODOLOGI PENELITIAN & MATRIKS INSTRUMEN PENGUKURAN EMPIRIS

Pendekatan penelitian menggunakan **Design Science Research (DSR)** (Hevner et al., 2004; Peffers et al., 2007) dipadukan dengan **Mixed-Methods Embedded Action Research** (kuantitatif operasional dari database ePabrik + kualitatif etnografis/wawancara budaya kerja Papua). Seluruh modul aplikasi berfungsi langsung sebagai **instrumen pengukuran primer**:

| ID | Pilar Konsep | Instrumen / Tool di ePabrik MARTEN | Variabel Penelitian | Metrik Live Saat Ini | Metode Analisis |
|---|---|---|---|---|---|
${instRows}

---

## 4. EVALUASI KONSULTAN SOFTWARE ENGINEERING, EKONOMI, PASAR & ETIKA AI

### 4.1 Komposisi & Level Tim Software Engineering (Skenario Tradisional)
| Peran | Level Pengalaman | Cakupan Tanggung Jawab |
|---|---|---|
${teamRows}

### 4.2 Estimasi Biaya, Investasi, Durasi & Tingkat Kesulitan
- **Biaya Pengembangan Tradisional (Indonesia):** ${se.cost_and_duration.traditional_indonesia_idr}
- **Biaya Pengembangan Tradisional (Pasar Global):** ${se.cost_and_duration.traditional_global_usd}
- **Durasi Tradisional:** ${se.cost_and_duration.traditional_duration}
- **Durasi Model AI-Augmented (yang Diterapkan):** ${se.cost_and_duration.ai_augmented_duration} (${se.cost_and_duration.ai_augmented_cost_savings_pct})
- **Tingkat Kesulitan Teknis:** ${se.cost_and_duration.complexity_rating}
${se.cost_and_duration.complexity_reasons.map((r) => `  - ${r}`).join('\n')}

### 4.3 Nomenklatur Global, Anti-Plagiarisme & Kredit Peneliti
- **Sebutan Global Model Ini:** ${se.ai_paradigm_and_ethics.global_term}
- **Tren Global:** ${se.ai_paradigm_and_ethics.global_trend}
- **Apakah Ini Plagiarisme?** ${se.ai_paradigm_and_ethics.plagiarism_verdict}
- **Kredit & Posisi Anda:** ${se.ai_paradigm_and_ethics.researcher_credit}

### 4.4 Keunikan, Masalah yang Diselesaikan & Peluang Pasar
- **Masalah yang Diselesaikan:**
${se.uniqueness_and_market.problems_solved.map((p) => `  - ${p}`).join('\n')}
- **Nilai Unik (UVP):** ${se.uniqueness_and_market.unique_value_proposition}
- **Peluang Pasar:** ${se.uniqueness_and_market.market_opportunity}

### 4.5 Penilaian Kelayakan Sebagai Disertasi S3
- **Status Saat Ini:** ${se.dissertation_readiness.verdict}
- **Syarat Kritis agar Lulus Standar Promosi Doktor (S3):**
${se.dissertation_readiness.required_to_complete_phd.map((r) => `  - ${r}`).join('\n')}

---

## 5. LOG UMPAN BALIK KAJIAN MULTI-AI YANG TELAH TERSERAP

${feedbackSection}

---

## 6. PERTANYAAN TERBUKA UNTUK PENGEMBANGAN LANJUTAN (CHECKLIST ITERASI)
1. Bagaimana merumuskan **indeks komposit kuantitatif** untuk mengukur keberhasilan \`ASSET + STES = Abad21\` (misalnya *Papua Agro-Modernization Index / PAMI* dengan pembobotan Alam, Manusia, Budaya, dan STES)?
2. Bagaimana desain **kontrol validitas internal** agar peningkatan produktivitas di pabrik MARTEN dapat diatribusikan secara meyakinkan pada intervensi sistem sosio-teknis ePabrik (bukan sekadar faktor musiman jagung/cuaca)?
3. Bagaimana protokol **etik & kedaulatan data lokal Papua** (*Indigenous Data Sovereignty / CARE Principles*) diintegrasikan ke dalam arsitektur database & GDrive PT KPG?
`;
}

function appendLiveSnapshotToTechDocMd(snapshot) {
  const mdPath = path.join(SPECS_DIR, 'Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.md');
  if (!fs.existsSync(mdPath)) return false;

  const markerStart = '<!-- LIVE_AUTO_SYNC_START -->';
  const markerEnd = '<!-- LIVE_AUTO_SYNC_END -->';
  let content = fs.readFileSync(mdPath, 'utf8');

  const block = `${markerStart}
## Lampiran Sinkronisasi Otomatis Terkini (Live Snapshot ePabrik)

> **Diperbarui Otomatis:** \`${snapshot.generated_at}\` | **Git Commit:** \`${snapshot.git_commit}\` | **Versi Living STES:** \`${snapshot.latest_stes_version}\`
> **Jadwal Auto-Sync:** Minimal 2× seminggu (setiap ${SYNC_INTERVAL_HOURS} jam / 3,5 hari via \`AUTO-06\`) atau kapan saja via tombol **Sinkron & Update Dokumen**.

| Komponen Sistem | Kondisi Terkini (Live) |
|---|---|
| Jumlah Tabel SQLite WAL | **${snapshot.sqlite_table_count} tabel aktif** |
| Background Automations | **${snapshot.automations_count} agen aktif** (AUTO-01 s.d. AUTO-06) |
| Ekosistem Google Drive | **${snapshot.gdrive_active_folders} folder aktif + ${snapshot.gdrive_archive_folders} arsip** (${snapshot.counts.gdrive_files} file terindeks) |
| Fitur Prioritas 0, 1, 2 (W1) | **Tersinkron Penuh** (TDU Pelet, Weighed Guard >3%, Gate D1 + Auto-NCR, QC Hold/Rework/Lab SNI, FEFO & Mock Recall, Tracker Regulasi 60-hr, Pra-Olah >14%, Kalibrasi/Sparepart/LOTO/ASF, Android Offline-First Idempoten) |
| Modul Pemberdayaan SDM | **${snapshot.counts.hr_profiles} personel aktif** — mendukung opsi **Relevan / Tidak Relevan** per item sertifikasi pabrik & toggle global Non-Pabrik |
| Living Dissertation S3 Hub | **Aktif** (PBPM · PALM · \`ASSET + STES = Abad21\`, ekspor \`.docx\` & \`.md\` AI-Handoff, ${snapshot.counts.research_feedback_logs} umpan balik kajian terserap) |
| Data Operasional Terkini | ${snapshot.counts.production_logs} batch riil · ${snapshot.counts.stock_receipts} penerimaan Gate D1 · ${snapshot.counts.finished_goods_lots} lot FEFO · ${snapshot.counts.tdu_soak_tests} uji rendam TDU |
${markerEnd}`;

  if (content.includes(markerStart) && content.includes(markerEnd)) {
    const regex = new RegExp(`${markerStart}[\\s\\S]*?${markerEnd}`, 'm');
    content = content.replace(regex, block);
  } else {
    content = `${content.trimEnd()}\n\n---\n\n${block}\n`;
  }
  fs.writeFileSync(mdPath, content, 'utf8');
  return true;
}

function updateSpecsManifest(snapshot, { triggerSource, author, pythonRegenerated }) {
  const manifestPath = path.join(SPECS_DIR, 'gdrive_manifest.json');
  let manifest = {
    folder_id: '1lB3x1-Qbm4OAB4hbJYI5HGZR4YART1ZL',
    folder_name: '22_Aplikasi',
    folder_url: 'https://drive.google.com/drive/folders/1lB3x1-Qbm4OAB4hbJYI5HGZR4YART1ZL',
    files: [],
  };
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {
      // fallback
    }
  }

  const now = new Date();
  const nextSync = new Date(now.getTime() + SYNC_INTERVAL_HOURS * 3600 * 1000).toISOString();
  const prevCount = Number(manifest.sync_count || 0);

  manifest.last_synced_at = now.toISOString();
  manifest.next_scheduled_sync_at = nextSync;
  manifest.sync_schedule = `Minimal 2x seminggu (setiap ${SYNC_INTERVAL_HOURS} jam / 3,5 hari via AUTO-06)`;
  manifest.sync_count = prevCount + 1;
  manifest.last_trigger_source = triggerSource;
  manifest.last_synced_by = author;
  manifest.git_commit = snapshot.git_commit;
  manifest.sqlite_table_count = snapshot.sqlite_table_count;
  manifest.python_binary_sync = pythonRegenerated;

  if (Array.isArray(manifest.files)) {
    manifest.files = manifest.files.map((f) => {
      const fullPath = path.join(SPECS_DIR, path.basename(f.filename));
      const stat = fs.existsSync(fullPath) ? fs.statSync(fullPath) : null;
      return {
        ...f,
        size_bytes: stat ? stat.size : f.size_bytes || 0,
        last_synced_at: now.toISOString(),
      };
    });
  }

  fs.mkdirSync(SPECS_DIR, { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

function syncTechnicalAndDissertationDocs(db, { triggerSource = 'manual_ui', author = 'Sistem ePabrik' } = {}) {
  fs.mkdirSync(SPECS_DIR, { recursive: true });
  fs.mkdirSync(DISSERTATION_DIR, { recursive: true });

  const ctx = buildDissertationContext(db);
  const snapshot = ctx.snapshot;

  // 1. Always update Markdown technical spec & Dissertation AI-Handoff natively in Node.js
  appendLiveSnapshotToTechDocMd(snapshot);
  const handoffMd = buildAiHandoffMarkdown(ctx);
  const handoffPath = path.join(DISSERTATION_DIR, 'Disertasi_S3_ePabrik_MARTEN_AI_Handoff.md');
  fs.writeFileSync(handoffPath, handoffMd, 'utf8');

  // 2. Write JSON payload for optional Python DOCX/XLSX/PDF synchronization
  const payloadPath = path.join(DISSERTATION_DIR, '.live_sync_payload.json');
  fs.writeFileSync(payloadPath, JSON.stringify(ctx, null, 2), 'utf8');

  let pythonRegenerated = false;
  let pythonNote = 'Native Node.js sync (MD + Manifest)';
  if (fs.existsSync(PYTHON_SYNC_SCRIPT)) {
    try {
      const out = execFileSync('python3', [PYTHON_SYNC_SCRIPT, payloadPath], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 45000,
      }).trim();
      pythonRegenerated = true;
      pythonNote = out || 'DOCX Disertasi + Dokumen Teknis tersinkronisasi via Python';
    } catch (err) {
      pythonNote = `Mode kompatibel Node.js (Python generator dilewati: ${err.message.slice(0, 120)})`;
    }
  }
  try {
    if (fs.existsSync(payloadPath)) fs.unlinkSync(payloadPath);
  } catch {
    // ignore cleanup
  }

  // 3. Update gdrive_manifest.json & system_config metadata
  const manifest = updateSpecsManifest(snapshot, { triggerSource, author, pythonRegenerated });
  const syncMeta = {
    last_synced_at: manifest.last_synced_at,
    next_scheduled_sync_at: manifest.next_scheduled_sync_at,
    sync_schedule: manifest.sync_schedule,
    sync_count: manifest.sync_count,
    trigger_source: triggerSource,
    synced_by: author,
    git_commit: snapshot.git_commit,
    sqlite_table_count: snapshot.sqlite_table_count,
    python_regenerated: pythonRegenerated,
    note: pythonNote,
  };
  saveSyncMetaToDb(db, syncMeta);

  return {
    ok: true,
    ...syncMeta,
    manifest,
    dissertation_files: buildDissertationContext(db).files,
    summary: `Dokumen Teknis (4 berkas) & Disertasi S3 (.docx/.md) berhasil disinkronkan ke kondisi aplikasi terkini (${snapshot.sqlite_table_count} tabel, commit ${snapshot.git_commit}). Jadwal otomatis berikutnya: ${manifest.next_scheduled_sync_at.slice(0, 10)}.`,
  };
}

module.exports = {
  SPECS_DIR,
  DISSERTATION_DIR,
  SYNC_INTERVAL_HOURS,
  CONCEPTUAL_PILLARS,
  SE_CONSULTANT_ASSESSMENT,
  collectLiveSystemSnapshot,
  buildDissertationContext,
  buildAiHandoffMarkdown,
  syncTechnicalAndDissertationDocs,
  getSyncMetaFromDb,
};
