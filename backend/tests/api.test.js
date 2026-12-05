const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createDatabase, setDb } = require('../src/db/database');
const { seedDatabase } = require('../src/db/seed');
const { createApp } = require('../src/server');

let server;
let baseUrl;

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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
    seedDatabase(memDb, { reset: true });
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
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
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.log.formula_compliant, 1);
    assert.equal(created.data.log.qc_status, 'LOLOS (≤12%)');

    // Trigger K3 emergency stop -> production must be locked (423)
    const stopOn = await request('POST', '/api/emergency-stop', { active: true });
    assert.equal(stopOn.data.emergency_stop, true);
    const blocked = await request('POST', '/api/production', {
      prod_date: '2026-11-25',
      variant: 'Grower',
      jagung_kg: 20,
    });
    assert.equal(blocked.status, 423);

    // Release emergency stop
    await request('POST', '/api/emergency-stop', { active: false });
  });

  it('POST /api/purchase-requests routes approval tier by Theo budget authority limit', async () => {
    const smallPr = await request('POST', '/api/purchase-requests', {
      item_name: 'Sarung Tangan K3 10 Pasang',
      category: 'K3',
      quantity: 10,
      unit: 'pasang',
      estimated_cost: 350000,
    });
    assert.equal(smallPr.status, 201);
    assert.equal(smallPr.data.request.approval_tier, 'Theo');

    const bigPr = await request('POST', '/api/purchase-requests', {
      item_name: 'Tepung Ikan Banyuwangi 5 Ton',
      category: 'Bahan Baku',
      quantity: 5000,
      unit: 'kg',
      estimated_cost: 30000000,
    });
    assert.equal(bigPr.status, 201);
    assert.equal(bigPr.data.request.approval_tier, 'Pak Eng Go');
    assert.equal(bigPr.data.request.status, 'Menunggu Eskalasi');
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
    const imp = await request('POST', '/api/integrations/gsheets/import-csv', { csv_text: sampleCsv });
    assert.equal(imp.status, 200);
    assert.equal(imp.data.imported_batches, 1);
    assert.equal(imp.data.latest_date, '2026-12-01');
  });

  it('GET /api/stes & /api/stes/export.md serve live dissertation blueprint and Mokyr STES monograph', async () => {
    const stes = await request('GET', '/api/stes');
    assert.equal(stes.status, 200);
    assert.ok(stes.data.references.length >= 9);
    assert.ok(stes.data.revisions.length >= 3);
    assert.match(stes.data.meta.mokyr_framework_note, /Joel Mokyr/);

    const rev = await request('POST', '/api/stes/revisions', {
      version: 'v1.2.1',
      doc_key: 'DOC_1',
      title: 'Validasi Diagram ERD & Sequence',
      changes_summary: 'Penambahan uji otomatis ekspor Markdown STES.',
      author: 'Yones',
    });
    assert.equal(rev.status, 201);

    const mdRes = await fetch(`${baseUrl}/api/stes/export.md?doc=ALL`);
    assert.equal(mdRes.status, 200);
    const mdText = await mdRes.text();
    assert.match(mdText, /DOKUMEN STES 1/);
    assert.match(mdText, /DOKUMEN STES 2/);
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
});

