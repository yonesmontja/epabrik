const { round } = require('./formulaEngine');

/**
 * Builds an end-to-end upstream & downstream traceability tree for a batch_code
 * supporting <= 2-hour Mock Recall (WO-12 / FBD Blocks 2, 4, 9, 11, 12, 14).
 */
function buildBatchTraceability(db, batchCode) {
  const code = String(batchCode || '').trim();
  if (!code) return null;

  const batch = db.prepare('SELECT * FROM production_logs WHERE batch_code = ? ORDER BY id DESC LIMIT 1').get(code);
  if (!batch) return null;

  const parentBatch = batch.parent_batch_id
    ? db.prepare('SELECT id, batch_code, prod_date, variant, qc_release_status, effective_kg FROM production_logs WHERE id = ?').get(batch.parent_batch_id)
    : null;

  const reworkChildren = db
    .prepare('SELECT id, batch_code, prod_date, variant, qc_release_status, effective_kg FROM production_logs WHERE parent_batch_id = ? ORDER BY id ASC')
    .all(batch.id);

  // Linked raw material lot codes (explicit JSON array or most recent LULUS receipts before/on prod_date)
  let explicitLots = [];
  try {
    const parsed = JSON.parse(batch.raw_lot_codes_json || '[]');
    if (Array.isArray(parsed)) explicitLots = parsed.filter(Boolean);
  } catch {
    explicitLots = [];
  }

  let rawReceipts = [];
  if (explicitLots.length > 0) {
    const placeholders = explicitLots.map(() => '?').join(',');
    rawReceipts = db
      .prepare(`SELECT * FROM stock_receipts WHERE lot_code IN (${placeholders}) ORDER BY receipt_date DESC`)
      .all(...explicitLots);
  } else {
    rawReceipts = db
      .prepare(`
        SELECT * FROM stock_receipts
        WHERE receipt_date <= ? AND COALESCE(qc_gate_status, 'LULUS') = 'LULUS'
        ORDER BY receipt_date DESC, id DESC
        LIMIT 8
      `)
      .all(batch.prod_date);
  }

  const preprocessLogs = db
    .prepare('SELECT * FROM preprocess_logs WHERE batch_code = ? ORDER BY log_date ASC, id ASC')
    .all(code);

  const soakTests = db
    .prepare('SELECT * FROM tdu_soak_tests WHERE batch_code = ? ORDER BY test_date DESC, id DESC')
    .all(code);

  const intakeLogs = db
    .prepare('SELECT * FROM tdu_intake_logs WHERE batch_code = ? ORDER BY record_date DESC, id DESC')
    .all(code);

  const labTests = db
    .prepare('SELECT * FROM lab_test_results WHERE batch_code = ? ORDER BY test_date DESC, id DESC')
    .all(code);

  const ncrRecords = db
    .prepare('SELECT * FROM qms_ncr_capa WHERE batch_code = ? ORDER BY report_date DESC, id DESC')
    .all(code);

  const finishedLot = db
    .prepare('SELECT * FROM finished_goods_lots WHERE batch_code = ?')
    .get(code) || null;

  const salesDeliveries = db
    .prepare('SELECT * FROM sales_transactions WHERE batch_code = ? ORDER BY tx_date DESC, id DESC')
    .all(code);

  // Deduplicate affected customers with phone/location
  const customerMap = new Map();
  for (const s of salesDeliveries) {
    const key = s.customer_id ? `id:${s.customer_id}` : `name:${s.customer_name}`;
    if (!customerMap.has(key)) {
      const cust = s.customer_id
        ? db.prepare('SELECT id, name, phone, location, tier FROM customers WHERE id = ?').get(s.customer_id)
        : db.prepare('SELECT id, name, phone, location, tier FROM customers WHERE LOWER(name) = LOWER(?) LIMIT 1').get(s.customer_name);
      customerMap.set(key, {
        customer_id: cust?.id || s.customer_id || null,
        customer_name: cust?.name || s.customer_name,
        phone: cust?.phone || '',
        location: cust?.location || 'Nabire',
        tier: cust?.tier || 'P1',
        total_sak25: 0,
        total_sak50: 0,
        total_amount_rp: 0,
        deliveries: 0,
      });
    }
    const entry = customerMap.get(key);
    entry.total_sak25 = round(entry.total_sak25 + Number(s.sak_25kg || 0), 2);
    entry.total_sak50 = round(entry.total_sak50 + Number(s.sak_50kg || 0), 2);
    entry.total_amount_rp = round(entry.total_amount_rp + Number(s.total_amount || 0), 0);
    entry.deliveries += 1;
  }

  const affectedCustomers = Array.from(customerMap.values());
  const totalDistributedSak25 = round(
    salesDeliveries.reduce((acc, s) => acc + Number(s.sak_25kg || 0) + Number(s.sak_50kg || 0) * 2, 0),
    2
  );

  return {
    generated_at: new Date().toISOString(),
    batch,
    parent_batch: parentBatch,
    rework_children: reworkChildren,
    upstream: {
      raw_material_receipts: rawReceipts,
      preprocess_logs: preprocessLogs,
      explicit_lot_link: explicitLots.length > 0,
    },
    quality: {
      qc_status: batch.qc_status,
      qc_release_status: batch.qc_release_status || 'RELEASED',
      fines_pct: batch.fines_pct,
      pdi_pct: batch.pdi_pct,
      retained_sample_location: batch.retained_sample_location || '',
      retained_until_date: batch.retained_until_date || batch.expiry_date,
      lab_test_results: labTests,
      tdu_soak_tests: soakTests,
      tdu_intake_logs: intakeLogs,
      ncr_records: ncrRecords,
    },
    downstream: {
      finished_lot: finishedLot,
      sales_deliveries: salesDeliveries,
      affected_customers: affectedCustomers,
      total_distributed_sak25: totalDistributedSak25,
    },
  };
}

