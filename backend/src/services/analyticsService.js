const { solveAllFormulas, round } = require('./formulaEngine');

function getConfigMap(db) {
  const rows = db.prepare('SELECT key, value FROM system_config').all();
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

function getMaterialsMap(db) {
  const rows = db.prepare('SELECT * FROM raw_materials ORDER BY id ASC').all();
  const map = {};
  for (const r of rows) {
    map[r.code] = r;
  }
  return map;
}

function computeProductionStats(db) {
  const logs = db.prepare('SELECT * FROM production_logs ORDER BY prod_date ASC, id ASC').all();

  const activeDaysSet = new Set();
  let totalBatches = 0;
  let totalInputKg = 0;
  let totalEffectiveKg = 0;
  let validInputKg = 0;
  let validEffectiveKg = 0;
  let totalOutputSak25 = 0;
  let totalInhouseSak25 = 0;
  let totalSoldSak25 = 0;
  let totalSampleSak25 = 0;
  let flaggedBatches = 0;
  let nonCompliantBatches = 0;
  let rejectedQcBatches = 0;

  const sessionMap = {
    Pagi: { session: 'Pagi', batches: 0, sak25: 0, valid_in: 0, valid_out: 0 },
    Siang: { session: 'Siang', batches: 0, sak25: 0, valid_in: 0, valid_out: 0 },
    Malam: { session: 'Malam', batches: 0, sak25: 0, valid_in: 0, valid_out: 0 },
  };

  const dailyMap = new Map();

  for (const log of logs) {
    const inp = Number(log.total_input_kg || 0);
    const eff = Number(log.effective_kg || 0);
    const sak25 = Number(log.output_sak25 || 0) + Number(log.output_sak50 || 0) * 2;
    const inhouse = Number(log.inhouse_sak25 || 0);
    const sold = Number(log.sold_sak25 || 0);
    const sample = Number(log.sample_sak25 || 0);

    totalInputKg += inp;
    totalEffectiveKg += eff;
    totalOutputSak25 += sak25;
    totalInhouseSak25 += inhouse;
    totalSoldSak25 += sold;
    totalSampleSak25 += sample;

    if (inp > 0) {
      totalBatches += 1;
      activeDaysSet.add(log.prod_date);
      if (log.valid_batch) {
        validInputKg += inp;
        validEffectiveKg += eff;
      }
      if (log.flag) flaggedBatches += 1;
      if (!log.formula_compliant) nonCompliantBatches += 1;
      if (String(log.qc_status || '').includes('DITOLAK')) rejectedQcBatches += 1;

      const s = sessionMap[log.session] || sessionMap.Pagi;
      s.batches += 1;
      s.sak25 += sak25;
      if (log.valid_batch) {
        s.valid_in += inp;
        s.valid_out += eff;
      }
    }

    const dKey = log.prod_date;
    if (!dailyMap.has(dKey)) {
      dailyMap.set(dKey, {
        date: dKey,
        sessions: 0,
        input_kg: 0,
        output_sak25: 0,
        output_sak50: 0,
        effective_kg: 0,
        inhouse_sak25: 0,
        sold_sak25: 0,
        sample_sak25: 0,
      });
    }
    const day = dailyMap.get(dKey);
    if (inp > 0) day.sessions += 1;
    day.input_kg = round(day.input_kg + inp, 1);
    day.output_sak25 = round(day.output_sak25 + sak25, 1);
    day.output_sak50 = round(day.output_sak25 / 2, 2);
    day.effective_kg = round(day.effective_kg + eff, 1);
    day.inhouse_sak25 = round(day.inhouse_sak25 + inhouse, 1);
    day.sold_sak25 = round(day.sold_sak25 + sold, 1);
    day.sample_sak25 = round(day.sample_sak25 + sample, 1);
  }

  const activeDays = activeDaysSet.size || 1;
  const overallYieldPct = totalInputKg > 0 ? round((totalEffectiveKg / totalInputKg) * 100, 1) : 0;
  const validYieldPct = validInputKg > 0 ? round((validEffectiveKg / validInputKg) * 100, 1) : 97.8;
  const finishedStockSak25 = round(totalOutputSak25 - totalInhouseSak25 - totalSoldSak25 - totalSampleSak25, 1);
  const finishedStockSak50 = round(finishedStockSak25 / 2, 1);

  const avgSak25PerActiveDay = round(totalOutputSak25 / activeDays, 2);
  const avgSak50PerActiveDay = round(avgSak25PerActiveDay / 2, 2);
  const avgKgPerActiveDay = round(totalEffectiveKg / activeDays, 1);

  const perSession = Object.values(sessionMap).map((s) => ({
    session: s.session,
    batches: s.batches,
    avg_sak25: s.batches > 0 ? round(s.sak25 / s.batches, 1) : 0,
    avg_sak50: s.batches > 0 ? round(s.sak25 / 2 / s.batches, 1) : 0,
    valid_yield_pct: s.valid_in > 0 ? round((s.valid_out / s.valid_in) * 100, 1) : 0,
  }));

  const dailySeries = Array.from(dailyMap.values()).map((d) => ({
    ...d,
    yield_pct: d.input_kg > 0 ? round((d.effective_kg / d.input_kg) * 100, 1) : null,
  }));

  // Current month (November 2026 or latest month present)
  const latestDate = logs.length ? logs[logs.length - 1].prod_date : '2026-11-25';
  const currentMonthPrefix = latestDate.slice(0, 7);
  let monthOutputSak25 = 0;
  let monthOutputKg = 0;
  let monthActiveDays = new Set();
  for (const log of logs) {
    if (log.prod_date.startsWith(currentMonthPrefix) && Number(log.total_input_kg || 0) > 0) {
      const s25 = Number(log.output_sak25 || 0) + Number(log.output_sak50 || 0) * 2;
      monthOutputSak25 += s25;
      monthOutputKg += Number(log.effective_kg || 0);
      monthActiveDays.add(log.prod_date);
    }
  }

  return {
    total_batches: totalBatches,
    active_days: activeDays,
    total_input_kg: round(totalInputKg, 1),
    total_effective_kg: round(totalEffectiveKg, 1),
    total_output_sak25: round(totalOutputSak25, 1),
    total_output_sak50: round(totalOutputSak25 / 2, 1),
    overall_yield_pct: overallYieldPct,
    valid_yield_pct: validYieldPct,
    inhouse_sak25: round(totalInhouseSak25, 1),
    inhouse_sak50: round(totalInhouseSak25 / 2, 1),
    sold_sak25: round(totalSoldSak25, 1),
    sold_sak50: round(totalSoldSak25 / 2, 1),
    sample_sak25: round(totalSampleSak25, 1),
    finished_stock_sak25: finishedStockSak25,
    finished_stock_sak50: finishedStockSak50,
    avg_sak25_per_day: avgSak25PerActiveDay,
    avg_sak50_per_day: avgSak50PerActiveDay,
    avg_kg_per_day: avgKgPerActiveDay,
    flagged_batches: flaggedBatches,
    non_compliant_batches: nonCompliantBatches,
    rejected_qc_batches: rejectedQcBatches,
    per_session: perSession,
    daily_series: dailySeries,
    current_month: {
      month: currentMonthPrefix,
      output_sak25: round(monthOutputSak25, 1),
      output_sak50: round(monthOutputSak25 / 2, 1),
      output_kg: round(monthOutputKg, 1),
      active_days: monthActiveDays.size,
    },
  };
}

function computeInventory(db, referenceVariant = 'Starter') {
  const config = getConfigMap(db);
  const materialsMap = getMaterialsMap(db);
  const bekatulRatio = Number(config.bekatul_ratio || 0.92);
  const leadTimeDays = Number(config.lead_time_days || 25);
  const safetyStockDays = Number(config.safety_stock_days || 7);
  const reorderWindowDays = leadTimeDays + safetyStockDays;

  const prodStats = computeProductionStats(db);
  const formulaResult = solveAllFormulas(materialsMap, {
    ...config,
    actual_yield_ratio: prodStats.valid_yield_pct / 100,
  });

  // Receipts sum per material_code (WO-06 Gate D1: only LULUS receipts add usable stock)
  const receiptRows = db
    .prepare(
      "SELECT material_code, SUM(weight_kg) AS total_received_kg FROM stock_receipts WHERE COALESCE(qc_gate_status, 'LULUS') = 'LULUS' GROUP BY material_code"
    )
    .all();
  const receivedMap = {};
  for (const r of receiptRows) {
    receivedMap[r.material_code] = Number(r.total_received_kg || 0);
  }

  // Usage sum from production_logs
  const usageRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(jagung_kg), 0) AS jagung_used,
        COALESCE(SUM(dedak_kg), 0) AS dedak_used,
        COALESCE(SUM(tepung_ikan_kg), 0) AS ikan_used,
        COALESCE(SUM(mineral10_kg), 0) AS min10_used,
        COALESCE(SUM(pigmix_kg), 0) AS pigmix_used,
        COALESCE(SUM(lignobond_kg), 0) AS ligno_used
      FROM production_logs
    `)
    .get();

  const usedMap = {
    JAGUNG: Number(usageRow.jagung_used || 0),
    BEKATUL: Number(usageRow.dedak_used || 0) * bekatulRatio,
    SEKAM: Number(usageRow.dedak_used || 0) * (1 - bekatulRatio),
    TEPUNG_IKAN: Number(usageRow.ikan_used || 0),
    MINERAL10: Number(usageRow.min10_used || 0),
    PIGMIX: Number(usageRow.pigmix_used || 0),
    LIGNOBOND: Number(usageRow.ligno_used || 0),
  };

  const trackedCodes = ['JAGUNG', 'BEKATUL', 'TEPUNG_IKAN', 'MINERAL10', 'PIGMIX', 'LIGNOBOND'];
  const activeDays = prodStats.active_days || 1;
  const refFormula = formulaResult.variants[referenceVariant] || formulaResult.variants.Starter;

  const items = [];
  let minMaxFeedKg = Infinity;
  let limitingMaterial = null;
  let shortestCoverageDays = Infinity;

  for (const code of trackedCodes) {
    const mat = materialsMap[code];
    if (!mat) continue;
    const initialKg = Number(mat.initial_stock_kg || 0);
    const receivedKg = round(receivedMap[code] || 0, 1);
    const usedKg = round(usedMap[code] || 0, 1);
    const currentKg = round(initialKg + receivedKg - usedKg, 1);
    const currentSak50 = round(currentKg / 50, 1);
    const avgDailyUseKg = round(usedKg / activeDays, 2);
    const coverageDays = avgDailyUseKg > 0 ? round(currentKg / avgDailyUseKg, 1) : 999;
    const reorderPointKg = Math.round(avgDailyUseKg * reorderWindowDays);

    let status = 'Aman';
    if (currentKg <= 0 || coverageDays < safetyStockDays) {
      status = 'Kritis';
    } else if (currentKg <= reorderPointKg || coverageDays < reorderWindowDays) {
      status = 'Pesan Ulang';
    }

    // Max feed producible from this material under referenceVariant
    let pctInVariant = 0;
    if (code === 'BEKATUL') {
      pctInVariant = refFormula.composition.DEDAK_CUSTOM * bekatulRatio;
    } else {
      pctInVariant = refFormula.composition[code] || 0;
    }
    const maxFeedKg = pctInVariant > 0 ? Math.floor((Math.max(0, currentKg) / pctInVariant) * 100) : 0;
    const maxFeedSak50 = Math.floor(maxFeedKg / 50);
    const maxFeedSak25 = Math.floor(maxFeedKg / 25);

    if (pctInVariant > 0 && maxFeedKg < minMaxFeedKg) {
      minMaxFeedKg = maxFeedKg;
      limitingMaterial = mat.name;
    }
    if (coverageDays < shortestCoverageDays) {
      shortestCoverageDays = coverageDays;
    }

    items.push({
      code: mat.code,
      name: mat.name,
      category: mat.category,
      price_per_kg: mat.price_per_kg,
      initial_stock_kg: initialKg,
      received_kg: receivedKg,
      used_kg: usedKg,
      current_kg: currentKg,
      current_sak50: currentSak50,
      avg_daily_use_kg: avgDailyUseKg,
      coverage_days: coverageDays,
      reorder_point_kg: reorderPointKg,
      status,
      max_feed_kg: maxFeedKg,
      max_feed_sak50: maxFeedSak50,
      max_feed_sak25: maxFeedSak25,
      stock_value_rp: Math.round(Math.max(0, currentKg) * mat.price_per_kg),
      notes: mat.notes,
    });
  }

  return {
    reference_variant: refFormula.name,
    lead_time_days: leadTimeDays,
    safety_stock_days: safetyStockDays,
    reorder_window_days: reorderWindowDays,
    items,
    capacity_from_stock: {
      max_feed_kg: Number.isFinite(minMaxFeedKg) ? minMaxFeedKg : 0,
      max_feed_sak50: Number.isFinite(minMaxFeedKg) ? Math.floor(minMaxFeedKg / 50) : 0,
      max_feed_sak25: Number.isFinite(minMaxFeedKg) ? Math.floor(minMaxFeedKg / 25) : 0,
      limiting_material: limitingMaterial || '-',
      shortest_coverage_days: Number.isFinite(shortestCoverageDays) ? shortestCoverageDays : 0,
    },
    finished_feed: {
      stock_sak25: prodStats.finished_stock_sak25,
      stock_sak50: prodStats.finished_stock_sak50,
      stock_kg: round(prodStats.finished_stock_sak25 * 25, 1),
      inhouse_sak25: prodStats.inhouse_sak25,
      sold_sak25: prodStats.sold_sak25,
      sample_sak25: prodStats.sample_sak25,
    },
  };
}

function computeSalesSummary(db) {
  const rows = db.prepare('SELECT * FROM sales_transactions ORDER BY tx_date ASC, id ASC').all();
  let totalSak25 = 0;
  let totalSak50 = 0;
  let totalSamplesSak25 = 0;
  let totalDebit = 0;
  let totalCredit = 0;
  let runningBalance = 0;

  const ledger = rows.map((r) => {
    const debit = Number(r.debit || 0);
    const credit = Number(r.credit || 0);
    runningBalance += debit - credit;
    totalDebit += debit;
    totalCredit += credit;
    if (r.tx_type === 'Marketing' || r.tx_type === 'Sampel') {
      totalSamplesSak25 += Number(r.sak_25kg || 0);
    } else if (r.tx_type === 'Order' || r.tx_type === 'Order Distributor') {
      totalSak25 += Number(r.sak_25kg || 0);
      totalSak50 += Number(r.sak_50kg || 0);
    }
    return {
      ...r,
      running_balance: runningBalance,
    };
  });

  return {
    total_order_sak25: round(totalSak25, 1),
    total_order_sak50: round(totalSak50, 1),
    total_order_kg: round(totalSak25 * 25 + totalSak50 * 50, 1),
    total_samples_sak25: round(totalSamplesSak25, 1),
    total_revenue_rp: totalDebit,
    total_expense_rp: totalCredit,
    cash_balance_rp: runningBalance,
    transaction_count: rows.length,
    ledger: ledger.reverse(),
  };
}

function computeMachineAndPowerSummary(db) {
  const config = getConfigMap(db);
  const machines = db.prepare('SELECT * FROM machines ORDER BY id ASC').all();
  const outages = db.prepare('SELECT * FROM pln_outages ORDER BY outage_date DESC, id DESC').all();
  const incidents = db.prepare('SELECT * FROM safety_incidents ORDER BY incident_date DESC, id DESC').all();

  const totalOutageMinutes = outages.reduce((acc, o) => acc + Number(o.duration_minutes || 0), 0);
  const totalOutageHours = round(totalOutageMinutes / 60, 1);
  const gensetBreakevenHours = 10.5; // 9 - 12 jam/bulan
  const gensetRecommendation =
    totalOutageHours >= 9
      ? 'Evaluasi Genset (Padam ≥ 9 jam/bulan mendekati titik impas)'
      : 'JANGAN BELI SEKARANG (Padam < 9 jam/bulan; fokus aktivasi PLN 23 kVA 3-fasa)';

  return {
    pln_power_va: Number(config.pln_power_va || 7700),
    pln_target_va: 23000,
    pln_target_date: config.pln_23kva_target_date || '2026-12-15',
    emergency_stop: config.emergency_stop === '1',
    machines,
    outages,
    outage_stats: {
      total_events: outages.length,
      total_minutes: totalOutageMinutes,
      total_hours: totalOutageHours,
      genset_breakeven_hours: gensetBreakevenHours,
      genset_recommendation: gensetRecommendation,
    },
    incidents,
    open_incidents: incidents.filter((i) => i.status !== 'Selesai').length,
  };
}

function computeDashboard(db) {
  const config = getConfigMap(db);
  const materialsMap = getMaterialsMap(db);
  const prod = computeProductionStats(db);
  const inv = computeInventory(db, 'Starter');
  const sales = computeSalesSummary(db);
  const power = computeMachineAndPowerSummary(db);
  const formulas = solveAllFormulas(materialsMap, {
    ...config,
    actual_yield_ratio: prod.valid_yield_pct / 100,
  });

  const targetMonthlySak25 = Number(config.target_monthly_sak25 || 600);
  const workdaysPerMonth = Number(config.workdays_per_month || 26);
  const targetMinSak50 = Number(config.target_min_sak50 || 170);
  const targetStretchSak50 = Number(config.target_stretch_sak50 || 400);

  const monthlyAchievementPct = round((prod.current_month.output_sak25 / targetMonthlySak25) * 100, 1);
  const projectedMonthlySak25 = Math.round(prod.avg_sak25_per_day * workdaysPerMonth);
  const projectedMonthlySak50 = Math.round(prod.avg_sak50_per_day * workdaysPerMonth);

  const tasks = db.prepare('SELECT status, phase FROM tasks_4w1h').all();
  const taskSummary = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === 'Selesai').length,
    in_progress: tasks.filter((t) => t.status === 'Proses').length,
    pending: tasks.filter((t) => t.status === 'Belum').length,
  };

  // Capacity scenarios from Model_Tambal_Sulam_v4 (4W1H TARGET sheet)
  const capacityScenarios = [
    {
      name: '1. Status Quo (PLN 7.700 VA)',
      kg_per_day: 142,
      sak50_until_dec5: 45,
      sak50_until_dec31: 97,
      pct_min_dec5: 27,
      status: 'Belum tercapai',
    },
    {
      name: '2. Tambal Sulam (7 jam)',
      kg_per_day: 167,
      sak50_until_dec5: 52,
      sak50_until_dec31: 112,
      pct_min_dec5: 31,
      status: 'Belum tercapai',
    },
    {
      name: '3. Tambal Sulam + Lembur 9 jam',
      kg_per_day: 215,
      sak50_until_dec5: 66,
      sak50_until_dec31: 140,
      pct_min_dec5: 39,
      status: 'Realistis Terbaik (Tanpa Beli Alat)',
    },
    {
      name: '4. + PLN 23 kVA 3-Fasa (15 Des)',
      kg_per_day: 416,
      sak50_until_dec5: 66,
      sak50_until_dec31: 167,
      pct_min_dec5: 98,
      status: 'Hampir Tercapai (31 Des)',
    },
    {
      name: '5. + PLN 23 kVA + Genset 11 kVA',
      kg_per_day: 445,
      sak50_until_dec5: 74,
      sak50_until_dec31: 206,
      pct_min_dec5: 121,
      status: 'Tercapai (31 Des)',
    },
  ];

  // Weekly checkpoints (TARGET bagian D)
  const weeklyCheckpoints = [
    { label: 'Minggu 1 (20 Nov)', date: '2026-11-20', realistic_sak50: 23, linear_min_sak50: 64 },
    { label: 'Minggu 2 (27 Nov)', date: '2026-11-27', realistic_sak50: 44, linear_min_sak50: 117 },
    { label: 'Serah Terima (05 Des)', date: '2026-12-05', realistic_sak50: 66, linear_min_sak50: 170 },
  ];

  return {
    company: {
      name: 'Pabrik Pakan MARTEN',
      entity: 'PT Kampung Papua Global (KPG)',
      location: 'Wonorejo, Nabire, Papua Tengah',
      active_scenario: formulas.scenario,
      fish_preset: formulas.fish_preset,
      emergency_stop: power.emergency_stop,
    },
    kpi: {
      ...prod,
      target_monthly_sak25: targetMonthlySak25,
      monthly_achievement_pct: monthlyAchievementPct,
      projected_monthly_sak25: projectedMonthlySak25,
      projected_monthly_sak50: projectedMonthlySak50,
      target_min_sak50: targetMinSak50,
      target_stretch_sak50: targetStretchSak50,
    },
    inventory_summary: inv.capacity_from_stock,
    inventory_alerts: inv.items.map((i) => ({
      code: i.code,
      name: i.name,
      current_kg: i.current_kg,
      coverage_days: i.coverage_days,
      status: i.status,
    })),
    sales_summary: {
      total_order_sak25: sales.total_order_sak25,
      total_order_sak50: sales.total_order_sak50,
      total_revenue_rp: sales.total_revenue_rp,
      total_expense_rp: sales.total_expense_rp,
      cash_balance_rp: sales.cash_balance_rp,
    },
    power_summary: {
      pln_power_va: power.pln_power_va,
      total_outage_hours: power.outage_stats.total_hours,
      open_incidents: power.open_incidents,
      genset_recommendation: power.outage_stats.genset_recommendation,
    },
    task_summary: taskSummary,
    active_formulas: {
      Starter: formulas.variants.Starter,
      Grower: formulas.variants.Grower,
      Finisher: formulas.variants.Finisher,
    },
    capacity_scenarios: capacityScenarios,
    weekly_checkpoints: weeklyCheckpoints,
  };
}

/**
 * Generates the exact 17:00 WIT WhatsApp Evening Report from TIM & RITME
 */
function generateWhatsAppReport(db, targetDate = null) {
  const latestLog = db
    .prepare('SELECT prod_date FROM production_logs ORDER BY prod_date DESC LIMIT 1')
    .get();
  const reportDate = targetDate || (latestLog ? latestLog.prod_date : new Date().toISOString().slice(0, 10));

  const dayLogs = db
    .prepare('SELECT * FROM production_logs WHERE prod_date = ? ORDER BY id ASC')
    .all(reportDate);

  const daySak25 = round(
    dayLogs.reduce((s, r) => s + Number(r.output_sak25 || 0), 0),
    1
  );
  const daySak50 = round(
    dayLogs.reduce((s, r) => s + Number(r.output_sak50 || 0), 0),
    1
  );
  const dayKg = round(
    dayLogs.reduce((s, r) => s + Number(r.effective_kg || 0), 0),
    1
  );
  const moistures = dayLogs
    .filter((r) => r.moisture_dry_pct !== null && r.moisture_dry_pct !== undefined)
    .map((r) => `${r.moisture_dry_pct}% (${r.batch_code})`);
  const batchCodes = dayLogs.map((r) => r.batch_code).join(', ') || '-';
  const notes = dayLogs
    .map((r) => r.notes)
    .filter(Boolean)
    .join('; ') || 'Operasi berjalan lancar sesuai SOP.';

  const prod = computeProductionStats(db);
  const inv = computeInventory(db, 'Starter');
  const config = getConfigMap(db);
  const targetMin = config.target_min_sak50 || '170';

  const dayOutages = db
    .prepare('SELECT SUM(duration_minutes) AS mins FROM pln_outages WHERE outage_date = ?')
    .get(reportDate);
  const outageMin = Number(dayOutages?.mins || 0);

  const daySales = db
    .prepare('SELECT * FROM sales_transactions WHERE tx_date = ?')
    .all(reportDate);

  const salesLines =
    daySales.length > 0
      ? daySales
          .map(
            (s) =>
              `${s.customer_name} (${s.sak_25kg} sak 25kg, ${s.sak_50kg} sak 50kg — Rp ${Number(
                s.total_amount || 0
              ).toLocaleString('id-ID')})`
          )
          .join('; ')
      : 'Belum ada transaksi penjualan hari ini';

  const getStock = (code) => {
    const found = inv.items.find((i) => i.code === code);
    return found ? Math.round(found.current_kg).toLocaleString('id-ID') : '0';
  };

  const text = [
    `*LAPORAN SORE PABRIK PAKAN MARTEN — PT KPG (17:00 WIT)*`,
    `Tanggal: ${reportDate} | Sesi aktif: ${dayLogs.length} batch`,
    `Produksi hari ini: ${daySak25} sak 25 kg / ${daySak50} sak 50 kg (${dayKg} kg).`,
    `Kumulatif: ${prod.total_output_sak50} sak 50 kg (Target min: ${targetMin} sak 50 kg) | Stok pakan jadi: ${prod.finished_stock_sak25} sak 25 kg (${prod.finished_stock_sak50} sak 50 kg).`,
    `Kadar air produk jadi: ${moistures.length ? moistures.join(', ') : '10.8% (target 10–11%, maks jual 14%)'} | Batch: ${batchCodes}`,
    `Mesin & Listrik: LET180B prioritas · LET160B #1/#2 bergantian · PLN ${Number(config.pln_power_va || 7700).toLocaleString('id-ID')} VA · Padam: ${outageMin} menit`,
    `Stok bahan baku: Jagung ${getStock('JAGUNG')} kg · Bekatul ${getStock('BEKATUL')} kg · Tepung Ikan ${getStock('TEPUNG_IKAN')} kg · Mineral-10 ${getStock('MINERAL10')} kg · Pigmix ${getStock('PIGMIX')} kg · Lignobond ${getStock('LIGNOBOND')} kg`,
    `Kapasitas stok tersisa: ${inv.capacity_from_stock.max_feed_sak50} sak 50 kg (Pembatas: ${inv.capacity_from_stock.limiting_material})`,
    `Penjualan hari ini: ${salesLines}`,
    `Insiden/kendala: ${notes}`,
    `Rencana besok: Briefing 07:30 WIT, lanjut produksi Grower (F-102) Skenario B air panas 85–95°C + pemeraman 15–20 menit.`,
    `— Dikirim via MARTEN KPG Management System (PJ: Theo / Lapangan: Gabriel)`,
  ].join('\n');

  return {
    date: reportDate,
    batches_count: dayLogs.length,
    text,
  };
}

