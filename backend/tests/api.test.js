const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createDatabase, setDb } = require('../src/db/database');
const { seedDatabase } = require('../src/db/seed');
const { createApp } = require('../src/server');

let server;
let baseUrl;
let adminToken;
let theoToken;
let dionToken;
let gabrielToken;
let shantiToken;
let jidonToken;
let pitToken;
let jerryToken;
let pakEngToken;

async function request(method, path, body = null, token = undefined) {
  const effectiveToken = token === undefined ? adminToken : token;
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
}

describe('MARTEN PT KPG Backend API & Formulation Engine', () => {
  before(async () => {
    const memDb = createDatabase(':memory:');
    setDb(memDb);
    seedDatabase(memDb, { reset: true, includeTrialProductionLogs: true });
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;

    adminToken = (await request('POST', '/api/auth/login', { username: 'admin', pin: '1234' }, null)).data.token;
    theoToken = (await request('POST', '/api/auth/login', { username: 'theo', pin: '1234' }, null)).data.token;
    dionToken = (await request('POST', '/api/auth/login', { username: 'dion', pin: '1234' }, null)).data.token;
    gabrielToken = (await request('POST', '/api/auth/login', { username: 'gabriel', pin: '1234' }, null)).data.token;
    shantiToken = (await request('POST', '/api/auth/login', { username: 'shanti', pin: '1234' }, null)).data.token;
    jidonToken = (await request('POST', '/api/auth/login', { username: 'jidon', pin: '1234' }, null)).data.token;
    pitToken = (await request('POST', '/api/auth/login', { username: 'pit', pin: '1234' }, null)).data.token;
    jerryToken = (await request('POST', '/api/auth/login', { username: 'jerry', pin: '1234' }, null)).data.token;
    pakEngToken = (await request('POST', '/api/auth/login', { username: 'pak_eng', pin: '1234' }, null)).data.token;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET /api/health returns service info', async () => {
    const res = await request('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.match(res.data.company, /Kampung Papua Global/);
  });

  it('POST /api/auth/login validates KPG user credentials and issues token', async () => {
    const bad = await request('POST', '/api/auth/login', { username: 'theo', pin: '9999' });
    assert.equal(bad.status, 401);

    const ok = await request('POST', '/api/auth/login', { username: 'theo', pin: '1234' });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.full_name, 'Theo');
    assert.ok(ok.data.token.split('.').length === 3);
  });

  it('GET /api/formulas reproduces Kalkulator_Bahan_Pakan_KPG_v3 Skenario B exactly', async () => {
    const res = await request('GET', '/api/formulas?scenario=B&fish_preset=v3');
    assert.equal(res.status, 200);
    const { Starter, Grower, Finisher } = res.data.variants;

    // Exact parity checks with Kalkulator_Bahan_Pakan_KPG_v3
    assert.equal(Starter.composition.JAGUNG, 54.23);
    assert.equal(Starter.composition.DEDAK_CUSTOM, 11.17);
    assert.equal(Starter.composition.TEPUNG_IKAN, 33);
    assert.equal(Starter.nutrition.cp_pct, 19.11);
    assert.equal(Starter.nutrition.me_kcal, 3100);

    assert.equal(Grower.composition.JAGUNG, 56.69);
    assert.equal(Grower.composition.DEDAK_CUSTOM, 14.71);
    assert.equal(Grower.composition.TEPUNG_IKAN, 27);
    assert.equal(Grower.nutrition.cp_pct, 17.33);
    assert.equal(Grower.nutrition.me_kcal, 3100);
    assert.equal(Grower.economics.hpp_bahan_kg, 5818);

    assert.equal(Finisher.composition.JAGUNG, 59.16);
    assert.equal(Finisher.composition.DEDAK_CUSTOM, 18.24);
    assert.equal(Finisher.composition.TEPUNG_IKAN, 21);
    assert.equal(Finisher.nutrition.cp_pct, 15.55);
  });

  it('POST /api/formulas/mix computes reverse mixing and hot-water wet mixing SOP', async () => {
    const res = await request('POST', '/api/formulas/mix', {
      variant: 'Grower',
      mode: 'ingredient',
      anchor_code: 'JAGUNG',
      anchor_kg: 40,
      use_hot_water_sop_lignobond: true,
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.total_batch_kg >= 70.5 && res.data.total_batch_kg <= 70.7);
    assert.equal(res.data.fits_mixer, true);
    assert.equal(res.data.wet_mixing_sop.hot_water_temp_c, '85°C – 95°C (air mendidih)');
    assert.ok(res.data.wet_mixing_sop.hot_water_liters_min >= 10);
  });

  it('GET /api/dashboard & /api/inventory return live KPG metrics and limiting material', async () => {
    const dash = await request('GET', '/api/dashboard');
    assert.equal(dash.status, 200);
    assert.ok(dash.data.kpi.total_batches >= 50);
    assert.ok(dash.data.kpi.valid_yield_pct >= 95);
    assert.equal(dash.data.inventory_summary.limiting_material, 'Jagung Kuning');

    const sim = await request('POST', '/api/inventory/simulate', {
      target_sacks: 400,
      sack_weight_kg: 50,
      variant: 'Grower',
    });
    assert.equal(sim.status, 200);
    assert.equal(sim.data.total_feed_kg, 20000);
    const jagungReq = sim.data.requirements.find((r) => r.code === 'JAGUNG');
    assert.ok(jagungReq.deficit_kg > 0, 'Jagung should show deficit for 400 sak @50kg');
  });

  it('POST /api/production logs batch with automatic QC/Yield and enforces K3 Emergency Stop', async () => {
    const created = await request('POST', '/api/production', {
      prod_date: '2026-11-25',
      session: 'Pagi',
      variant: 'Grower',
      jagung_kg: 40,
      dedak_kg: 10.38,
      tepung_ikan_kg: 19.05,
      mineral10_kg: 0.71,
      pigmix_kg: 0.35,
      lignobond_kg: 0.14,
      output_sak25: 2.8,
      weighed_kg: 70.0,
      moisture_dough_pct: 28.0,
      moisture_dry_pct: 10.8,
      water_temp_c: 90,
      water_liters: 11.2,
      conditioning_min: 18,
      operator_name: 'Gabriel',
      notes: 'Uji coba batch SOP air panas via API',
    }, theoToken);
    assert.equal(created.status, 201);
    assert.equal(created.data.log.formula_compliant, 1);
    assert.equal(created.data.log.qc_status, 'LOLOS (≤12%)');

    // Trigger K3 emergency stop -> production must be locked (423)
    const stopOn = await request('POST', '/api/emergency-stop', { active: true }, pitToken);
    assert.equal(stopOn.status, 200);
    assert.equal(stopOn.data.emergency_stop, true);
    const blocked = await request('POST', '/api/production', {
      prod_date: '2026-11-25',
      variant: 'Grower',
      jagung_kg: 20,
    }, theoToken);
    assert.equal(blocked.status, 423);

    // Operator (pit) MUST NOT be allowed to lift K3 Emergency Stop (403)
    const pitUnlock = await request('POST', '/api/emergency-stop', { active: false }, pitToken);
    assert.equal(pitUnlock.status, 403);

    // Release emergency stop as PJ Pabrik (Theo)
    const theoUnlock = await request('POST', '/api/emergency-stop', { active: false }, theoToken);
    assert.equal(theoUnlock.status, 200);
    assert.equal(theoUnlock.data.emergency_stop, false);
  });

  it('POST /api/purchase-requests routes approval tier by Theo budget authority limit and enforces RBAC', async () => {
    const smallPr = await request('POST', '/api/purchase-requests', {
      item_name: 'Sarung Tangan K3 10 Pasang',
      category: 'K3',
      quantity: 10,
      unit: 'pasang',
      estimated_cost: 350000,
    }, theoToken);
    assert.equal(smallPr.status, 201);
    assert.equal(smallPr.data.request.approval_tier, 'Theo');

    const bigPr = await request('POST', '/api/purchase-requests', {
      item_name: 'Tepung Ikan Banyuwangi 5 Ton',
      category: 'Bahan Baku',
      quantity: 5000,
      unit: 'kg',
      estimated_cost: 30000000,
    }, theoToken);
    assert.equal(bigPr.status, 201);
    assert.equal(bigPr.data.request.approval_tier, 'Pak Eng Go');
    assert.equal(bigPr.data.request.status, 'Menunggu Eskalasi');

    // Theo cannot approve PR > Rp 2.5 jt (403); Pak Eng Go (direktur) can (200)
    const theoApproveBig = await request('PATCH', `/api/purchase-requests/${bigPr.data.request.id}`, { status: 'Disetujui' }, theoToken);
    assert.equal(theoApproveBig.status, 403);

    const engApproveBig = await request('PATCH', `/api/purchase-requests/${bigPr.data.request.id}`, { status: 'Disetujui' }, pakEngToken);
    assert.equal(engApproveBig.status, 200);
    assert.equal(engApproveBig.data.request.status, 'Disetujui');
  });

  it('GET /api/reports/whatsapp generates complete 17:00 WIT report', async () => {
    const rep = await request('GET', '/api/reports/whatsapp');
    assert.equal(rep.status, 200);
    assert.match(rep.data.text, /LAPORAN SORE PABRIK PAKAN MARTEN/);
    assert.match(rep.data.text, /Jagung/);
    assert.match(rep.data.text, /LET180B/);
  });

  it('Syncs all 133 exact batches through Nov 30 and accurate remaining stock', async () => {
    const dash = await request('GET', '/api/dashboard');
    assert.equal(dash.status, 200);
    assert.ok(dash.data.kpi.total_batches >= 127);
    assert.ok(dash.data.kpi.total_output_sak50 >= 169);

    const inv = await request('GET', '/api/inventory');
    assert.equal(inv.status, 200);
    const jagung = inv.data.items.find((i) => i.code === 'JAGUNG');
    assert.ok(jagung.current_kg > 4000 && jagung.current_kg < 4400, `Expected Jagung ~4216 kg, got ${jagung.current_kg}`);
  });

  it('GET /api/machine-catalog serves all 21 Agrowindo/Maksindo machine models with photos', async () => {
    const res = await request('GET', '/api/machine-catalog');
    assert.equal(res.status, 200);
    assert.equal(res.data.items.length, 21);
    assert.equal(res.data.compilation_table_image, '/mesin-pakan/tabel_kompilasi.png');
    assert.ok(res.data.items.some((m) => m.code === 'AGR-LET180B' && m.in_use_factory === 1));
  });

  it('GET /api/integrations/gdrive/status & POST /api/integrations/gsheets/import-csv work cleanly', async () => {
    const st = await request('GET', '/api/integrations/gdrive/status');
    assert.equal(st.status, 200);
    assert.equal(st.data.connected_folder.id, '1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R');
    assert.ok(st.data.files.length >= 20);
    assert.ok(st.data.spreadsheets.some((s) => s.id === '1K473932HGmRvjG4FJtum0rB-8GGKnPXlgUOqYH3D30M'));

    const sampleCsv = [
      'Tanggal,Sesi,Varian,Jagung,Dedak,Ikan,Min10,Pigmix,Ligno,Total,Sak25,Timbang,Eff,Yield,Inhouse,Dibeli,Sampel,Stok,S50,S25,Catatan',
      '01/12/2026,Pagi,Grower,40,10,19,0.71,0.30,0.07,70.08,2.8,70.0,70.0,99.9%,0,0,0,174,52,63,Test impor CSV',
    ].join('\n');
    const imp = await request('POST', '/api/integrations/gsheets/import-csv', { csv_text: sampleCsv }, theoToken);
    assert.equal(imp.status, 200);
    assert.equal(imp.data.imported_batches, 1);
    assert.equal(imp.data.latest_date, '2026-12-01');
  });

  it('GET /api/stes & /api/stes/export.md serve live dissertation blueprint and Mokyr STES monograph', async () => {
    const stes = await request('GET', '/api/stes');
    assert.equal(stes.status, 200);
    assert.ok(stes.data.references.length >= 9);
    assert.ok(stes.data.revisions.length >= 4);
    assert.match(stes.data.meta.mokyr_framework_note, /Joel Mokyr/);

    const rev = await request('POST', '/api/stes/revisions', {
      version: 'v1.3.1',
      doc_key: 'DOC_1',
      title: 'Validasi Diagram ERD 19 Tabel & RBAC',
      changes_summary: 'Penambahan uji otomatis RBAC, Preventive Maintenance, dan 3-Sheet Sync.',
      author: 'Yones',
    }, adminToken);
    assert.equal(rev.status, 201);

    const mdRes = await fetch(`${baseUrl}/api/stes/export.md?doc=ALL`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(mdRes.status, 200);
    const mdText = await mdRes.text();
    assert.match(mdText, /DOKUMEN STES 1/);
    assert.match(mdText, /30 Tabel/);
    assert.match(mdText, /Joel Mokyr/);
  });

  it('parseEmbeddedFolderHtml extracts link-shared GDrive files without API key and detects private redirects', () => {
    const { parseEmbeddedFolderHtml } = require('../src/services/googleConnector');
    const sampleHtml = `
      <div class="flip-entry" id="entry-abc123" tabindex="0"><div class="flip-entry-info"><a href="https://drive.google.com/drive/folders/abc123"><div aria-label="Folder"></div><div class="flip-entry-title">Subfolder &amp; Arsip</div></a></div><div class="flip-entry-last-modified"><div>Nov 30</div></div></div>
      <div class="flip-entry" id="entry-sheet999" tabindex="0"><div class="flip-entry-info"><a href="https://docs.google.com/spreadsheets/d/sheet999/edit"><div class="flip-entry-title">Kalkulator_Bahan_Pakan_KPG_v3</div></a></div><div class="flip-entry-last-modified"><div>Dec 01</div></div></div>
    `;
    const parsed = parseEmbeddedFolderHtml(sampleHtml);
    assert.equal(parsed.privateOrBlocked, false);
    assert.equal(parsed.files.length, 2);
    assert.equal(parsed.files[0].name, 'Subfolder & Arsip');
    assert.equal(parsed.files[0].mimeType, 'application/vnd.google-apps.folder');
    assert.equal(parsed.files[1].mimeType, 'application/vnd.google-apps.spreadsheet');

    const blocked = parseEmbeddedFolderHtml('<html><title>Sign in - Google Accounts</title></html>');
    assert.equal(blocked.privateOrBlocked, true);
    assert.equal(blocked.files.length, 0);
  });

  it('Enforces requireAuth (401), Change PIN flow, and Audit Trail logging', async () => {
    const unauth = await request('POST', '/api/production', { prod_date: '2026-12-05', variant: 'Grower', jagung_kg: 10 }, null);
    assert.equal(unauth.status, 401);

    const chg = await request('POST', '/api/auth/change-pin', { current_pin: '1234', new_pin: '5678' }, pitToken);
    assert.equal(chg.status, 200);
    const newLogin = await request('POST', '/api/auth/login', { username: 'pit', pin: '5678' });
    assert.equal(newLogin.status, 200);
    // Restore original PIN
    await request('POST', '/api/auth/change-pin', { current_pin: '5678', new_pin: '1234' }, newLogin.data.token);

    const audits = await request('GET', '/api/audit-logs?limit=20', null, adminToken);
    assert.equal(audits.status, 200);
    assert.ok(audits.data.logs.length >= 5);
    assert.ok(audits.data.logs.some((l) => l.action === 'CHANGE_PIN'));
  });

  it('GET/PATCH /api/maintenance tracks machine hours and completes LET180B preventive maintenance', async () => {
    const pmList = await request('GET', '/api/maintenance');
    assert.equal(pmList.status, 200);
    assert.ok(pmList.data.items.length >= 6);
    assert.ok(pmList.data.summary.overdue >= 1);

    const let180 = pmList.data.items.find((i) => i.machine_code === 'LET180B' && i.computed_status === 'Lewat Jadwal');
    assert.ok(let180);

    const done = await request('PATCH', `/api/maintenance/${let180.id}`, { mark_serviced: true, notes: 'Die dibersihkan & roller dikalibrasi.' }, theoToken);
    assert.equal(done.status, 200);
    assert.equal(done.data.item.status, 'Terjadwal');
  });

  it('parseSalesSheetGrid & parse4W1HSheetGrid parse Laporan penjualan Pakan and 4W1H cleanly', () => {
    const { parseSalesSheetGrid, parse4W1HSheetGrid } = require('../src/services/googleConnector');
    const salesRows = [
      ['', 'Tgl', 'Nama', 'Misc', 'Keterangan', '25 kg', '50 kg', 'Price25', 'Price50', 'Total', 'Debit', 'Credit', 'Balance', 'Catatan'],
      ['', 'October', 'Mama Berta', '', 'Order', '2', '', '270', '', '540', '540', '', '540', ''],
      ['', 'October', '', 'Isi bensin', 'Operasional', '', '', '', '', '', '', '60', '480', 'BBM'],
    ];
    const parsedSales = parseSalesSheetGrid(salesRows);
    assert.equal(parsedSales.length, 2);
    assert.equal(parsedSales[0].debit_rp, 540000);
    assert.equal(parsedSales[1].credit_rp, 60000);

    const w1hRows = [
      ['No', 'Fase', 'WHAT', 'PJ', 'Pelaksana', 'Mulai', 'Selesai', 'Where', 'Why', 'How', 'Bukti', 'Status'],
      ['1', 'Serah terima', 'Briefing pabrik', 'Dion', 'Theo', '13-Nov', '14-Nov', 'Wonorejo', 'Angka dasar', 'Keliling', 'Catatan', 'Selesai'],
      ['2', 'Serah terima', 'Walk-through K3', 'Theo', 'Gabriel', '16-Nov', '17-Nov', 'Pabrik', 'Cek risiko', 'Foto', 'Foto', 'Proses'],
    ];
    const parsedTasks = parse4W1HSheetGrid(w1hRows);
    assert.equal(parsedTasks.length, 2);
    assert.equal(parsedTasks[0].status, 'Selesai');
    assert.equal(parsedTasks[1].status, 'Proses');
  });

  it('POST /api/ai/wa-parse & /api/ai/wa-commit translate Theo WhatsApp messages into ePabrik records', async () => {
    const sample = await request('GET', '/api/ai/wa-sample');
    assert.equal(sample.status, 200);
    assert.match(sample.data.sample_text, /benang jahit/);

    const parsed = await request('POST', '/api/ai/wa-parse', {
      raw_text: sample.data.sample_text,
    }, theoToken);
    assert.equal(parsed.status, 200);
    assert.ok(parsed.data.candidates.length >= 4);

    const prod = parsed.data.candidates.find((c) => c.target_table === 'production_logs');
    const pr = parsed.data.candidates.find((c) => c.target_table === 'purchase_requests');
    const pln = parsed.data.candidates.find((c) => c.target_table === 'pln_outages');
    assert.ok(prod && prod.data.weighed_kg === 165 && prod.data.output_sak25 === 6.6);
    assert.ok(pr && /Benang Jahit/i.test(pr.data.item_name));
    assert.ok(pln && pln.data.duration_minutes === 480);

    const committed = await request('POST', '/api/ai/wa-commit', {
      candidates: parsed.data.candidates,
    }, theoToken);
    assert.equal(committed.status, 201);
    assert.equal(committed.data.committed, parsed.data.candidates.length);
    assert.equal(committed.data.failed, 0);
  });

  it('Dynamic Schema-Evolving WA AI proposes new schemas, saves dynamic records, & uploads media', async () => {
    const sample = await request('GET', '/api/ai/wa-sample');
    const parsed = await request('POST', '/api/ai/wa-parse', {
      raw_text: sample.data.sample_text,
    }, theoToken);
    assert.equal(parsed.status, 200);
    assert.ok(Array.isArray(parsed.data.recommended_schemas) && parsed.data.recommended_schemas.length >= 2);
    const hasNewSecuritySchema = parsed.data.recommended_schemas.some((s) => s.schema_key === 'keamanan_akses_lokal');
    const hasHrAttendance = parsed.data.candidates.some((c) => c.target_table === 'hr_attendance_notes');
    const hasDynamic = parsed.data.candidates.some((c) => c.target_table === 'dynamic_records');
    assert.ok(hasNewSecuritySchema, 'AI should propose keamanan_akses_lokal schema for Oyehe store closure/kerusuhan');
    assert.ok(hasHrAttendance, 'AI should detect HR attendance (Gabriel sakit, Jerry tidak hadir, Pit Masuk)');
    assert.ok(hasDynamic, 'AI should emit dynamic_records candidates');

    const dynCands = parsed.data.candidates.filter((c) => c.target_table === 'dynamic_records' || c.target_table === 'hr_attendance_notes');
    const committed = await request('POST', '/api/ai/wa-commit', { candidates: dynCands }, theoToken);
    assert.equal(committed.status, 201);
    assert.equal(committed.data.failed, 0);

    const schemasRes = await request('GET', '/api/dynamic/schemas');
    assert.equal(schemasRes.status, 200);
    assert.ok(schemasRes.data.schemas.some((s) => s.schema_key === 'keamanan_akses_lokal'));

    const recordsRes = await request('GET', '/api/dynamic/records?schema_key=aktivitas_harian_pabrik');
    assert.equal(recordsRes.status, 200);
    assert.ok(recordsRes.data.records.length >= 1);

    // Direct media upload (tiny 1x1 PNG)
    const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    const mediaRes = await request('POST', '/api/media/upload', {
      filename: 'foto_pelet_qc.png',
      file_base64: tinyPngB64,
      caption: 'Foto hasil uji pelet Grower kadar air 10.8%',
      tags: 'qc,pelet',
    }, theoToken);
    assert.equal(mediaRes.status, 201);
    assert.equal(mediaRes.data.item.media_type, 'photo');
    assert.match(mediaRes.data.item.public_url, /^\/wa-media\//);
  });

  it('Pemberdayaan SDM (HR) module supports competency matrix, profile updates, trainings, & attendance', async () => {
    const hrRes = await request('GET', '/api/hr');
    assert.equal(hrRes.status, 200);
    assert.ok(hrRes.data.profiles.length >= 6);
    assert.ok(hrRes.data.kpi.team_avg_skill > 50);

    const patchRes = await request('PATCH', '/api/hr/profiles/pit', {
      certified_operator: true,
      skill_mesin: 82,
      empowerment_notes: 'Lulus uji praktik operator mesin pelet LET160B.',
    }, theoToken);
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.profile.certified_operator, 1);
    assert.equal(patchRes.data.profile.skill_mesin, 82);

    const trainRes = await request('POST', '/api/hr/trainings', {
      trainee_name: 'Pit',
      topic: 'Sertifikasi Kalibrasi Roller & K3 Pelet',
      skill_domain: 'Mesin & K3',
      duration_hours: 3,
      score: 90,
      outcome: 'Lulus Sertifikasi',
    }, theoToken);
    assert.equal(trainRes.status, 201);

    const attRes = await request('POST', '/api/hr/attendance', {
      log_date: '2026-12-06',
      member_name: 'Gabriel',
      status: 'Hadir',
      shift: 'Pagi',
      notes: 'Kembali sehat dan bertugas penuh.',
    }, theoToken);
    assert.equal(attRes.status, 201);
  });

  it('POST /api/ai/gdrive-analyze organizes Drive files into STES taxonomy, detects version sprawl, & recommends 4W1H actions', async () => {
    const res = await request('POST', '/api/ai/gdrive-analyze', {}, adminToken);
    assert.equal(res.status, 200);
    assert.ok(res.data.total_files >= 20);
    assert.ok(Array.isArray(res.data.taxonomy) && res.data.taxonomy.length >= 5);
    assert.ok(Array.isArray(res.data.recommendations) && res.data.recommendations.length >= 3);
    assert.ok(res.data.organization_blueprint && res.data.organization_blueprint.naming_standard);
  });

  it('Dynamic HR Staff CRUD & Role/Function Mapping allow adding, editing, mapping, and deleting staff freely', async () => {
    const created = await request('POST', '/api/hr/profiles', {
      full_name: 'Markus Wenda',
      role_title: 'Calon Operator Mesin & Listrik',
      department: 'Mesin & Listrik',
      phone: '0812-4009-9999',
      functions: ['Operasi Hammer Mill', 'Bantu Kalibrasi Roller', 'Checklist K3 Harian'],
      role_responsibilities: 'Menyiapkan bahan baku giling jagung & pendampingan operasi pelet.',
      skill_mesin: 70,
      skill_k3_listrik: 75,
    }, theoToken);
    assert.equal(created.status, 201);
    const uname = created.data.profile.username;
    assert.equal(created.data.profile.full_name, 'Markus Wenda');
    assert.equal(created.data.profile.functions.length, 3);

    const edited = await request('PATCH', `/api/hr/profiles/${uname}`, {
      full_name: 'Markus Wenda (Operator)',
      department: 'Produksi & QC',
      functions: ['Operasi Hammer Mill', 'QC Kadar Air'],
    }, theoToken);
    assert.equal(edited.status, 200);
    assert.equal(edited.data.profile.full_name, 'Markus Wenda (Operator)');
    assert.equal(edited.data.profile.department, 'Produksi & QC');

    const mapped = await request('POST', '/api/hr/role-mappings', {
      staff_username: uname,
      function_area: 'Pra-Produksi & Giling Jagung',
      role_level: 'R — Pelaksana Utama (Responsible)',
      responsibility: 'Menggiling jagung minimal 10 karung/hari dengan kadar kehalusan standar.',
      primary_kpi: 'Output giling ≥ 10 karung/shift',
    }, theoToken);
    assert.equal(mapped.status, 201);
    const mapId = mapped.data.mapping.id;

    const delMap = await request('DELETE', `/api/hr/role-mappings/${mapId}`, null, theoToken);
    assert.equal(delMap.status, 200);

    const delStaff = await request('DELETE', `/api/hr/profiles/${uname}`, null, theoToken);
    assert.equal(delStaff.status, 200);
  });

  it('HR Work Calendar, Gantt Chart, Log Book, and Test & Ukur (TDU) support full CRUD & weighted auto-grading', async () => {
    const cal = await request('POST', '/api/hr/calendar', {
      event_date: '2026-12-18',
      title: 'Uji Praktik TDU Kalibrasi Roller',
      event_type: 'Evaluasi TDU',
      assigned_staff: 'Pit, Jerry',
      shift: 'Siang',
    }, theoToken);
    assert.equal(cal.status, 201);

    const gantt = await request('POST', '/api/hr/gantt', {
      title: 'Program TDU Mandiri Operator Q1 2027',
      category: 'Program TDU',
      owner_name: 'Theo',
      start_date: '2026-12-10',
      end_date: '2027-01-20',
      progress_pct: 35,
    }, theoToken);
    assert.equal(gantt.status, 201);
    const ganttUpd = await request('PATCH', `/api/hr/gantt/${gantt.data.item.id}`, { progress_pct: 100 }, theoToken);
    assert.equal(ganttUpd.status, 200);
    assert.equal(ganttUpd.data.item.status, 'Selesai');

    const lb = await request('POST', '/api/hr/logbook', {
      log_date: '2026-12-06',
      staff_name: 'Pit',
      shift: 'Pagi',
      activity_type: 'Operasional',
      summary: 'Berhasil mencetak 5 batch Grower tanpa kendala roller.',
      output_achieved: '250 kg pelet kadar air 10,6%',
      rating_1_5: 5,
    }, theoToken);
    assert.equal(lb.status, 201);

    // Weighted TDU: 0.3*80 + 0.5*90 + 0.2*85 = 24 + 45 + 17 = 86.0 (Grade A, Lulus) + sync_to_profile
    const tdu = await request('POST', '/api/hr/tdu', {
      test_date: '2026-12-06',
      staff_name: 'Pit',
      test_title: 'TDU Kalibrasi Mesin Pelet 4-Roller LET180B',
      category: 'Praktik Mesin Pelet',
      score_teori: 80,
      score_praktik: 90,
      score_sikap: 85,
      target_metric: 'Gap roller 0.2mm & pelet tidak retak',
      actual_metric: 'Tercapai dalam 25 menit',
      sync_to_profile: true,
    }, theoToken);
    assert.equal(tdu.status, 201);
    assert.equal(tdu.data.assessment.total_score, 86);
    assert.equal(tdu.data.assessment.pass_status, 'Lulus');
    assert.match(tdu.data.assessment.grade, /^A/);

    const hr = await request('GET', '/api/hr');
    assert.equal(hr.status, 200);
    assert.ok(hr.data.calendar.length >= 1);
    assert.ok(hr.data.gantt.length >= 1);
    assert.ok(hr.data.logbook.length >= 1);
    assert.ok(hr.data.tdu.length >= 1);
    const pitProfile = hr.data.profiles.find((p) => p.username === 'pit');
    assert.equal(pitProfile.skill_mesin, 86);
  });

  it('Dion (manajer_proyek) can edit/verify production logs, stock receipts, sales, outages, and 4W1H tasks + corn-grinding WA filter', async () => {
    const dionLogin = await request('POST', '/api/auth/login', { username: 'dion', pin: '1234' });
    assert.equal(dionLogin.status, 200);
    const dionToken = dionLogin.data.token;

    // 1. Edit & verify an existing production batch (e.g., fixing WA-imported 0 kg row)
    const prodList = await request('GET', '/api/production');
    const targetBatch = prodList.data.logs[0];
    const prodEdit = await request('PATCH', `/api/production/${targetBatch.id}`, {
      output_sak25: 3,
      weighed_kg: 70,
      moisture_dry_pct: 10.6,
      notes: 'Diverifikasi & diperbaiki oleh Dion',
    }, dionToken);
    assert.equal(prodEdit.status, 200);
    assert.equal(prodEdit.data.log.effective_kg, 70);
    assert.match(prodEdit.data.log.notes, /Diverifikasi/);

    // 2. Edit & delete stock receipt
    const rcv = await request('POST', '/api/inventory/receipts', {
      material_code: 'JAGUNG',
      weight_kg: 100,
      supplier: 'Uji Pemasok',
    }, dionToken);
    assert.equal(rcv.status, 201);
    const rcvEdit = await request('PATCH', `/api/inventory/receipts/${rcv.data.receipt.id}`, {
      weight_kg: 150,
      notes: 'Koreksi timbangan oleh Dion',
    }, dionToken);
    assert.equal(rcvEdit.status, 200);
    assert.equal(rcvEdit.data.receipt.weight_kg, 150);
    const rcvDel = await request('DELETE', `/api/inventory/receipts/${rcv.data.receipt.id}`, null, dionToken);
    assert.equal(rcvDel.status, 200);

    // 3. Edit & delete sale transaction
    const sale = await request('POST', '/api/sales', {
      customer_name: 'Pelanggan Uji',
      tx_type: 'Order',
      sak_25kg: 2,
    }, dionToken);
    assert.equal(sale.status, 201);
    const saleEdit = await request('PATCH', `/api/sales/${sale.data.transaction.id}`, {
      sak_25kg: 3,
      notes: 'Verifikasi nota Dion',
    }, dionToken);
    assert.equal(saleEdit.status, 200);
    assert.equal(saleEdit.data.transaction.sak_25kg, 3);
    const saleDel = await request('DELETE', `/api/sales/${sale.data.transaction.id}`, null, dionToken);
    assert.equal(saleDel.status, 200);

    // 4. Pure corn-grinding WA message should NOT create a 0-kg production_logs batch
    const cornWa = await request('POST', '/api/ai/wa-parse', {
      raw_text: '[12/7/26, 4:00:00 PM] Theo Timika: LAPORAN KEGIATAN PRODUKSI Nabire 7 Desember 2026 - Hasil penggilingan jagung hari ini: 8 karung',
    }, dionToken);
    assert.equal(cornWa.status, 200);
    assert.ok(!cornWa.data.candidates.some((c) => c.target_table === 'production_logs'));
    assert.ok(cornWa.data.candidates.some((c) => c.target_table === 'dynamic_records'));
  });

  it('GET /api/downloads/android-info & /api/downloads/android-apk serve release APK cleanly', async () => {
    const infoRes = await request('GET', '/api/downloads/android-info');
    assert.equal(infoRes.status, 200);
    assert.equal(infoRes.data.available, true);
    assert.equal(infoRes.data.version, '1.9.0');
    assert.ok(infoRes.data.files.length >= 1);
    assert.ok(infoRes.data.files[0].sha256.length === 64);

    const headRes = await fetch(`${baseUrl}/api/downloads/android-apk?variant=arm64`, { method: 'HEAD' });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get('content-type'), 'application/vnd.android.package-archive');
    assert.match(headRes.headers.get('content-disposition') || '', /MARTEN-KPG-v1\.9\.0-arm64\.apk/);
  });

  it('GET /api/framework serves complete 16-active + 1-archive MARTEN business framework (2027, QMS v1.4, PoC, Risks, Vendors, OAP)', async () => {
    const res = await request('GET', '/api/framework');
    assert.equal(res.status, 200);
    assert.equal(res.data.folder_ecosystem.length, 17);
    assert.equal(res.data.folder_ecosystem.filter((f) => !f.archived).length, 16);
    assert.ok(res.data.root_gdrive.total_indexed_files >= 1300);
    assert.equal(res.data.projection_2027.summary.base_total_sak, 26500);
    assert.equal(res.data.projection_2027.summary.stretch_total_sak, 38000);
    assert.equal(res.data.projection_2027.margin_allocation.length, 5);
    assert.ok(res.data.qms.sops.length >= 32);
    assert.equal(res.data.qms.training_modules.length, 15);
    assert.ok(res.data.farm_poc.trials.length >= 5);
    assert.ok(res.data.risks.length >= 11);
    assert.ok(res.data.supply_chain.vendors.length >= 13);
    assert.ok(res.data.marketing_and_competitors.competitors.length >= 8);
    assert.equal(res.data.oap_autonomy.observable_criteria.length, 4);
  });

  it('POST /api/framework/landed-cost & /api/framework/pig-weight compute Supply Chain & Gompertz calculators accurately', async () => {
    const lcJagung = await request('POST', '/api/framework/landed-cost', {
      mode: 'jagung_kontainer',
      local_nabire_rp: 6000,
      pipil_price_rp: 4700,
      sea_freight_rp: 11000000,
    });
    assert.equal(lcJagung.status, 200);
    assert.equal(lcJagung.data.scenario_a_tongkol.verdict, 'TIDAK LAYAK');
    assert.equal(lcJagung.data.scenario_b_pipil.verdict, 'TIPIS');
    assert.ok(lcJagung.data.scenario_b_pipil.landed_cost_per_kg < 6000);

    const lcIkan = await request('POST', '/api/framework/landed-cost', {
      mode: 'ikan_supiori',
      volume_kg: 2000,
      dry_price_rp: 5000,
      benchmark_makassar_rp: 11000,
    });
    assert.equal(lcIkan.status, 200);
    assert.ok(lcIkan.data.landed_cost_per_kg < 11000);

    const pig = await request('POST', '/api/framework/pig-weight', {
      chest_girth_cm: 110,
      body_length_cm: 120,
      age_days: 150,
    });
    assert.equal(pig.status, 200);
    assert.ok(pig.data.estimated_weight_kg > 100);
    assert.equal(pig.data.recommended_feed_kg_day, 3.5);
  });

  it('Supports CRUD for QMS NCR/CAPA, Farm PoC Trials, Business Risks, and SDM OAP Autonomy stages', async () => {
    const login = await request('POST', '/api/auth/login', { username: 'dion', pin: '1234' });
    const token = login.data.token;

    const ncr = await request('POST', '/api/framework/ncr', {
      batch_code: 'MRT-TEST-01',
      severity: 'Tinggi',
      description: 'Uji NCR otomatis pelet lembap',
      capa_action: 'Jemur ulang hingga kadar air <=11%',
    }, token);
    assert.equal(ncr.status, 201);
    const ncrUpd = await request('PATCH', `/api/framework/ncr/${ncr.data.ncr.id}`, { status: 'Selesai' }, token);
    assert.equal(ncrUpd.status, 200);
    assert.equal(ncrUpd.data.ncr.status, 'Selesai');

    const poc = await request('POST', '/api/framework/poc-trials', {
      kandang_name: 'Kandang Baterai Uji',
      feed_type: 'MARTEN Grower v9.1',
      phase: 'Grower',
      pig_count: 8,
      observation_days: 14,
      initial_weight_kg: 30,
      current_weight_kg: 40,
      intake_g_per_day: 2000,
    }, token);
    assert.equal(poc.status, 201);
    assert.ok(poc.data.trial.adg_g_per_day > 700);

    const risk = await request('POST', '/api/framework/risks', {
      title: 'Uji risiko logistik musim ombak',
      category: 'Supply Chain',
      likelihood: 4,
      impact: 4,
      mitigation: 'Buffer stok 35 hari',
    }, token);
    assert.equal(risk.status, 201);
    assert.equal(risk.data.risk.score, 16);

    const oap = await request('PATCH', '/api/framework/oap-autonomy/pit', {
      autonomy_stage: 'Lepas Sebagian',
      obs_proactive_report: true,
    }, token);
    assert.equal(oap.status, 200);
    assert.equal(oap.data.profile.autonomy_stage, 'Lepas Sebagian');
  });

  it('Runs all 6 Background Automations (incl. AUTO-06 bi-weekly doc sync), records runs & deduplicated alerts, and supports toggling/resolving', async () => {
    const login = await request('POST', '/api/auth/login', { username: 'admin', pin: '1234' }, null);
    const token = login.data.token;

    const initial = await request('GET', '/api/automations');
    assert.equal(initial.status, 200);
    assert.equal(initial.data.jobs.length, 6);
    const auto6 = initial.data.jobs.find((j) => j.job_key === 'doc_biweekly_sync');
    assert.ok(auto6);
    assert.equal(auto6.interval_minutes, 5040);

    const runAll = await request('POST', '/api/automations/run-all', { allow_live: false }, token);
    assert.equal(runAll.status, 200);
    assert.equal(runAll.data.total_executed, 6);
    assert.equal(runAll.data.succeeded, 6);
    assert.equal(runAll.data.failed, 0);

    const after = await request('GET', '/api/automations');
    assert.equal(after.status, 200);
    assert.ok(after.data.recent_runs.length >= 6);
    assert.ok(after.data.alerts.length >= 4);

    // Toggle interval & pause/resume a job
    const patchJob = await request('PATCH', '/api/automations/smart_reorder_guard', {
      enabled: false,
      interval_minutes: 90,
    }, token);
    assert.equal(patchJob.status, 200);
    assert.equal(patchJob.data.job.enabled, 0);
    assert.equal(patchJob.data.job.interval_minutes, 90);

    // Resolve an alert
    const firstAlertId = after.data.alerts[0].id;
    const resolveRes = await request('PATCH', `/api/automations/alerts/${firstAlertId}`, {
      status: 'Selesai',
    }, token);
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.data.alert.status, 'Selesai');

    // Root 23-folder scan endpoint works cleanly in snapshot fallback mode
    const rootScan = await request('POST', '/api/integrations/gdrive/refresh-root', { allow_live: false }, token);
    assert.equal(rootScan.status, 200);
    assert.ok(rootScan.data.total_scanned >= 1300);
  });

  it('Supports bulk-update (simpan massal) and bulk-delete on production logs with RBAC enforcement', async () => {
    // Create 2 temporary production batches to test bulk operations cleanly
    const b1 = await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-12-08',
        session: 'Pagi',
        variant: 'Grower',
        jagung_kg: 40,
        dedak_kg: 10.38,
        tepung_ikan_kg: 19.05,
        mineral10_kg: 0.71,
        pigmix_kg: 0.35,
        lignobond_kg: 0.14,
        output_sak25: 2.8,
        weighed_kg: 70,
        moisture_dry_pct: 10.8,
        operator_name: 'Pit',
        notes: 'Batch uji bulk 1',
      },
      theoToken
    );
    const b2 = await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-12-08',
        session: 'Siang',
        variant: 'Grower',
        jagung_kg: 40,
        dedak_kg: 10.38,
        tepung_ikan_kg: 19.05,
        mineral10_kg: 0.71,
        pigmix_kg: 0.35,
        lignobond_kg: 0.14,
        output_sak25: 2.8,
        weighed_kg: 70,
        moisture_dry_pct: 11.0,
        operator_name: 'Gabriel',
        notes: 'Batch uji bulk 2',
      },
      theoToken
    );
    assert.equal(b1.status, 201);
    assert.equal(b2.status, 201);
    const ids = [b1.data.log.id, b2.data.log.id];

    // Operator (pit) cannot bulk-update or bulk-delete
    const forbiddenUpdate = await request(
      'POST',
      '/api/production/bulk-update',
      { ids, mark_verified: true },
      pitToken
    );
    assert.equal(forbiddenUpdate.status, 403);

    const forbiddenDelete = await request(
      'POST',
      '/api/production/bulk-delete',
      { ids },
      pitToken
    );
    assert.equal(forbiddenDelete.status, 403);

    // PJ Pabrik (theo) can bulk-update (simpan massal)
    const upd = await request(
      'POST',
      '/api/production/bulk-update',
      {
        ids,
        qc_status: 'LOLOS QC',
        append_note: 'Verifikasi massal selesai',
      },
      theoToken
    );
    assert.equal(upd.status, 200);
    assert.equal(upd.data.updated_count, 2);

    // PJ Pabrik (theo) can bulk-delete
    const del = await request('POST', '/api/production/bulk-delete', { ids }, theoToken);
    assert.equal(del.status, 200);
    assert.equal(del.data.deleted_count, 2);
    assert.equal(del.data.deleted_codes.length, 2);
  });

  it('Default seed starts with 0 production_logs and upgrades purge old trial logs once while preserving new real batches', async () => {
    const cleanDb = createDatabase(':memory:');
    seedDatabase(cleanDb, { reset: true });
    const countClean = cleanDb.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt;
    assert.equal(countClean, 0);

    // Simulate legacy DB with trial rows and NO purge flag yet
    const legacyDb = createDatabase(':memory:');
    seedDatabase(legacyDb, { reset: true, includeTrialProductionLogs: true });
    legacyDb.prepare("DELETE FROM system_config WHERE key = 'production_logs_trial_purged_v1'").run();
    assert.ok(legacyDb.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt > 100);

    // First upgrade boot purges all trial production_logs cleanly
    seedDatabase(legacyDb, { reset: false });
    assert.equal(legacyDb.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt, 0);
    const flag = legacyDb.prepare("SELECT value FROM system_config WHERE key = 'production_logs_trial_purged_v1'").get();
    assert.equal(flag?.value, '1');

    // Subsequent real batch is preserved across restarts
    legacyDb.prepare(`
      INSERT INTO production_logs (
        batch_code, prod_date, expiry_date, session, variant,
        jagung_kg, dedak_kg, tepung_ikan_kg, mineral10_kg, pigmix_kg, lignobond_kg,
        total_input_kg, output_sak25, output_sak50, weighed_kg, effective_kg, yield_pct,
        inhouse_sak25, sold_sak25, sample_sak25,
        moisture_dough_pct, moisture_dry_pct, qc_status, water_temp_c, water_liters, conditioning_min,
        formula_max_diff, formula_compliant, flag, valid_batch, operator_name, notes
      ) VALUES (
        'MRT-REAL-001', '2026-12-10', '2027-03-10', 'Pagi', 'Grower',
        40, 10.38, 19.05, 0.71, 0.35, 0.14,
        70.63, 2.8, 0, 70, 70, 99.1,
        0, 0, 0,
        28, 10.8, 'LOLOS QC', 90, 11.2, 18,
        0.1, 1, '', 1, 'Gabriel', 'Batch riil pertama dari Kalkulator'
      )
    `).run();

    // Second restart MUST NOT delete real batches
    seedDatabase(legacyDb, { reset: false });
    assert.equal(legacyDb.prepare('SELECT COUNT(*) AS cnt FROM production_logs').get().cnt, 1);
    cleanDb.close();
    legacyDb.close();
  });

  it('Serves 7 custom chart datasets and 4 synchronized technical specification docs (xlsx/pdf/docx/md)', async () => {
    const ds = await request('GET', '/api/analytics/custom-datasets');
    assert.equal(ds.status, 200);
    for (const key of ['production', 'inventory', 'sales', 'formulas', 'hr', 'outages', 'tasks']) {
      assert.ok(Array.isArray(ds.data.datasets[key]), `dataset ${key} should be an array`);
    }
    assert.ok(ds.data.datasets.inventory.length >= 6);
    assert.ok(ds.data.datasets.formulas.length >= 3);

    const docs = await request('GET', '/api/docs/spesifikasi-awal');
    assert.equal(docs.status, 200);
    assert.equal(docs.data.files.length, 4);
    assert.equal(docs.data.folder_name, '22_Aplikasi');
    for (const f of docs.data.files) {
      assert.equal(f.available_local, true);
      assert.ok(f.gdrive_url.startsWith('https://drive.google.com/'));
    }

    const dl = await fetch(`${baseUrl}/api/docs/spesifikasi-awal/Dokumen_Teknis_URS_ARS_ePabrik_MARTEN_v1.1.xlsx`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(dl.status, 200);
    const buf = await dl.arrayBuffer();
    assert.ok(buf.byteLength > 20000);
  });

  // #32 — P0: 16 Active Folders & Archive Exclusion from Version Sprawl
  it('P0: Excludes _Arsip and 99_Arsip_Non_ePabrik files from GDrive version sprawl detection', async () => {
    const { getDb } = require('../src/db/database');
    const { isArchivedDrivePath } = require('../src/services/googleConnector');
    const db = getDb();

    assert.equal(isArchivedDrivePath({ subfolder_code: '99_Arsip_Non_ePabrik', name: 'Draft_v1.xlsx' }), true);
    assert.equal(isArchivedDrivePath({ subfolder_code: '01_Formulasi', relative_path: '01_Formulasi/_Arsip/Old_v2.xlsx', name: 'Old_v2.xlsx' }), true);
    assert.equal(isArchivedDrivePath({ subfolder_code: '22_Aplikasi', relative_path: '22_Aplikasi/URS_v1.1.pdf', name: 'URS_v1.1.pdf' }), false);

    db.prepare(`
      INSERT OR REPLACE INTO gdrive_files (file_id, name, mime_type, size_bytes, modified_time, web_url, category, subfolder_code, relative_path, domain_bisnis)
      VALUES
        ('test-arch-1', 'ArchivedUniqueDoc_v1.xlsx', 'application/vnd.ms-excel', 100, '2026-01-01', 'https://drive.google.com/file/d/test-arch-1/view', 'Arsip', '99_Arsip_Non_ePabrik', '99_Arsip_Non_ePabrik/ArchivedUniqueDoc_v1.xlsx', 'Arsip'),
        ('test-arch-2', 'ArchivedUniqueDoc_v2.xlsx', 'application/vnd.ms-excel', 100, '2026-02-01', 'https://drive.google.com/file/d/test-arch-2/view', 'Arsip', '01_Formulasi', '01_Formulasi/_Arsip/ArchivedUniqueDoc_v2.xlsx', 'Sains & Formulasi')
    `).run();

    const ai = await request('POST', '/api/ai/gdrive-analyze', {}, adminToken);
    assert.equal(ai.status, 200);
    assert.ok(ai.data.archived_skipped >= 2);
    const hasArchivedSprawl = (ai.data.version_sprawl || []).some((g) => /archiveduniquedoc/i.test(g.group_name));
    assert.equal(hasArchivedSprawl, false);
  });

  // #33 — P0: TDU Pelet (Rendam, Pilihan 3 Palung, Intake Harian)
  it('P0: TDU Pelet CRUD computes soak stability (<5m excluded from avg), 3-trough winner, and % body weight intake', async () => {
    const soakPass = await request(
      'POST',
      '/api/tdu-pellet/soak',
      {
        test_date: '2026-12-09',
        batch_code: 'MRT-TDU-01',
        brand: 'MARTEN',
        variant: 'Grower',
        treatment: 'Lignobond 0.1%',
        pellets_tested: 10,
        intact_5m: 10,
        intact_10m: 9,
        intact_15m: 8,
        intact_30m: 4,
      },
      theoToken
    );
    assert.equal(soakPass.status, 201);
    assert.equal(soakPass.data.test.soak_stability_minutes, 15);
    assert.equal(soakPass.data.test.passed, 1);

    const soakFail = await request(
      'POST',
      '/api/tdu-pellet/soak',
      {
        test_date: '2026-12-09',
        batch_code: 'MRT-TDU-02',
        brand: 'MARTEN',
        variant: 'Grower',
        treatment: 'Lem tapioka',
        pellets_tested: 10,
        intact_5m: 3,
        intact_10m: 0,
        intact_15m: 0,
        intact_30m: 0,
      },
      theoToken
    );
    assert.equal(soakFail.status, 201);
    assert.equal(soakFail.data.test.soak_stability_minutes, 0);
    assert.equal(soakFail.data.test.passed, 0);
    // Average for MARTEN must exclude the failed (<5m) test, remaining 15.0 min
    assert.equal(soakFail.data.summary.soak.marten_avg_minutes, 15);

    const pref = await request(
      'POST',
      '/api/tdu-pellet/preference',
      {
        test_date: '2026-12-09',
        pen_code: 'K3',
        pig_count: 6,
        variant: 'Grower',
        trough_a_label: 'MARTEN Kontrol',
        trough_b_label: 'CP Grower',
        trough_c_label: 'MARTEN + Tetes 2%',
        offered_kg_each: 2.0,
        leftover_a_kg: 0.6,
        leftover_b_kg: 0.9,
        leftover_c_kg: 0.2,
      },
      theoToken
    );
    assert.equal(pref.status, 201);
    assert.equal(pref.data.test.consumed_c_kg, 1.8);
    assert.equal(pref.data.test.pct_c, 90);
    assert.equal(pref.data.test.winner_trough, 'C');

    const intake = await request(
      'POST',
      '/api/tdu-pellet/intake',
      {
        record_date: '2026-12-09',
        batch_code: 'MRT-TDU-01',
        treatment: 'Lignobond 0.1%',
        variant: 'Grower',
        pen_or_crate: 'C4-01',
        pig_count: 4,
        avg_weight_kg: 40,
        offered_kg: 8.0,
        leftover_kg: 1.6,
        day_number: 3,
      },
      theoToken
    );
    assert.equal(intake.status, 201);
    assert.equal(intake.data.log.net_intake_kg, 6.4);
    assert.equal(intake.data.log.intake_per_pig_kg, 1.6);
    assert.equal(intake.data.log.pct_body_weight, 4);

    const getAll = await request('GET', '/api/tdu-pellet');
    assert.equal(getAll.status, 200);
    assert.ok(getAll.data.soak_tests.length >= 2);
    assert.ok(getAll.data.preference_tests.length >= 1);
    assert.ok(getAll.data.intake_logs.length >= 1);
  });

  // #34 — P0: Weighed Guard (>3% deviation between weighed_kg and nominal sacks)
  it('P0: POST /api/production flags weight_variance.warning when |weighed_kg - nominal_kg| > 3%', async () => {
    const warnRes = await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-12-10',
        batch_code: 'MRT-WG-WARN',
        session: 'Pagi',
        variant: 'Grower',
        jagung_kg: 56.69,
        dedak_kg: 14.71,
        tepung_ikan_kg: 27,
        mineral10_kg: 1,
        pigmix_kg: 0.5,
        lignobond_kg: 0.1,
        output_sak25: 4, // nominal = 100 kg
        weighed_kg: 112, // +12% deviation (>3%)
        moisture_dry_pct: 10.6,
      },
      theoToken
    );
    assert.equal(warnRes.status, 201);
    assert.equal(warnRes.data.weight_variance.warning, true);
    assert.equal(warnRes.data.weight_variance.diff_pct, 12);

    const okRes = await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-12-10',
        batch_code: 'MRT-WG-OK',
        session: 'Siang',
        variant: 'Grower',
        jagung_kg: 56.69,
        dedak_kg: 14.71,
        tepung_ikan_kg: 27,
        mineral10_kg: 1,
        pigmix_kg: 0.5,
        lignobond_kg: 0.1,
        output_sak25: 4, // nominal = 100 kg
        weighed_kg: 99, // 1% deviation (<=3%)
        moisture_dry_pct: 10.6,
      },
      theoToken
    );
    assert.equal(okRes.status, 201);
    assert.equal(okRes.data.weight_variance.warning, false);
    assert.equal(okRes.data.weight_variance.diff_pct, 1);
  });

  // #35 — P1 (WO-06): Gate D1 Raw Material Inspection & Auto-NCR Draft
  it('P1 (WO-06): Only qc_gate_status=LULUS adds usable inventory; TOLAK_RETUR auto-creates supplier NCR draft', async () => {
    const beforeInv = (await request('GET', '/api/inventory')).data.items.find((x) => x.code === 'JAGUNG').current_kg;

    const quarantine = await request(
      'POST',
      '/api/inventory/receipts',
      {
        receipt_date: '2026-12-10',
        material_code: 'JAGUNG',
        weight_kg: 250,
        supplier: 'Petani Uji Karantina',
        lot_code: 'LOT-JAG-QUAR-01',
        moisture_pct: 16.5,
        qc_gate_status: 'KARANTINA',
      },
      theoToken
    );
    assert.equal(quarantine.status, 201);
    const afterQuar = quarantine.data.inventory.items.find((x) => x.code === 'JAGUNG').current_kg;
    assert.equal(afterQuar, beforeInv);

    const rejected = await request(
      'POST',
      '/api/inventory/receipts',
      {
        receipt_date: '2026-12-10',
        material_code: 'JAGUNG',
        weight_kg: 300,
        supplier: 'Pemasok Berjamur',
        lot_code: 'LOT-JAG-REJ-01',
        visual_ok: false,
        odor_ok: false,
        moisture_pct: 19.2,
        aflatoxin_rapid_test: 'Positif',
        qc_gate_status: 'TOLAK_RETUR',
        auto_create_ncr: true,
      },
      theoToken
    );
    assert.equal(rejected.status, 201);
    assert.ok(rejected.data.ncr_draft && rejected.data.ncr_draft.ncr_number.startsWith('NCR-D1-'));
    const afterRej = rejected.data.inventory.items.find((x) => x.code === 'JAGUNG').current_kg;
    assert.equal(afterRej, beforeInv);

    const passed = await request(
      'POST',
      '/api/inventory/receipts',
      {
        receipt_date: '2026-12-10',
        material_code: 'JAGUNG',
        weight_kg: 150,
        supplier: 'Petani Lagari',
        lot_code: 'LOT-JAG-PASS-01',
        moisture_pct: 12.8,
        coa_number: 'COA-2026-99',
        qc_gate_status: 'LULUS',
      },
      theoToken
    );
    assert.equal(passed.status, 201);
    const afterPass = passed.data.inventory.items.find((x) => x.code === 'JAGUNG').current_kg;
    assert.equal(afterPass, Number((beforeInv + 150).toFixed(1)));
  });

  // #36 — P1 (WO-08): QC Hold/Rework Locks Sales (409) & Rework Child Batch Lineage
  it('P1 (WO-08): HOLD batch blocks sales with 409 Conflict and POST /production/:id/rework creates linked child batch', async () => {
    const batchRes = await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-12-10',
        batch_code: 'MRT-HOLD-01',
        variant: 'Grower',
        jagung_kg: 56.69,
        dedak_kg: 14.71,
        tepung_ikan_kg: 27,
        mineral10_kg: 1,
        pigmix_kg: 0.5,
        lignobond_kg: 0.1,
        output_sak25: 4,
        moisture_dry_pct: 11.0,
        raw_lot_codes: ['LOT-JAG-PASS-01'],
      },
      theoToken
    );
    const batchId = batchRes.data.log.id;

    const holdRes = await request(
      'PATCH',
      `/api/production/${batchId}/release`,
      { qc_release_status: 'HOLD', fines_pct: 7.5, pdi_pct: 84.0, retained_sample_location: 'Rak B-02' },
      theoToken
    );
    assert.equal(holdRes.status, 200);
    assert.equal(holdRes.data.log.qc_release_status, 'HOLD');
    assert.equal(holdRes.data.log.fines_pct, 7.5);

    const blockedSale = await request(
      'POST',
      '/api/sales',
      {
        tx_date: '2026-12-10',
        customer_name: 'Peternak Uji Blokir',
        tx_type: 'Order',
        variant: 'Grower',
        sak_25kg: 2,
        batch_code: 'MRT-HOLD-01',
      },
      theoToken
    );
    assert.equal(blockedSale.status, 409);

    const reworkRes = await request(
      'POST',
      `/api/production/${batchId}/rework`,
      { batch_code: 'MRT-HOLD-01-RW1', output_sak25: 3.8, fines_pct: 2.1, pdi_pct: 94.5 },
      theoToken
    );
    assert.equal(reworkRes.status, 201);
    assert.equal(reworkRes.data.rework_batch.parent_batch_id, batchId);
    assert.equal(reworkRes.data.rework_batch.qc_release_status, 'RELEASED');
  });

  // #37 — P1 (WO-08): External Lab Proximate & SNI Compliance Check
  it('P1 (WO-08): External lab results evaluate SNI compliance (aflatoxin <=50 ppb, mixer CV <10%)', async () => {
    const failLab = await request(
      'POST',
      '/api/lab-tests',
      {
        test_date: '2026-12-10',
        batch_code: 'MRT-HOLD-01',
        lab_name: 'Lab Uji Mutu Pakan',
        variant: 'Grower',
        cp_pct: 17.4,
        cf_pct: 6.2,
        moisture_pct: 10.9,
        aflatoxin_ppb: 62, // > 50 ppb violation
        mixer_cv_pct: 11.4, // >= 10% violation
      },
      theoToken
    );
    assert.equal(failLab.status, 201);
    assert.equal(failLab.data.result.sni_compliant, 0);
    assert.ok(failLab.data.evaluation.issues.length >= 2);

    const okLab = await request(
      'POST',
      '/api/lab-tests',
      {
        test_date: '2026-12-10',
        batch_code: 'MRT-HOLD-01-RW1',
        lab_name: 'Lab Uji Mutu Pakan',
        variant: 'Grower',
        cp_pct: 17.5,
        cf_pct: 5.8,
        moisture_pct: 10.5,
        aflatoxin_ppb: 12,
        mixer_cv_pct: 6.4,
        pdi_pct: 94.5,
      },
      theoToken
    );
    assert.equal(okLab.status, 201);
    assert.equal(okLab.data.result.sni_compliant, 1);
  });

  // #38 — P1 (WO-12): FEFO Finished Goods Ordering & Lot Stock Deduction on Sales
  it('P1 (WO-12): GET /api/finished-goods/lots orders strictly FEFO and sales deduct remaining_sak25', async () => {
    await request(
      'POST',
      '/api/production',
      {
        prod_date: '2026-10-01',
        batch_code: 'MRT-FEFO-OLD',
        variant: 'Grower',
        jagung_kg: 56.69,
        dedak_kg: 14.71,
        tepung_ikan_kg: 27,
        mineral10_kg: 1,
        pigmix_kg: 0.5,
        lignobond_kg: 0.1,
        output_sak25: 10,
        moisture_dry_pct: 10.4,
        raw_lot_codes: ['LOT-JAG-PASS-01'],
      },
      theoToken
    );

    const lotsRes = await request('GET', '/api/finished-goods/lots?status=RELEASED&onlyAvailable=1');
    assert.equal(lotsRes.status, 200);
    assert.ok(lotsRes.data.lots.length >= 1);
    // Verify strictly ascending expiry_date order (FEFO)
    for (let i = 1; i < lotsRes.data.lots.length; i++) {
      assert.ok(lotsRes.data.lots[i - 1].expiry_date <= lotsRes.data.lots[i].expiry_date);
    }

    const saleRes = await request(
      'POST',
      '/api/sales',
      {
        tx_date: '2026-12-10',
        customer_name: 'Bapak Yosep Nabire',
        tx_type: 'Order',
        variant: 'Grower',
        sak_25kg: 3,
        batch_code: 'MRT-FEFO-OLD',
      },
      theoToken
    );
    assert.equal(saleRes.status, 201);
    assert.equal(saleRes.data.transaction.batch_code, 'MRT-FEFO-OLD');

    const lotsAfter = await request('GET', '/api/finished-goods/lots?status=RELEASED');
    const oldLot = lotsAfter.data.lots.find((l) => l.batch_code === 'MRT-FEFO-OLD');
    assert.equal(oldLot.remaining_sak25, 7);
    assert.equal(oldLot.sold_sak25, 3);
  });

  // #39 — P1 (WO-12): End-to-End Traceability & Mock Recall Markdown Report
  it('P1 (WO-12): GET /api/traceability/:batchCode returns upstream-to-downstream tree and Mock Recall report', async () => {
    const trace = await request('GET', '/api/traceability/MRT-FEFO-OLD');
    assert.equal(trace.status, 200);
    assert.equal(trace.data.batch.batch_code, 'MRT-FEFO-OLD');
    assert.ok(trace.data.upstream.raw_material_receipts.some((r) => r.lot_code === 'LOT-JAG-PASS-01'));
    assert.ok(trace.data.downstream.affected_customers.some((c) => /Yosep Nabire/i.test(c.customer_name)));
    assert.equal(trace.data.downstream.total_distributed_sak25, 3);

    const md = await request('GET', '/api/traceability/MRT-FEFO-OLD/recall-report?format=md');
    assert.equal(md.status, 200);
    assert.match(String(md.data), /LAPORAN MOCK RECALL/);
    assert.match(String(md.data), /MRT-FEFO-OLD/);
    assert.match(String(md.data), /Yosep Nabire/);
  });

  // #40 — P1 (WO-13): Regulatory Tracker & 60-Day Expiry Alert in AUTO-04
  it('P1 (WO-13): Regulatory compliance CRUD and AUTO-04 watchdog alert <=60 days before expiry', async () => {
    const listRes = await request('GET', '/api/regulatory');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.items.length >= 6);
    assert.match(listRes.data.legal_folder_url, /1bWuh6ulOfLHYypM5q4OspdOtZpPTXn-0/);

    const soonDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const created = await request(
      'POST',
      '/api/regulatory',
      {
        reg_code: 'UJI_EXP_60D',
        title: 'Izin Uji Kadaluarsa 20 Hari',
        authority: 'Kementan',
        status: 'Aktif',
        expiry_date: soonDate,
      },
      theoToken
    );
    assert.equal(created.status, 201);

    const runAuto4 = await request('POST', '/api/automations/qms_qc_pm_watchdog/run', {}, theoToken);
    assert.equal(runAuto4.status, 200);
    assert.ok(runAuto4.data.details.regulatory_expiring >= 1);
  });

  // #41 — P2 (WO-07): Preprocess Logs (Corn Drying Moisture >14% Alarm & EM4)
  it('P2 (WO-07): POST /api/preprocess flags moisture >14% alarm and links into batch traceability', async () => {
    const alarmRes = await request(
      'POST',
      '/api/preprocess',
      {
        log_date: '2026-12-10',
        process_type: 'Pengeringan Jagung',
        batch_code: 'MRT-FEFO-OLD',
        material_code: 'JAGUNG',
        wet_weight_kg: 220,
        dry_weight_kg: 195,
        moisture_start_pct: 22.0,
        moisture_end_pct: 15.2,
        duration_hours: 6,
      },
      pitToken
    );
    assert.equal(alarmRes.status, 201);
    assert.equal(alarmRes.data.log.alarm_flag, 1);

    const trace = await request('GET', '/api/traceability/MRT-FEFO-OLD');
    assert.ok(trace.data.upstream.preprocess_logs.length >= 1);
  });

  // #42 — P2 (WO-10): Equipment Calibrations & Critical Spareparts Reorder Alert
  it('P2 (WO-10): Calibrations & Critical Spareparts CRUD flag low-stock spareparts automatically', async () => {
    const calRes = await request('GET', '/api/calibrations');
    assert.equal(calRes.status, 200);
    assert.ok(calRes.data.items.length >= 4);

    const spRes = await request('GET', '/api/spareparts');
    assert.equal(spRes.status, 200);
    assert.ok(spRes.data.items.length >= 6);
    assert.ok(spRes.data.low_stock_count >= 1);

    const newSp = await request(
      'POST',
      '/api/spareparts',
      {
        part_code: 'PART-TEST-BRG',
        part_name: 'Bearing Roller Uji',
        machine_code: 'AGR-LET180B',
        category: 'Bearing',
        current_qty: 1,
        min_stock_qty: 3,
      },
      theoToken
    );
    assert.equal(newSp.status, 201);
    assert.equal(newSp.data.item.needs_reorder, true);
    assert.equal(newSp.data.item.stock_status, 'Pesan Ulang');
  });

  // #43 — P2 (WO-10): Shift Safety LOTO Checklists & Vehicle ASF Biosecurity Logs
  it('P2 (WO-10): Shift LOTO safety checklists & vehicle ASF biosecurity logs enforce auth and audit trail', async () => {
    const loto = await request(
      'POST',
      '/api/safety-checklists',
      {
        check_date: '2026-12-10',
        shift: 'Shift 1',
        machine_code: 'AGR-LET180B',
        loto_verified: true,
        magnet_cleaned: true,
        screen_intact: true,
        apd_complete: true,
        single_pellet_rule_ok: true,
        emergency_stop_tested: true,
      },
      pitToken
    );
    assert.equal(loto.status, 201);
    assert.equal(loto.data.item.overall_status, 'AMAN');

    const bio = await request(
      'POST',
      '/api/biosecurity',
      {
        visit_date: '2026-12-10',
        vehicle_plate: 'PA 8123 KM',
        driver_name: 'Budi',
        origin_location: 'Lagari',
        purpose: 'Pengiriman Bahan Baku',
        disinfectant_sprayed: true,
        footbath_used: true,
      },
      pitToken
    );
    assert.equal(bio.status, 201);
    assert.equal(bio.data.item.cleared_to_enter, 1);
  });

  // #44 — P2 (WO-16): Idempotent Offline Batch Sync & Emergency Stop Enforcement
  it('P2 (WO-16): POST /api/sync/offline-batch deduplicates client_op_id and blocks production during Emergency Stop', async () => {
    const opPayload = {
      operations: [
        {
          client_op_id: 'flutter-op-unique-001',
          type: 'production',
          payload: {
            prod_date: '2026-12-10',
            batch_code: 'MRT-OFFLINE-001',
            variant: 'Grower',
            jagung_kg: 56.69,
            dedak_kg: 14.71,
            tepung_ikan_kg: 27,
            mineral10_kg: 1,
            pigmix_kg: 0.5,
            lignobond_kg: 0.1,
            output_sak25: 4,
            moisture_dry_pct: 10.7,
          },
        },
        {
          client_op_id: 'flutter-rcpt-unique-001',
          type: 'receipt',
          payload: {
            receipt_date: '2026-12-10',
            material_code: 'BEKATUL',
            weight_kg: 100,
            qc_gate_status: 'LULUS',
          },
        },
      ],
    };

    const first = await request('POST', '/api/sync/offline-batch', opPayload, theoToken);
    assert.equal(first.status, 200);
    assert.equal(first.data.applied, 2);
    assert.equal(first.data.duplicate_skipped, 0);

    // Resend exact same operations — must be idempotently skipped!
    const second = await request('POST', '/api/sync/offline-batch', opPayload, theoToken);
    assert.equal(second.status, 200);
    assert.equal(second.data.applied, 0);
    assert.equal(second.data.duplicate_skipped, 2);

    // Activate Emergency Stop -> new offline production batch must be blocked
    await request('POST', '/api/emergency-stop', { active: true, reason: 'Uji blokir offline sync' }, pakEngToken);
    const blocked = await request(
      'POST',
      '/api/sync/offline-batch',
      {
        operations: [
          {
            client_op_id: 'flutter-op-blocked-002',
            type: 'production',
            payload: { prod_date: '2026-12-10', batch_code: 'MRT-BLOCKED', output_sak25: 2 },
          },
        ],
      },
      theoToken
    );
    assert.equal(blocked.status, 200);
    assert.equal(blocked.data.errors, 1);
    assert.match(blocked.data.results[0].error, /EMERGENCY STOP/i);

    // Clear Emergency Stop
    await request('POST', '/api/emergency-stop', { active: false }, pakEngToken);
  });

  // #45 — HR Skill Relevance: Relevant / Not Relevant per item & global Non-Pabrik toggle
  it('HR Skill Relevance: disables avg_skill when all items Not Relevant and computes average only across relevant skills', async () => {
    const createNonFactory = await request(
      'POST',
      '/api/hr/profiles',
      {
        full_name: 'Staf Pemasaran Test',
        role_title: 'Penjualan & Pemasaran',
        department: 'Komersial & Kas',
        skill_assessment_enabled: false,
        skill_formulasi: 0,
        skill_sop_air_panas: 0,
        skill_mesin: 0,
        skill_k3_listrik: 0,
        skill_qc_yield: 100,
        skill_manajemen: 100,
      },
      theoToken
    );
    assert.equal(createNonFactory.status, 201);
    const uname = createNonFactory.data.profile.username;
    assert.equal(createNonFactory.data.profile.skill_assessment_enabled, 0);
    assert.equal(createNonFactory.data.profile.avg_skill, null);
    assert.equal(createNonFactory.data.profile.has_relevant_skills, false);

    // Enable only 2 non-production skills (QC & Manajemen = 100, 100) while keeping 4 factory skills Not Relevant
    const patchPartial = await request(
      'PATCH',
      `/api/hr/profiles/${uname}`,
      {
        skill_assessment_enabled: true,
        skill_relevance: {
          skill_formulasi: false,
          skill_sop_air_panas: false,
          skill_mesin: false,
          skill_k3_listrik: false,
          skill_qc_yield: true,
          skill_manajemen: true,
        },
      },
      theoToken
    );
    assert.equal(patchPartial.status, 200);
    assert.equal(patchPartial.data.profile.relevant_skill_count, 2);
    assert.equal(patchPartial.data.profile.avg_skill, 100);

    // Clean up test staff
    await request('DELETE', `/api/hr/profiles/${uname}`, null, theoToken);
  });

  // #46 — Technical Specs & Living Dissertation Sync (instant button + bi-weekly schedule metadata)
  it('POST /api/docs/spesifikasi-awal/sync updates specs manifest and generates Dissertation DOCX & AI-Handoff MD', async () => {
    const syncRes = await request('POST', '/api/docs/spesifikasi-awal/sync', {}, adminToken);
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.data.ok, true);
    assert.ok(syncRes.data.last_synced_at);
    assert.ok(syncRes.data.next_scheduled_sync_at);
    assert.ok(syncRes.data.sqlite_table_count >= 35);

    const specs = await request('GET', '/api/docs/spesifikasi-awal');
    assert.equal(specs.status, 200);
    assert.ok(specs.data.last_synced_at);
    assert.match(specs.data.sync_schedule, /2x seminggu/i);
  });

  // #47 — Living Dissertation S3 Hub (PBPM/PALM/ASSET+STES=Abad21), downloads & Multi-AI feedback CRUD
  it('GET /api/dissertation serves PBPM/PALM/ASSET+STES=Abad21, SE Consultant assessment, downloads & Multi-AI feedback CRUD', async () => {
    const diss = await request('GET', '/api/dissertation');
    assert.equal(diss.status, 200);
    assert.equal(diss.data.conceptual_pillars.length, 3);
    assert.ok(diss.data.conceptual_pillars.some((p) => p.code === 'PBPM'));
    assert.ok(diss.data.conceptual_pillars.some((p) => p.code === 'PALM'));
    assert.ok(diss.data.conceptual_pillars.some((p) => p.code === 'ASSET+STES=Abad21'));
    assert.ok(diss.data.consultant_assessment.team_profile.length >= 4);
    assert.ok(diss.data.measurement_instruments.length >= 6);

    const addFb = await request(
      'POST',
      '/api/dissertation/feedback',
      {
        source_platform: 'Claude.ai',
        target_chapter: 'Bab II — Kerangka Teori (PBPM/PALM/STES)',
        title: 'Sintesis Literatur Indigenous Data Sovereignty & PALM',
        content_md: 'Integrasi CARE Principles memperkuat dimensi budaya pada ASSET (Alam-Manusia-Budaya).',
        tags: 'PBPM, CARE, PALM',
        auto_sync: true,
      },
      adminToken
    );
    assert.equal(addFb.status, 201);
    const fbId = addFb.data.feedback.id;
    assert.ok(fbId > 0);

    // Download AI-Handoff Markdown & DOCX
    const dlMd = await fetch(`${baseUrl}/api/dissertation/download/Disertasi_S3_ePabrik_MARTEN_AI_Handoff.md`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(dlMd.status, 200);
    const mdBody = await dlMd.text();
    assert.match(mdBody, /ASSET \(Alam–Manusia–Budaya\) \+ STES = Abad21/);
    assert.match(mdBody, /Sintesis Literatur Indigenous Data Sovereignty & PALM/);

    const dlDocx = await fetch(`${baseUrl}/api/dissertation/download/Disertasi_S3_ePabrik_MARTEN_PBPM_PALM_STES.docx`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(dlDocx.status, 200);
    const docxBuf = Buffer.from(await dlDocx.arrayBuffer());
    assert.ok(docxBuf.length > 5000);

    // Delete feedback entry cleanly
    const delFb = await request('DELETE', `/api/dissertation/feedback/${fbId}`, null, adminToken);
    assert.equal(delFb.status, 200);
    assert.equal(delFb.data.deleted, true);
  });

  // #48 — Dynamic Automations Count & Custom Automation CRUD (AUTO-07+)
  it('Supports adding/running/deleting custom automations and dynamically propagates total count across /automations & /framework', async () => {
    const createAuto = await request(
      'POST',
      '/api/automations',
      {
        name: 'Pantau Harga Jagung Lokal Nabire Mingguan',
        description: 'Mengecek perubahan harga beli jagung lokal setiap minggu.',
        gdrive_sources: '04_Supply_Chain',
        dev_impact: 'Menjaga stabilitas HPP formulasi pakan lokal.',
        interval_minutes: 10080,
      },
      adminToken
    );
    assert.equal(createAuto.status, 201);
    const jobKey = createAuto.data.job.job_key;
    assert.equal(createAuto.data.job.code, 'AUTO-07');

    const autoDash = await request('GET', '/api/automations');
    assert.equal(autoDash.data.summary.total_jobs, 7);

    const fw = await request('GET', '/api/framework');
    assert.equal(fw.data.executive_summary.total_automations, 7);

    const runCustom = await request('POST', `/api/automations/${jobKey}/run`, {}, theoToken);
    assert.equal(runCustom.status, 200);
    assert.equal(runCustom.data.ok, true);

    const delCustom = await request('DELETE', `/api/automations/${jobKey}`, null, adminToken);
    assert.equal(delCustom.status, 200);
    assert.equal(delCustom.data.deleted, true);

    const autoAfter = await request('GET', '/api/automations');
    assert.equal(autoAfter.data.summary.total_jobs, 6);
  });

  // #49 — Account Settings: /auth/me profile + RBAC, /auth/logout audit, & Admin vs Non-Admin /audit-logs scoping
  it('Account Settings: /auth/me returns full profile & RBAC, /auth/logout audits event, and /audit-logs scopes admin vs non-admin', async () => {
    const meAdmin = await request('GET', '/api/auth/me', null, adminToken);
    assert.equal(meAdmin.status, 200);
    assert.equal(meAdmin.data.is_super_admin, true);
    assert.equal(meAdmin.data.is_admin, true);
    assert.ok(meAdmin.data.profile.full_name);
    assert.ok(meAdmin.data.permissions.length >= 1);

    // Operator login (non-admin)
    const opLogin = await request('POST', '/api/auth/login', { username: 'gabriel', pin: '1234' });
    assert.equal(opLogin.status, 200);
    const opToken = opLogin.data.token;

    const meOp = await request('GET', '/api/auth/me', null, opToken);
    assert.equal(meOp.status, 200);
    assert.equal(meOp.data.is_admin, false);

    // Admin sees all users' logs including gabriel
    const adminLogs = await request('GET', '/api/audit-logs?actor=gabriel', null, adminToken);
    assert.equal(adminLogs.status, 200);
    assert.equal(adminLogs.data.is_admin, true);
    assert.equal(adminLogs.data.scope, 'all_users');
    assert.ok(adminLogs.data.logs.some((l) => l.username === 'gabriel'));

    // Non-admin only sees own logs even if passing ?actor=theo
    const opLogs = await request('GET', '/api/audit-logs?actor=theo', null, opToken);
    assert.equal(opLogs.status, 200);
    assert.equal(opLogs.data.is_admin, false);
    assert.equal(opLogs.data.scope, 'own_only');
    assert.ok(opLogs.data.logs.every((l) => l.username === 'gabriel' || l.full_name === opLogin.data.user.full_name));

    // Logout records audit event
    const logoutRes = await request('POST', '/api/auth/logout', {}, opToken);
    assert.equal(logoutRes.status, 200);
    const afterLogout = await request('GET', '/api/audit-logs?actor=gabriel&q=LOGOUT', null, adminToken);
    assert.ok(afterLogout.data.logs.some((l) => l.action === 'LOGOUT' && l.username === 'gabriel'));
  });

  // #50 — RBAC: Unauthenticated access to sensitive GET endpoints is blocked with 401
  it('RBAC: rejects unauthenticated access to sensitive endpoints with 401 while keeping public endpoints accessible', async () => {
    for (const ep of ['/api/dashboard', '/api/sales', '/api/hr', '/api/automations', '/api/dissertation', '/api/admin/users']) {
      const res = await request('GET', ep, null, null);
      assert.equal(res.status, 401, `${ep} should require auth (401)`);
    }
    const pubUsers = await request('GET', '/api/auth/users', null, null);
    assert.equal(pubUsers.status, 200);
    assert.ok(pubUsers.data.users.some((u) => u.username === 'admin' && u.role === 'admin'));
  });

  // #51 — RBAC: Super Admin (admin) has 100% access + exclusive User Management CRUD
  it('RBAC: Super Admin manages users/roles/PINs exclusively; non-admin roles receive 403 on /api/admin/users', async () => {
    for (const tok of [theoToken, dionToken, pakEngToken, shantiToken, pitToken, jerryToken]) {
      const denied = await request('GET', '/api/admin/users', null, tok);
      assert.equal(denied.status, 403);
    }

    const list = await request('GET', '/api/admin/users', null, adminToken);
    assert.equal(list.status, 200);
    assert.ok(list.data.users.length >= 9);
    assert.equal(list.data.roles.length, 9);

    const created = await request(
      'POST',
      '/api/admin/users',
      { username: 'budi_test', full_name: 'Budi Uji', role: 'operator', pin: '4321' },
      adminToken
    );
    assert.equal(created.status, 201);
    const uid = created.data.user.id;

    // Login with new user & PIN
    const loginNew = await request('POST', '/api/auth/login', { username: 'budi_test', pin: '4321' }, null);
    assert.equal(loginNew.status, 200);
    assert.equal(loginNew.data.rbac.role, 'operator');

    // Admin promotes role & resets PIN
    const patched = await request(
      'PATCH',
      `/api/admin/users/${uid}`,
      { role: 'supervisor', reset_pin: '8888' },
      adminToken
    );
    assert.equal(patched.status, 200);
    assert.equal(patched.data.user.role, 'supervisor');

    const loginReset = await request('POST', '/api/auth/login', { username: 'budi_test', pin: '8888' }, null);
    assert.equal(loginReset.status, 200);

    // Admin deletes temporary user cleanly
    const del = await request('DELETE', `/api/admin/users/${uid}`, null, adminToken);
    assert.equal(del.status, 200);
    assert.equal(del.data.deleted, true);
  });

  // #52 — RBAC: Dashboard, Formulas, Inventory, Sales & Custom Datasets mask sensitive financial fields per role
  it('RBAC: masks financial cash/HPP/GPM/stock Rp fields for operational roles while exposing them to admin/direktur/keuangan', async () => {
    const adminDash = await request('GET', '/api/dashboard', null, adminToken);
    assert.equal(adminDash.status, 200);
    assert.equal(typeof adminDash.data.sales_summary.cash_balance_rp, 'number');
    assert.equal(adminDash.data.rbac_dashboard.show_cash_kpi, true);
    assert.equal(adminDash.data.rbac_dashboard.show_hpp_gpm, true);

    const pitDash = await request('GET', '/api/dashboard', null, pitToken);
    assert.equal(pitDash.status, 200);
    assert.equal(pitDash.data.sales_summary.restricted, true);
    assert.equal(pitDash.data.sales_summary.cash_balance_rp, null);
    assert.equal(pitDash.data.inventory_summary.total_stock_value_rp, null);
    assert.equal(pitDash.data.active_formulas.Grower.economics.restricted, true);
    assert.equal(pitDash.data.active_formulas.Grower.economics.hpp_efektif_kg, null);

    // Pit (operator) blocked from sales, automations, dissertation, custom datasets, WA report
    assert.equal((await request('GET', '/api/sales', null, pitToken)).status, 403);
    assert.equal((await request('GET', '/api/automations', null, pitToken)).status, 403);
    assert.equal((await request('GET', '/api/dissertation', null, pitToken)).status, 403);
    assert.equal((await request('GET', '/api/analytics/custom-datasets', null, pitToken)).status, 403);
    assert.equal((await request('GET', '/api/reports/whatsapp', null, pitToken)).status, 403);

    // Pit inventory has prices stripped
    const pitInv = await request('GET', '/api/inventory', null, pitToken);
    assert.equal(pitInv.status, 200);
    assert.equal(pitInv.data.summary.total_stock_value_rp, null);
    assert.equal(pitInv.data.items[0].price_per_kg, null);

    // Shanti (keuangan) sees cash & HPP/GPM, but blocked from production & machines
    const shantiDash = await request('GET', '/api/dashboard', null, shantiToken);
    assert.equal(shantiDash.status, 200);
    assert.equal(typeof shantiDash.data.sales_summary.cash_balance_rp, 'number');
    assert.equal((await request('GET', '/api/production', null, shantiToken)).status, 403);
    assert.equal((await request('GET', '/api/machines', null, shantiToken)).status, 403);

    // Jidon (penjualan) sees sales orders only (expenses masked) & cannot post operational expense
    const jidonSales = await request('GET', '/api/sales', null, jidonToken);
    assert.equal(jidonSales.status, 200);
    assert.equal(jidonSales.data.expenses_restricted, true);
    assert.equal(jidonSales.data.cash_balance_rp, null);
    assert.ok(jidonSales.data.ledger.every((tx) => Number(tx.credit || 0) <= 0));

    const jidonExpense = await request(
      'POST',
      '/api/sales',
      { customer_name: 'BBM ilegal', tx_type: 'Operasional', total_amount: 50000 },
      jidonToken
    );
    assert.equal(jidonExpense.status, 403);
    assert.equal((await request('GET', '/api/production', null, jidonToken)).status, 403);
  });

  // #53 — RBAC: Form-level & HR scoping enforcement (Jerry staf_uji_coba vs Pit operator vs Admin)
  it('RBAC: blocks staf_uji_coba from main machine/production mutations while allowing preprocess/K3, and scopes /api/hr to own profile for staff', async () => {
    // Jerry (staf_uji_coba) cannot input main production batch or modify main machines
    const jerryProd = await request(
      'POST',
      '/api/production',
      { prod_date: '2026-12-12', variant: 'Grower', jagung_kg: 40, dedak_kg: 10, tepung_ikan_kg: 19 },
      jerryToken
    );
    assert.equal(jerryProd.status, 403);

    const jerryMach = await request('PATCH', '/api/machines/1', { status: 'Aktif' }, jerryToken);
    assert.equal(jerryMach.status, 403);

    // Jerry CAN record preprocess/drying work
    const jerryPre = await request(
      'POST',
      '/api/preprocess',
      { process_type: 'Penjemuran Green House', material_code: 'JAGUNG', wet_weight_kg: 100, dry_weight_kg: 92, moisture_start_pct: 15, moisture_end_pct: 11.5 },
      jerryToken
    );
    assert.equal(jerryPre.status, 201);

    // Jerry can activate Emergency Stop K3, cannot lift it; Admin CAN lift it
    assert.equal((await request('POST', '/api/emergency-stop', { active: true }, jerryToken)).status, 200);
    assert.equal((await request('POST', '/api/emergency-stop', { active: false }, jerryToken)).status, 403);
    assert.equal((await request('POST', '/api/emergency-stop', { active: false }, adminToken)).status, 200);

    // GET /api/hr scopes Pit to his own profile only
    const pitHr = await request('GET', '/api/hr', null, pitToken);
    assert.equal(pitHr.status, 200);
    assert.equal(pitHr.data.scope, 'own_only');
    assert.equal(pitHr.data.profiles.length, 1);
    assert.equal(pitHr.data.profiles[0].username, 'pit');

    // Theo (pj_pabrik) sees tech specs but NOT dissertation S3
    assert.equal((await request('GET', '/api/docs/spesifikasi-awal', null, theoToken)).status, 200);
    assert.equal((await request('GET', '/api/dissertation', null, theoToken)).status, 403);
  });
});





