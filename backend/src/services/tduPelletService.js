const { round } = require('./formulaEngine');

/**
 * Evaluates a Pellet Water Stability Test (TDU RENDAM).
 * Finds the latest checkpoint (5, 10, 15, 30 min) where intact pellets >= threshold (default 80% of pellets_tested).
 * Results < 5 minutes are flagged passed = 0 and excluded from stability averages per MARTEN SOP.
 */
function evaluateSoakTest(input = {}) {
  const pelletsTested = Math.max(1, Math.round(Number(input.pellets_tested || 10)));
  const threshold = Math.max(1, Math.ceil(pelletsTested * 0.8));
  const i5 = Math.max(0, Math.min(pelletsTested, Math.round(Number(input.intact_5m || 0))));
  const i10 = Math.max(0, Math.min(pelletsTested, Math.round(Number(input.intact_10m || 0))));
  const i15 = Math.max(0, Math.min(pelletsTested, Math.round(Number(input.intact_15m || 0))));
  const i30 = Math.max(0, Math.min(pelletsTested, Math.round(Number(input.intact_30m || 0))));

  let soakMinutes = 0;
  if (i5 >= threshold) soakMinutes = 5;
  if (i10 >= threshold && soakMinutes >= 5) soakMinutes = 10;
  if (i15 >= threshold && soakMinutes >= 10) soakMinutes = 15;
  if (i30 >= threshold && soakMinutes >= 15) soakMinutes = 30;

  const passed = soakMinutes >= 5 ? 1 : 0;

  return {
    pellets_tested: pelletsTested,
    threshold_pellets: threshold,
    intact_5m: i5,
    intact_10m: i10,
    intact_15m: i15,
    intact_30m: i30,
    soak_stability_minutes: soakMinutes,
    passed,
  };
}

/**
 * Evaluates a 3-Trough Cafeteria Preference Test (TDU PILIHAN).
 */
function evaluatePreferenceTest(input = {}) {
  const offered = Math.max(0.01, Number(input.offered_kg_each || 2.0));
  const leftA = Math.max(0, Math.min(offered, Number(input.leftover_a_kg ?? 0)));
  const leftB = Math.max(0, Math.min(offered, Number(input.leftover_b_kg ?? 0)));
  const leftC = Math.max(0, Math.min(offered, Number(input.leftover_c_kg ?? 0)));

  const consA = round(offered - leftA, 3);
  const consB = round(offered - leftB, 3);
  const consC = round(offered - leftC, 3);

  const pctA = round((consA / offered) * 100, 1);
  const pctB = round((consB / offered) * 100, 1);
  const pctC = round((consC / offered) * 100, 1);

  const pairs = [
    { key: 'A', val: consA },
    { key: 'B', val: consB },
    { key: 'C', val: consC },
  ].sort((x, y) => y.val - x.val);

  let winner = pairs[0].key;
  if (pairs[0].val <= 0 || Math.abs(pairs[0].val - pairs[1].val) < 0.001) {
    winner = 'Seri';
  }

  return {
    offered_kg_each: offered,
    leftover_a_kg: leftA,
    leftover_b_kg: leftB,
    leftover_c_kg: leftC,
    consumed_a_kg: consA,
    consumed_b_kg: consB,
    consumed_c_kg: consC,
    pct_a: pctA,
    pct_b: pctB,
    pct_c: pctC,
    winner_trough: winner,
  };
}

/**
 * Evaluates Daily Feed Intake per Batch & Pen/Crate (TDU INTAKE).
 */
function evaluateIntakeLog(input = {}) {
  const pigCount = Math.max(1, Math.round(Number(input.pig_count || 1)));
  const avgWeight = Math.max(0, Number(input.avg_weight_kg || 0));
  const offered = Math.max(0, Number(input.offered_kg || 0));
  const leftover = Math.max(0, Math.min(offered, Number(input.leftover_kg || 0)));

  const netIntake = round(offered - leftover, 3);
  const intakePerPig = round(netIntake / pigCount, 3);
  const pctBodyWeight = avgWeight > 0 ? round((intakePerPig / avgWeight) * 100, 2) : 0;

  return {
    pig_count: pigCount,
    avg_weight_kg: avgWeight,
    offered_kg: offered,
    leftover_kg: leftover,
    net_intake_kg: netIntake,
    intake_per_pig_kg: intakePerPig,
    pct_body_weight: pctBodyWeight,
  };
}

/**
 * Computes complete TDU Pellet summary & comparative analytics across all 3 tables.
 */