/**
 * Keeps finished_goods_lots synchronized with a production_logs record (WO-12 FEFO).
 */
function syncFinishedGoodsLot(db, logRow) {
  if (!logRow || !logRow.batch_code) return null;
  const initialSak25 = round(Number(logRow.output_sak25 || 0) + Number(logRow.output_sak50 || 0) * 2, 2);
  const inhouseSak25 = round(Number(logRow.inhouse_sak25 || 0), 2);
  const sampleSak25 = round(Number(logRow.sample_sak25 || 0), 2);
  const salesAgg = db
    .prepare(
      "SELECT COALESCE(SUM(sak_25kg + sak_50kg * 2), 0) AS sold_eq25 FROM sales_transactions WHERE batch_code = ? AND tx_type IN ('Order', 'Sampel')"
    )
    .get(logRow.batch_code);
  const soldSak25 = round(Math.max(Number(logRow.sold_sak25 || 0), Number(salesAgg?.sold_eq25 || 0)), 2);
  const remainingSak25 = round(Math.max(0, initialSak25 - inhouseSak25 - soldSak25 - sampleSak25), 2);
  const releaseStatus = logRow.qc_release_status || 'RELEASED';

  db.prepare(`
    INSERT INTO finished_goods_lots (
      batch_code, production_log_id, variant, prod_date, expiry_date,
      initial_sak25, remaining_sak25, inhouse_sak25, sold_sak25, sample_sak25,
      qc_release_status, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(batch_code) DO UPDATE SET
      production_log_id = excluded.production_log_id,
      variant = excluded.variant,
      prod_date = excluded.prod_date,
      expiry_date = excluded.expiry_date,
      initial_sak25 = excluded.initial_sak25,
      remaining_sak25 = excluded.remaining_sak25,
      inhouse_sak25 = excluded.inhouse_sak25,
      sold_sak25 = excluded.sold_sak25,
      sample_sak25 = excluded.sample_sak25,
      qc_release_status = excluded.qc_release_status,
      updated_at = CURRENT_TIMESTAMP
  `).run(
    logRow.batch_code,
    logRow.id || null,
    logRow.variant || 'Grower',
    logRow.prod_date,
    logRow.expiry_date,
    initialSak25,
    remainingSak25,
    inhouseSak25,
    soldSak25,
    sampleSak25,
    releaseStatus
  );

  return db.prepare('SELECT * FROM finished_goods_lots WHERE batch_code = ?').get(logRow.batch_code);
}

