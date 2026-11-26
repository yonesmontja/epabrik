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
});
