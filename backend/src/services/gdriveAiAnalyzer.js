const {
  computeDashboard,
  computeInventory,
  computeMachineAndPowerSummary,
  getConfigMap,
} = require('./analyticsService');
const { isArchivedDrivePath } = require('./googleConnector');

const TAXONOMY_RULES = [
  {
    folder_code: '01_Formulasi_&_Kalkulator_Aktif',
    pillar_stes: 'Sains',
    purpose: 'Single Source of Truth untuk formulasi ME 3.100 kkal/kg, LOG PRODUKSI, & kalkulator mixing.',
    match: (low, mime) =>
      low.includes('kalkulator') || low.includes('formulasi') || low.includes('worksheet') || low.includes('literasi') || low.includes('nutrisi'),
  },
  {
    folder_code: '02_Mesin_Pelet_&_Layout_Pabrik',
    pillar_stes: 'Teknologi',
    purpose: 'Spesifikasi mesin Hammer Mill/Mixer/Pelet, quotation vendor, analisis bottleneck, & tata letak line.',
    match: (low) =>
      low.includes('mesin') || low.includes('pelet') || low.includes('pellet') || low.includes('layout') ||
      low.includes('quotation') || low.includes('penawaran') || low.includes('bottleneck') ||
      low.includes('agr-') || low.includes('let180') || low.includes('let160') || low.includes('invoice mesin') || low.includes('dryer'),
  },
  {
    folder_code: '03_SOP_K3_&_Serah_Terima_4W1H',
    pillar_stes: 'Sosial',
    purpose: 'SOP pengadukan basah air panas/Lignobond, panduan K3, papan tugas 4W1H, & pemberdayaan SDM.',
    match: (low) =>
      low.includes('4w1h') || low.includes('sop') || low.includes('panduan') || low.includes('serah') ||
      low.includes('tugas') || low.includes('jurnal') || low.includes('k3') || low.includes('lignobond') || low.includes('sdm'),
  },
  {
    folder_code: '04_Komersial_Penjualan_&_Keuangan',
    pillar_stes: 'Entrepreneurship',
    purpose: 'Laporan penjualan pakan, buku kas UM Closingan, struktur harga agen, & analisis HPP/margin.',
    match: (low) =>
      low.includes('penjualan') || low.includes('sales') || low.includes('kas') || low.includes('harga') ||
      low.includes('keuangan') || low.includes('biaya') || low.includes('ek_eb') || low.includes('hpp') || low.includes('invoice'),
  },
  {
    folder_code: '05_Model_Kapasitas_&_Riset_STES',
    pillar_stes: 'Sains',
    purpose: 'Simulasi kapasitas produksi, skenario tambal sulam, konfigurator pabrik, & kajian riset STES.',
    match: (low) =>
      low.includes('model') || low.includes('simulasi') || low.includes('skenario') || low.includes('tambal') ||
      low.includes('configurator') || low.includes('cofigurator') || low.includes('kapasitas') || low.includes('pabrik_pakan') || low.includes('pakan_kpg'),
  },
  {
    folder_code: '06_Bahan_Baku_&_Supply_Chain',
    pillar_stes: 'Teknologi',
    purpose: 'Data pemasok jagung/bekatul/tepung ikan, stok bahan baku, fermentasi, & logistik kapal 25 hari.',
    match: (low) =>
      low.includes('stok') || low.includes('bahan') || low.includes('jagung') || low.includes('ikan') ||
      low.includes('dedak') || low.includes('bekatul') || low.includes('fermentasi') || low.includes('supply'),
  },
  {
    folder_code: '07_Media_Visual_&_Arsip_Pendukung',
    pillar_stes: 'Teknologi',
    purpose: 'Foto/video dokumentasi lapangan, subfolder dry-run, dan arsip pendukung lainnya.',
    match: (_low, mime) =>
      mime.startsWith('image/') || mime.startsWith('video/') || mime === 'application/vnd.google-apps.folder',
  },
];

function normalizeStem(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_\-\s]*(v\d+(?:[._]\d+)?|\d{4}v\d+|copy|salinan|final|rev\d+|lama|old|backup)/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractVersionTag(name) {
  const m = String(name || '').match(/(v\d+(?:[._]\d+)?|\d{4}v\d+)/i);
  return m ? m[1] : null;
}