/**
 * Lists finished goods lots ordered strictly FEFO (earliest expiry_date first).
 */
function getFefoLots(db, { status = '', onlyAvailable = false, variant = '' } = {}) {
  // Backfill any production_logs missing from finished_goods_lots (idempotent)
  const missing = db
    .prepare(
      'SELECT p.* FROM production_logs p LEFT JOIN finished_goods_lots f ON f.batch_code = p.batch_code WHERE f.id IS NULL AND (p.output_sak25 > 0 OR p.output_sak50 > 0)'
    )
    .all();
  for (const m of missing) {
    syncFinishedGoodsLot(db, m);
  }

  const where = [];
  const params = [];
  if (status) {
    where.push('qc_release_status = ?');
    params.push(status);
  }
  if (onlyAvailable) {
    where.push('remaining_sak25 > 0');
  }
  if (variant) {
    where.push('variant = ?');
    params.push(variant);
  }
  const sql = `SELECT * FROM finished_goods_lots ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY expiry_date ASC, prod_date ASC, id ASC`;
  const rows = db.prepare(sql).all(...params);
  const nowMs = Date.now();
  return rows.map((r) => {
    const expMs = Date.parse(`${r.expiry_date}T00:00:00Z`);
    const daysToExpiry = Number.isNaN(expMs) ? 90 : Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000));
    return {
      ...r,
      days_to_expiry: daysToExpiry,
      fefo_priority: daysToExpiry <= 14 ? 'Segera Distribusi' : daysToExpiry <= 30 ? 'Prioritas' : 'Normal',
    };
  });
}

module.exports = {
  getConfigMap,
  getMaterialsMap,
  computeProductionStats,
  computeInventory,
  computeSalesSummary,
  computeMachineAndPowerSummary,
  computeDashboard,
  generateWhatsAppReport,
  syncFinishedGoodsLot,
  getFefoLots,
};