/**
 * Generates an audit-ready Mock Recall Markdown report (CPPB / SOP-MTU-07 <= 2 Hours).
 */
function formatMockRecallMarkdown(trace) {
  const b = trace.batch;
  const lines = [
    `# LAPORAN MOCK RECALL & KETERLACAKAN LOT — ${b.batch_code}`,
    `**Perusahaan:** PT Kampung Papua Global (KPG) — Pabrik Pakan MARTEN, Nabire`,
    `**Waktu Generate:** ${trace.generated_at} (Target SLA CPPB: <= 2 jam)`,
    '',
    '## 1. Identitas Batch Produksi',
    `- **Kode Batch / Lot:** \`${b.batch_code}\``,
    `- **Tanggal Produksi / Kadaluarsa:** ${b.prod_date} s.d. ${b.expiry_date}`,
    `- **Varian / Sesi / Operator:** ${b.variant} · ${b.session} · ${b.operator_name}`,
    `- **Total Input / Output Efektif / Yield:** ${b.total_input_kg} kg → ${b.effective_kg} kg (${b.yield_pct ?? '—'}%)`,
    `- **Status QC / Rilis Lot:** ${b.qc_status} · **${trace.quality.qc_release_status}**`,
    `- **Fines % / PDI %:** ${b.fines_pct ?? '—'}% / ${b.pdi_pct ?? '—'}%`,
    `- **Sampel Pertinggal (Retained Sample):** ${trace.quality.retained_sample_location || 'Rak Sampel QC Wonorejo'} (simpan s.d. ${trace.quality.retained_until_date})`,
    '',
    '## 2. Keterlacakan Hulu (Bahan Baku & Pra-Olah)',
  ];

  if (trace.upstream.raw_material_receipts.length === 0) {
    lines.push('- Belum ada lot penerimaan bahan baku tertaut.');
  } else {
    lines.push('| Tanggal | Kode Bahan | Lot Bahan | Pemasok | Berat (kg) | Status Gate D1 | COA |');
    lines.push('| :--- | :--- | :--- | :--- | ---: | :--- | :--- |');
    for (const r of trace.upstream.raw_material_receipts) {
      lines.push(`| ${r.receipt_date} | ${r.material_code} | ${r.lot_code || r.doc_number} | ${r.supplier || '—'} | ${r.weight_kg} | ${r.qc_gate_status || 'LULUS'} | ${r.coa_number || '—'} |`);
    }
  }

  if (trace.upstream.preprocess_logs.length > 0) {
    lines.push('', '### Log Pra-Olah (Pengeringan / Fermentasi)');
    for (const p of trace.upstream.preprocess_logs) {
      lines.push(`- ${p.log_date} · **${p.process_type}** (${p.material_code}): ${p.wet_weight_kg} kg → ${p.dry_weight_kg} kg · KA ${p.moisture_start_pct ?? '—'}% → ${p.moisture_end_pct ?? '—'}%`);
    }
  }

  lines.push('', '## 3. Verifikasi Mutu, Lab Eksternal, TDU & NCR');
  lines.push(`- **Hasil Lab Proksimat Eksternal:** ${trace.quality.lab_test_results.length} catatan`);
  for (const l of trace.quality.lab_test_results) {
    lines.push(`  - ${l.test_date} (${l.lab_name}): PK ${l.cp_pct ?? '—'}%, SK ${l.cf_pct ?? '—'}%, KA ${l.moisture_pct ?? '—'}%, Aflatoksin ${l.aflatoxin_ppb ?? '—'} ppb, CV Mixer ${l.mixer_cv_pct ?? '—'}% (${l.sni_compliant ? 'PATUH SNI' : 'DEVASI SNI'})`);
  }
  lines.push(`- **Uji Rendam (TDU Rendam):** ${trace.quality.tdu_soak_tests.length} catatan · **Uji Intake Kandang:** ${trace.quality.tdu_intake_logs.length} catatan`);
  lines.push(`- **Tiket NCR/CAPA Terkait:** ${trace.quality.ncr_records.length} tiket`);
  for (const n of trace.quality.ncr_records) {
    lines.push(`  - \`${n.ncr_number}\` (${n.severity} · ${n.status}): ${n.description}`);
  }

  lines.push('', '## 4. Keterlacakan Hilir & Daftar Pelanggan Terdampak (Aksi Penarikan)');
  lines.push(`- **Sisa Stok di Gudang (FEFO):** ${trace.downstream.finished_lot ? `${trace.downstream.finished_lot.remaining_sak25} sak @25kg` : '—'}`);
  lines.push(`- **Total Terdistribusi:** ${trace.downstream.total_distributed_sak25} sak setara @25kg ke **${trace.downstream.affected_customers.length} pelanggan**`);

  if (trace.downstream.affected_customers.length === 0) {
    lines.push('- Belum ada pengiriman eksternal untuk batch ini (100% masih di internal/gudang).');
  } else {
    lines.push('', '| Pelanggan | Segmen | Lokasi | Telepon / WA | Sak 25kg | Sak 50kg | Jumlah Kirim |');
    lines.push('| :--- | :--- | :--- | :--- | ---: | ---: | ---: |');
    for (const c of trace.downstream.affected_customers) {
      lines.push(`| ${c.customer_name} | ${c.tier} | ${c.location} | ${c.phone || '—'} | ${c.total_sak25} | ${c.total_sak50} | ${c.deliveries} |`);
    }
  }

  lines.push(
    '',
    '---',
    '**Langkah Penarikan Cepat (SOP-MTU-07):**',
    '1. Kunci status rilis batch ke `HOLD` / `REJECTED` pada ePabrik agar pengiriman lanjutan terhenti.',
    '2. Hubungi seluruh pelanggan pada tabel di atas via WhatsApp/telepon dalam < 2 jam.',
    '3. Tarik sisa karung ke Zona Karantina Gudang Wonorejo dan dokumentasikan disposisi pada tiket `qms_ncr_capa`.'
  );

  return lines.join('\n');
}

module.exports = {
  buildBatchTraceability,
  formatMockRecallMarkdown,
};