/**
 * Analyzes all indexed Google Drive files in 03_Pabrik_Pakan, detects version sprawl & knowledge gaps,
 * builds a recommended enterprise taxonomy, and cross-references live factory metrics.
 */
async function analyzeGoogleDriveFolder(db, { apiKey = '', provider = 'gemini' } = {}) {
  const files = db.prepare('SELECT * FROM gdrive_files ORDER BY modified_time DESC, name ASC').all();
  const dashboard = computeDashboard(db);
  const inventory = computeInventory(db, 'Starter');
  const power = computeMachineAndPowerSummary(db);
  const pmOverdue = db.prepare("SELECT COUNT(*) AS cnt FROM machine_maintenance WHERE status = 'Lewat Jadwal'").get().cnt;
  const hrCertified = db.prepare('SELECT COUNT(*) AS cnt FROM hr_profiles WHERE certified_operator = 1').get().cnt;
  const hrTotal = db.prepare('SELECT COUNT(*) AS cnt FROM hr_profiles').get().cnt;
  const mediaCount = db.prepare('SELECT COUNT(*) AS cnt FROM media_assets').get().cnt;

  // 1. Build AI Taxonomy Organization
  const clusters = TAXONOMY_RULES.map((r) => ({
    folder_code: r.folder_code,
    pillar_stes: r.pillar_stes,
    purpose: r.purpose,
    file_count: 0,
    spreadsheets: 0,
    pdfs_docs: 0,
    media_other: 0,
    key_files: [],
    all_files: [],
  }));
  const uncategorized = {
    folder_code: '08_Dokumen_Umum_Perlu_Tinjauan',
    pillar_stes: 'Sosial',
    purpose: 'File dengan penamaan generik yang disarankan diberi awalan standar (YYYYMMDD_Kategori_Nama).',
    file_count: 0,
    spreadsheets: 0,
    pdfs_docs: 0,
    media_other: 0,
    key_files: [],
    all_files: [],
  };

  const mimeStats = { spreadsheets: 0, pdfs: 0, docs: 0, excel: 0, images_videos: 0, folders: 0, other: 0 };

  for (const f of files) {
    const low = String(f.name || '').toLowerCase();
    const mime = String(f.mime_type || '').toLowerCase();

    if (mime.includes('spreadsheet')) mimeStats.spreadsheets++;
    else if (mime.includes('pdf')) mimeStats.pdfs++;
    else if (mime.includes('document') || mime.includes('word')) mimeStats.docs++;
    else if (mime.includes('excel') || low.endsWith('.xlsx') || low.endsWith('.xls')) mimeStats.excel++;
    else if (mime.startsWith('image/') || mime.startsWith('video/')) mimeStats.images_videos++;
    else if (mime.includes('folder')) mimeStats.folders++;
    else mimeStats.other++;

    const ruleIdx = TAXONOMY_RULES.findIndex((r) => r.match(low, mime));
    const target = ruleIdx >= 0 ? clusters[ruleIdx] : uncategorized;
    target.file_count++;
    if (mime.includes('spreadsheet') || low.endsWith('.xlsx')) target.spreadsheets++;
    else if (mime.includes('pdf') || mime.includes('document') || low.endsWith('.docx')) target.pdfs_docs++;
    else target.media_other++;

    const compactFile = {
      file_id: f.file_id,
      name: f.name,
      mime_type: f.mime_type,
      modified_time: f.modified_time,
      web_url: f.web_url,
    };
    target.all_files.push(compactFile);
    if (target.key_files.length < 5) target.key_files.push(compactFile);
  }

  const taxonomy = [...clusters, uncategorized].filter((c) => c.file_count > 0);

  // 2. Detect Version Sprawl & Identify Canonical Source of Truth (excluding _Arsip & 99_Arsip_Non_ePabrik)
  const stemGroups = new Map();
  let archivedSkipped = 0;
  for (const f of files) {
    if (String(f.mime_type).includes('folder')) continue;
    if (isArchivedDrivePath(f)) {
      archivedSkipped += 1;
      continue;
    }
    const stem = normalizeStem(f.name);
    if (!stem || stem.length < 4) continue;
    if (!stemGroups.has(stem)) stemGroups.set(stem, []);
    stemGroups.get(stem).push(f);
  }

  const versionSprawl = [];
  for (const [stem, group] of stemGroups.entries()) {
    if (group.length >= 2) {
      const sorted = [...group].sort((a, b) => {
        const va = extractVersionTag(a.name) || '';
        const vb = extractVersionTag(b.name) || '';
        if (va !== vb) return vb.localeCompare(va, undefined, { numeric: true });
        return String(b.modified_time || '').localeCompare(String(a.modified_time || ''));
      });
      versionSprawl.push({
        group_name: stem,
        total_versions: sorted.length,
        canonical_file: {
          name: sorted[0].name,
          modified_time: sorted[0].modified_time,
          web_url: sorted[0].web_url,
        },
        archive_candidates: sorted.slice(1).map((x) => ({
          name: x.name,
          modified_time: x.modified_time,
          web_url: x.web_url,
        })),
        recommendation: `Tetapkan "${sorted[0].name}" sebagai Single Source of Truth dan pindahkan ${sorted.length - 1} versi lama ke subfolder _Arsip agar tim tidak salah buka.`,
      });
    }
  }
  versionSprawl.sort((a, b) => b.total_versions - a.total_versions);

  // 3. Knowledge Gap & Process Impact Intelligence (Cross-referencing Drive + Live Factory KPIs)
  const recommendations = [];

  if (versionSprawl.length > 0) {
    recommendations.push({
      id: 'rec-sprawl',
      priority: 'Tinggi',
      pillar_stes: 'Teknologi',
      title: `Konsolidasi ${versionSprawl.length} Kelompok File Multi-Versi (Cegah Salah Pakai Formula/Log)`,
      impact: 'Mengurangi risiko kesalahan input tim lapangan & menekan biaya akses informasi (Access Cost — Joel Mokyr).',
      evidence: `Ditemukan ${versionSprawl.length} kelompok file aktif dengan banyak versi (${archivedSkipped} file arsip di _Arsip / 99_Arsip_Non_ePabrik sudah dikecualikan; terbanyak: "${versionSprawl[0].canonical_file.name}" memiliki ${versionSprawl[0].total_versions} versi).`,
      suggested_task: {
        phase: 'A. Serah Terima',
        what_task: `Rapikan folder aktif GDrive: pindahkan ${versionSprawl.reduce((s, v) => s + v.archive_candidates.length, 0)} file versi lama ke subfolder _Arsip masing-masing`,
        who_pj: 'Theo',
        who_executor: 'Theo & Dion',
        where_loc: 'Google Drive 16 Folder Aktif',
        why_reason: 'Menjamin hanya 1 file sumber kebenaran per proses (Single Source of Truth).',
      },
    });
  }

  const hasPmDoc = files.some((f) => /maintenance|perawatan|servis|kalibrasi\s*die|roller/i.test(f.name));
  if (!hasPmDoc || pmOverdue > 0) {
    recommendations.push({
      id: 'rec-pm-sop',
      priority: 'Tinggi',
      pillar_stes: 'Teknologi',
      title: 'Buat & Unggah SOP Preventive Maintenance Mesin 4-Roller LET180B ke Folder 02_Mesin',
      impact: 'Mencegah terulangnya panas/mengerasnya adonan & tepung berlebih seperti insiden sesi akhir 30 Nov.',
      evidence: `Belum ada dokumen khusus SOP perawatan die/roller di GDrive (${files.length} file), sementara saat ini ada ${pmOverdue} jadwal PM lewat jatuh tempo.`,
      suggested_task: {
        phase: 'B. Produksi & Tambal Sulam',
        what_task: 'Susun SOP Pembersihan Die, Celah Roller & Grease Suhu Tinggi LET180B beserta foto/video panduan',
        who_pj: 'Theo',
        who_executor: 'Gabriel & Pit',
        where_loc: 'Pabrik Wonorejo & Folder 03_Pabrik_Pakan',
        why_reason: 'Menjaga stabilitas yield ≥98% dan umur pakai die/roller mesin utama.',
      },
    });
  }

  const hasLabDoc = files.some((f) => /uji\s*lab|proksimat|lab\s*ikan|coa/i.test(f.name));
  if (!hasLabDoc) {
    recommendations.push({
      id: 'rec-lab-ikan',
      priority: 'Tinggi',
      pillar_stes: 'Sains',
      title: 'Unggah Hasil Uji Proksimat Lab Tepung Ikan & Bekatul ke Folder 01_Formulasi',
      impact: 'Memvalidasi asumsi Sains (Ω-knowledge) CP 40% Tepung Ikan Banyuwangi & rasio Dedak Custom 92:8.',
      evidence: 'Belum terdeteksi file sertifikat uji lab/proksimat di folder GDrive; seluruh formulasi ME 3.100 masih memakai nilai literatur.',
      suggested_task: {
        phase: 'B. Produksi & Tambal Sulam',
        what_task: 'Kirim sampel Tepung Ikan & Bekatul Nabire untuk uji proksimat lab dan arsipkan hasilnya di GDrive',
        who_pj: 'Dion',
        who_executor: 'Theo & Shanti',
        where_loc: 'Lab Nutrisi / Folder 01_Formulasi',
        why_reason: 'Kalibrasi presisi CP/ME/Lysine pada Solver Formulasi ePabrik.',
      },
    });
  }

  const hasElectricalDoc = files.some((f) => /panel|23\s*kva|3\s*fasa|wiring|kelistrikan|clamp/i.test(f.name));
  if (!hasElectricalDoc) {
    recommendations.push({
      id: 'rec-pln-23kva',
      priority: 'Sedang',
      pillar_stes: 'Teknologi',
      title: 'Dokumentasikan Diagram Panel 3-Fasa (23 kVA) & Pengukuran Clamp Meter di GDrive',
      impact: `Mempercepat transisi dari daya PLN ${power.pln_power_va} VA ke 23 kVA agar kapasitas naik 215 → 416 kg/hari.`,
      evidence: `Tercatat ${power.outage_stats.total_hours} jam padam PLN; belum ditemukan file diagram instalasi panel R/S/T di folder GDrive.`,
      suggested_task: {
        phase: 'C. Listrik & PLN',
        what_task: 'Foto panel listrik, catat arus start/beban clamp meter tiap mesin & simpan di GDrive 02_Mesin',
        who_pj: 'Theo',
        who_executor: 'Teknisi Listrik & Theo',
        where_loc: 'Panel Utama Pabrik Wonorejo',
        why_reason: 'Dasar penyeimbangan beban fasa R/S/T dan pengawasan K3 kelistrikan.',
      },
    });
  }

  recommendations.push({
    id: 'rec-hr-useful-knowledge',
    priority: 'Sedang',
    pillar_stes: 'Sosial',
    title: `Kodifikasi Kurikulum Pelatihan & Sertifikasi Operator (${hrCertified}/${hrTotal} Tersertifikasi)`,
    impact: 'Mewujudkan pemberdayaan SDM lokal Papua berbasis Useful Knowledge (Joel Mokyr): pengetahuan tidak bergantung pada 1 orang.',
    evidence: `Saat ini ${hrCertified} dari ${hrTotal} anggota tim tersertifikasi operator mesin utama; ${mediaCount} media bukti lapangan terindeks di ePabrik.`,
    suggested_task: {
      phase: 'A. Serah Terima',
      what_task: 'Lakukan evaluasi & sertifikasi praktik K3 + SOP Air Panas bagi Jerry & rekam video singkat sebagai materi pelatihan',
      who_pj: 'Theo',
      who_executor: 'Gabriel & Theo',
      where_loc: 'Pabrik Wonorejo',
      why_reason: 'Kaderisasi SDM lokal Papua agar pabrik tangguh saat ada staf sakit/cuti.',
    },
  });

  if (inventory.limiting_material) {
    recommendations.push({
      id: 'rec-supply-chain',
      priority: inventory.limiting_material.coverage_days <= 35 ? 'Tinggi' : 'Sedang',
      pillar_stes: 'Entrepreneurship',
      title: `Standardisasi Dokumen Pemasok & Jadwal Pesan Ulang (${inventory.limiting_material.name}: ${inventory.limiting_material.coverage_days} Hari)`,
      impact: 'Menjaga kontinuitas produksi mengingat lead time kapal Surabaya–Nabire 25 hari + safety stock 7 hari.',
      evidence: `Bahan pembatas stok aktif saat ini adalah ${inventory.limiting_material.name} (cakupan ${inventory.limiting_material.coverage_days} hari, kapasitas maksimal ${inventory.limiting_material.max_feed_sak50} sak @50 kg).`,
      suggested_task: {
        phase: 'D. Penjualan & Keuangan',
        what_task: `Siapkan FORM_PR pengadaan ${inventory.limiting_material.name} sebelum menyentuh titik pesan ulang 32 hari`,
        who_pj: 'Theo',
        who_executor: 'Shanti & Theo',
        where_loc: 'Nabire / Surabaya',
        why_reason: 'Mencegah stock-out bahan baku utama yang menghentikan mesin cetak pelet.',
      },
    });
  }

  let engine = 'marten_gdrive_intelligence';
  let executiveSummary =
    `Analisis AI atas ${files.length} file di folder Google Drive 03_Pabrik_Pakan (${mimeStats.spreadsheets} Google Sheets, ${mimeStats.excel} Excel, ${mimeStats.pdfs} PDF, ${mimeStats.images_videos} Media Visual, ${mimeStats.folders} Subfolder). ` +
    `AI menyusun 7 klaster taksonomi terstruktur, mendeteksi ${versionSprawl.length} kelompok file multi-versi yang perlu dikonsolidasikan, serta menghasilkan ${recommendations.length} rekomendasi peningkatan proses lintas pilar STES (Sains, Teknologi, Entrepreneurship, Sosial).`;

  // Optional LLM enrichment if API key is provided
  const cfg = getConfigMap(db);
  const resolvedKey = (apiKey || cfg.ai_api_key || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '').trim();
  const resolvedProvider = (provider || cfg.ai_provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'openai')).toLowerCase();

  if (resolvedKey) {
    try {
      const compactPrompt = `Anda konsultan industri & data Pabrik Pakan MARTEN PT KPG (Nabire, Papua Tengah).
Ringkas dalam 3-4 kalimat tajam berbahasa Indonesia (berdasarkan kerangka Useful Knowledge Joel Mokyr) strategi penataan ${files.length} file Google Drive ini agar berdampak langsung pada yield (${dashboard.kpi.valid_yield_pct}%), transisi PLN 23 kVA, dan pemberdayaan SDM:
- Taksonomi: ${taxonomy.map((t) => `${t.folder_code} (${t.file_count})`).join(', ')}
- Version sprawl: ${versionSprawl.slice(0, 5).map((v) => `${v.canonical_file.name} (${v.total_versions} versi)`).join(', ')}
- Bahan pembatas: ${inventory.limiting_material?.name} (${inventory.limiting_material?.coverage_days} hari)`;

      if (resolvedProvider === 'gemini') {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(resolvedKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: compactPrompt }] }] }),
            signal: AbortSignal.timeout(15000),
          }
        );
        if (res.ok) {
          const j = await res.json();
          const txt = j.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (txt) {
            executiveSummary = txt;
            engine = 'gemini_ai';
          }
        }
      } else {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resolvedKey}` },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: compactPrompt }],
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const j = await res.json();
          const txt = j.choices?.[0]?.message?.content?.trim();
          if (txt) {
            executiveSummary = txt;
            engine = 'openai_ai';
          }
        }
      }
    } catch {
      // Fallback gracefully to offline intelligence summary
    }
  }

  return {
    engine,
    analyzed_at: new Date().toISOString(),
    total_files: files.length,
    archived_skipped: archivedSkipped,
    mime_stats: mimeStats,
    executive_summary: executiveSummary,
    taxonomy,
    version_sprawl: versionSprawl.slice(0, 12),
    recommendations,
    organization_blueprint: {
      naming_standard: 'YYYYMMDD_[STES/Modul]_[NamaDokumen]_vX.ext',
      canonical_rule: 'Hanya 1 file aktif di root 16 folder operasional; versi lama masuk subfolder _Arsip & non-pabrik masuk 99_Arsip_Non_ePabrik.',
      evidence_rule: 'Foto/video dari WhatsApp grup otomatis masuk Galeri Media ePabrik & dikaitkan dengan tanggal/batch.',
    },
  };
}

module.exports = {
  analyzeGoogleDriveFolder,
};