function computeTduPelletSummary(db) {
  const soakTests = db.prepare('SELECT * FROM tdu_soak_tests ORDER BY test_date DESC, id DESC LIMIT 120').all();
  const prefTests = db.prepare('SELECT * FROM tdu_preference_tests ORDER BY test_date DESC, id DESC LIMIT 120').all();
  const intakeLogs = db.prepare('SELECT * FROM tdu_intake_logs ORDER BY record_date DESC, id DESC LIMIT 200').all();

  // Soak averages grouped by brand + treatment (excluding failed <5 min tests per rule)
  const soakGroups = new Map();
  let passedCount = 0;
  let failedCount = 0;
  for (const s of soakTests) {
    if (s.passed) passedCount += 1;
    else failedCount += 1;
    const key = `${s.brand} · ${s.treatment || 'Standar'}`;
    if (!soakGroups.has(key)) {
      soakGroups.set(key, {
        label: key,
        brand: s.brand,
        treatment: s.treatment || 'Standar',
        total_tests: 0,
        passed_tests: 0,
        failed_tests: 0,
        sum_minutes_passed: 0,
      });
    }
    const g = soakGroups.get(key);
    g.total_tests += 1;
    if (s.passed) {
      g.passed_tests += 1;
      g.sum_minutes_passed += Number(s.soak_stability_minutes || 0);
    } else {
      g.failed_tests += 1;
    }
  }

  const soakByGroup = Array.from(soakGroups.values()).map((g) => ({
    ...g,
    avg_minutes: g.passed_tests > 0 ? round(g.sum_minutes_passed / g.passed_tests, 1) : 0,
    pass_rate_pct: g.total_tests > 0 ? round((g.passed_tests / g.total_tests) * 100, 1) : 0,
  }));

  const martenPassed = soakTests.filter((s) => s.passed && /marten/i.test(s.brand));
  const compPassed = soakTests.filter((s) => s.passed && !/marten/i.test(s.brand));

  const martenAvgSoak =
    martenPassed.length > 0
      ? round(martenPassed.reduce((acc, r) => acc + Number(r.soak_stability_minutes || 0), 0) / martenPassed.length, 1)
      : 0;
  const competitorAvgSoak =
    compPassed.length > 0
      ? round(compPassed.reduce((acc, r) => acc + Number(r.soak_stability_minutes || 0), 0) / compPassed.length, 1)
      : 0;

  // Preference summary
  const prefWins = { A: 0, B: 0, C: 0, Seri: 0 };
  let sumPctA = 0;
  let sumPctB = 0;
  let sumPctC = 0;
  for (const p of prefTests) {
    prefWins[p.winner_trough] = (prefWins[p.winner_trough] || 0) + 1;
    sumPctA += Number(p.pct_a || 0);
    sumPctB += Number(p.pct_b || 0);
    sumPctC += Number(p.pct_c || 0);
  }
  const nPref = prefTests.length || 1;
  const martenWins = (prefWins.A || 0) + (prefWins.C || 0);

  // Intake summary
  const validBw = intakeLogs.filter((r) => Number(r.pct_body_weight || 0) > 0);
  const avgPctBw =
    validBw.length > 0
      ? round(validBw.reduce((acc, r) => acc + Number(r.pct_body_weight || 0), 0) / validBw.length, 2)
      : 0;
  const avgIntakePerPig =
    intakeLogs.length > 0
      ? round(intakeLogs.reduce((acc, r) => acc + Number(r.intake_per_pig_kg || 0), 0) / intakeLogs.length, 2)
      : 0;

  return {
    soak_tests: soakTests,
    preference_tests: prefTests,
    intake_logs: intakeLogs,
    analytics: {
      soak: {
        total: soakTests.length,
        passed: passedCount,
        failed: failedCount,
        marten_avg_minutes: martenAvgSoak,
        competitor_avg_minutes: competitorAvgSoak,
        by_group: soakByGroup,
      },
      preference: {
        total: prefTests.length,
        wins: prefWins,
        marten_win_rate_pct: prefTests.length > 0 ? round((martenWins / prefTests.length) * 100, 1) : 0,
        avg_pct_a: prefTests.length > 0 ? round(sumPctA / nPref, 1) : 0,
        avg_pct_b: prefTests.length > 0 ? round(sumPctB / nPref, 1) : 0,
        avg_pct_c: prefTests.length > 0 ? round(sumPctC / nPref, 1) : 0,
      },
      intake: {
        total: intakeLogs.length,
        avg_intake_per_pig_kg: avgIntakePerPig,
        avg_pct_body_weight: avgPctBw,
        total_net_kg: round(intakeLogs.reduce((acc, r) => acc + Number(r.net_intake_kg || 0), 0), 1),
      },
    },
  };
}

module.exports = {
  evaluateSoakTest,
  evaluatePreferenceTest,
  evaluateIntakeLog,
  computeTduPelletSummary,
};
