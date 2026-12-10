/**
 * MARTEN KPG Feed Formulation & Mixing Engine
 * Reproduces Kalkulator_Bahan_Pakan_KPG_v3 & Worksheet_Formulasi_Marten_v9_1
 * + Panduan Prosedur Pengadukan Basah & Penggunaan Lignobond
 */

const VARIANT_TARGETS = {
  Starter: {
    code: 'F-101',
    me_target: 3100,
    cp_min: 18.0,
    lys_sid_min: 0.90,
    cf_max: 8.0,
    sell_price_kg: 10000,
    fish_v3: 33.0,
    fish_v91: 35.0,
    scenA: { jagung: 40.0, dedak: 23.0, tepung_ikan: 33.0, minyak: 2.6 },
  },
  Grower: {
    code: 'F-102',
    me_target: 3100,
    cp_min: 16.0,
    lys_sid_min: 0.85,
    cf_max: 8.0,
    sell_price_kg: 10000,
    fish_v3: 27.0,
    fish_v91: 27.0,
    scenA: { jagung: 46.0, dedak: 23.0, tepung_ikan: 27.0, minyak: 2.6 },
  },
  Finisher: {
    code: 'F-103',
    me_target: 3100,
    cp_min: 14.0,
    lys_sid_min: 0.75,
    cf_max: 8.0,
    sell_price_kg: 10000,
    fish_v3: 21.0,
    fish_v91: 18.0,
    scenA: { jagung: 52.0, dedak: 23.0, tepung_ikan: 21.0, minyak: 2.6 },
  },
  'Legacy v1': {
    code: 'LEG-01',
    me_target: 3100,
    cp_min: 16.0,
    lys_sid_min: 0.85,
    cf_max: 8.0,
    sell_price_kg: 10000,
    manual: { jagung: 48.0, dedak: 20.0, tepung_ikan: 30.0, minyak: 0.0 },
  },
  Lapangan: {
    code: 'LAP-01',
    me_target: 3100,
    cp_min: 16.0,
    lys_sid_min: 0.85,
    cf_max: 8.0,
    sell_price_kg: 10000,
    manual: { jagung: 56.0, dedak: 15.0, tepung_ikan: 27.0, minyak: 0.0 },
  },
};

function round(val, digits = 2) {
  const factor = Math.pow(10, digits);
  return Math.round((Number(val) + Number.EPSILON) * factor) / factor;
}

/**
 * Computes custom rice bran (Dedak Custom) nutritional profile from Bekatul & Sekam ratio
 */
function computeDedakCustom(bekatul, sekam, bekatulRatio = 0.92) {
  const r = Math.min(1, Math.max(0, Number(bekatulRatio)));
  const s = 1 - r;
  return {
    code: 'DEDAK_CUSTOM',
    lit_no: 108,
    name: `Dedak Custom (${Math.round(r * 100)}% Bekatul : ${Math.round(s * 100)}% Sekam)`,
    cp_pct: round(bekatul.cp_pct * r + sekam.cp_pct * s, 4),
    me_kcal: round(bekatul.me_kcal * r + sekam.me_kcal * s, 2),
    cf_pct: round(bekatul.cf_pct * r + sekam.cf_pct * s, 4),
    lys_pct: round(bekatul.lys_pct * r + sekam.lys_pct * s, 4),
    met_pct: round(bekatul.met_pct * r + sekam.met_pct * s, 4),
    ca_pct: round(bekatul.ca_pct * r + sekam.ca_pct * s, 4),
    p_pct: round(bekatul.p_pct * r + sekam.p_pct * s, 4),
    price_per_kg: round(bekatul.price_per_kg * r + sekam.price_per_kg * s, 2),
    bekatul_ratio: r,
    sekam_ratio: s,
  };
}

/**
 * Solves all 5 variants for the given raw materials & configuration
 */
function solveAllFormulas(materialsByCode, config = {}) {
  const scenario = (config.active_scenario || 'B').toUpperCase();
  const fishPreset = config.fish_preset || 'v3'; // 'v3' (33/27/21) or 'v9_1' (35/27/18)
  const bekatulRatio = Number(config.bekatul_ratio ?? 0.92);
  const lysSidRatio = Number(config.lys_sid_ratio ?? 0.85);
  const lignobondPct = Number(config.lignobond_pct ?? 0.10);
  const mineral10Pct = Number(config.mineral10_pct ?? 1.00);
  const pigmixPct = Number(config.pigmix_pct ?? 0.50);
  const actualYieldRatio = Number(config.actual_yield_ratio ?? 0.9784);
  const sellPricePerKg = Number(config.sell_price_kg ?? 10000);

  const jagung = materialsByCode.JAGUNG;
  const bekatul = materialsByCode.BEKATUL;
  const sekam = materialsByCode.SEKAM;
  const ikan = materialsByCode.TEPUNG_IKAN;
  const minyak = materialsByCode.MINYAK;
  const lignobond = materialsByCode.LIGNOBOND;
  const mineral10 = materialsByCode.MINERAL10;
  const pigmix = materialsByCode.PIGMIX;

  const dedak = computeDedakCustom(bekatul, sekam, bekatulRatio);
  const fixedDosePct = round(lignobondPct + mineral10Pct + pigmixPct, 4);

  const variants = {};

  for (const [variantName, target] of Object.entries(VARIANT_TARGETS)) {
    let comp = {};
    let feasible = true;
    let feasibilityNote = 'OK';

    if (target.manual) {
      comp = {
        JAGUNG: target.manual.jagung,
        DEDAK_CUSTOM: target.manual.dedak,
        TEPUNG_IKAN: target.manual.tepung_ikan,
        MINYAK: 0,
        LIGNOBOND: lignobondPct,
        MINERAL10: mineral10Pct,
        PIGMIX: pigmixPct,
      };
    } else if (scenario === 'A') {
      comp = {
        JAGUNG: target.scenA.jagung,
        DEDAK_CUSTOM: target.scenA.dedak,
        TEPUNG_IKAN: fishPreset === 'v9_1' ? target.fish_v91 : target.scenA.tepung_ikan,
        MINYAK: target.scenA.minyak,
        LIGNOBOND: lignobondPct,
        MINERAL10: mineral10Pct,
        PIGMIX: pigmixPct,
      };
    } else {
      // Skenario B (Tanpa Minyak): 2-equation linear ME solver
      const fishPct = fishPreset === 'v9_1' ? target.fish_v91 : target.fish_v3;
      const remainderPct = 100 - fixedDosePct - fishPct;
      const denom = jagung.me_kcal - dedak.me_kcal;
      const rawJagung =
        (100 * target.me_target - fishPct * ikan.me_kcal - remainderPct * dedak.me_kcal) / denom;
      const rawDedak = remainderPct - rawJagung;

      if (rawJagung < 0 || rawDedak < 0) {
        feasible = false;
        feasibilityNote = 'Tidak feasible (komposisi negatif)';
      }

      comp = {
        JAGUNG: round(rawJagung, 2),
        DEDAK_CUSTOM: round(rawDedak, 2),
        TEPUNG_IKAN: round(fishPct, 2),
        MINYAK: 0,
        LIGNOBOND: lignobondPct,
        MINERAL10: mineral10Pct,
        PIGMIX: pigmixPct,
      };
    }

    const totalPct = round(
      comp.JAGUNG +
        comp.DEDAK_CUSTOM +
        comp.TEPUNG_IKAN +
        comp.MINYAK +
        comp.LIGNOBOND +
        comp.MINERAL10 +
        comp.PIGMIX,
      2
    );

    if (Math.abs(totalPct - 100) > 0.05) {
      feasibilityNote = `Total ${totalPct}%`;
    }

    const w = (pct) => pct / 100;
    const cp = round(
      w(comp.JAGUNG) * jagung.cp_pct +
        w(comp.DEDAK_CUSTOM) * dedak.cp_pct +
        w(comp.TEPUNG_IKAN) * ikan.cp_pct,
      2
    );
    const me = Math.round(
      w(comp.JAGUNG) * jagung.me_kcal +
        w(comp.DEDAK_CUSTOM) * dedak.me_kcal +
        w(comp.TEPUNG_IKAN) * ikan.me_kcal +
        w(comp.MINYAK) * minyak.me_kcal
    );
    const cf = round(
      w(comp.JAGUNG) * jagung.cf_pct +
        w(comp.DEDAK_CUSTOM) * dedak.cf_pct +
        w(comp.TEPUNG_IKAN) * ikan.cf_pct,
      2
    );
    const lysTotal = round(
      w(comp.JAGUNG) * jagung.lys_pct +
        w(comp.DEDAK_CUSTOM) * dedak.lys_pct +
        w(comp.TEPUNG_IKAN) * ikan.lys_pct,
      2
    );
    const lysSid = round(lysTotal * lysSidRatio, 2);
    const metTotal = round(
      w(comp.JAGUNG) * jagung.met_pct +
        w(comp.DEDAK_CUSTOM) * dedak.met_pct +
        w(comp.TEPUNG_IKAN) * ikan.met_pct,
      2
    );
    const ca = round(
      w(comp.JAGUNG) * jagung.ca_pct +
        w(comp.DEDAK_CUSTOM) * dedak.ca_pct +
        w(comp.TEPUNG_IKAN) * ikan.ca_pct,
      2
    );
    const pTotal = round(
      w(comp.JAGUNG) * jagung.p_pct +
        w(comp.DEDAK_CUSTOM) * dedak.p_pct +
        w(comp.TEPUNG_IKAN) * ikan.p_pct,
      2
    );

    const hppBahan = Math.round(
      w(comp.JAGUNG) * jagung.price_per_kg +
        w(comp.DEDAK_CUSTOM) * dedak.price_per_kg +
        w(comp.TEPUNG_IKAN) * ikan.price_per_kg +
        w(comp.MINYAK) * minyak.price_per_kg +
        w(comp.LIGNOBOND) * lignobond.price_per_kg +
        w(comp.MINERAL10) * mineral10.price_per_kg +
        w(comp.PIGMIX) * pigmix.price_per_kg
    );
    const hppEfektif = Math.round(hppBahan / (actualYieldRatio > 0 ? actualYieldRatio : 1));
    const marginKotor = sellPricePerKg - hppEfektif;
    const gpmPct = round((marginKotor / sellPricePerKg) * 100, 1);

    const checks = {
      cp_ok: cp >= target.cp_min,
      me_ok: me >= target.me_target - 5,
      lys_sid_ok: lysSid >= target.lys_sid_min,
      cf_ok: cf <= target.cf_max,
    };
    const allChecksOk = checks.cp_ok && checks.me_ok && checks.lys_sid_ok && checks.cf_ok;

    variants[variantName] = {
      name: variantName,
      code: target.code,
      scenario,
      composition: comp,
      total_pct: totalPct,
      feasible,
      feasibility_note: feasibilityNote,
      nutrition: {
        cp_pct: cp,
        me_kcal: me,
        cf_pct: cf,
        lys_total_pct: lysTotal,
        lys_sid_pct: lysSid,
        met_total_pct: metTotal,
        ca_pct: ca,
        p_total_pct: pTotal,
      },
      targets: {
        me_target: target.me_target,
        cp_min: target.cp_min,
        lys_sid_min: target.lys_sid_min,
        cf_max: target.cf_max,
      },
      checks,
      nutrition_status: allChecksOk ? 'Lolos semua target' : 'Ada gap nutrisi',
      economics: {
        hpp_bahan_kg: hppBahan,
        hpp_efektif_kg: hppEfektif,
        sell_price_kg: sellPricePerKg,
        margin_kotor_kg: marginKotor,
        gpm_pct: gpmPct,
        hpp_sak25: hppEfektif * 25,
        hpp_sak50: hppEfektif * 50,
      },
      per_ton_kg: {
        JAGUNG: round(comp.JAGUNG * 10, 1),
        DEDAK_CUSTOM: round(comp.DEDAK_CUSTOM * 10, 1),
        BEKATUL: round(comp.DEDAK_CUSTOM * 10 * bekatulRatio, 1),
        SEKAM: round(comp.DEDAK_CUSTOM * 10 * (1 - bekatulRatio), 1),
        TEPUNG_IKAN: round(comp.TEPUNG_IKAN * 10, 1),
        MINYAK: round(comp.MINYAK * 10, 1),
        LIGNOBOND: round(comp.LIGNOBOND * 10, 1),
        MINERAL10: round(comp.MINERAL10 * 10, 1),
        PIGMIX: round(comp.PIGMIX * 10, 1),
      },
    };
  }

  return {
    scenario,
    fish_preset: fishPreset,
    bekatul_ratio: bekatulRatio,
    dedak_custom: dedak,
    fixed_dose_pct: fixedDosePct,
    variants,
  };
}

/**
 * Reverse Mixing Calculator + Hot-Water Wet Mixing Guide (SOP Lignobond)
 * mode: 'ingredient' (given 1 ingredient weight in kg) or 'total' (given total batch weight in kg)
 */
function calculateMixingBatch(formulaResult, {
  variant = 'Grower',
  anchorCode = 'JAGUNG',
  anchorKg = 40,
  mode = 'ingredient',
  mixerCapacityKg = 100,
  actualYieldRatio = 0.9784,
  useHotWaterSopLignobond = false,
}) {
  const v = formulaResult.variants[variant] || formulaResult.variants.Grower;
  const comp = v.composition;

  let totalBatchKg = 0;
  if (mode === 'total') {
    totalBatchKg = Number(anchorKg) || 50;
  } else {
    const anchorPct = comp[anchorCode];
    if (!anchorPct || anchorPct <= 0) {
      throw new Error(`Bahan acuan ${anchorCode} memiliki komposisi 0% pada varian ${variant}`);
    }
    totalBatchKg = (Number(anchorKg) / anchorPct) * 100;
  }

  const items = [
    { code: 'JAGUNG', name: 'Jagung Kuning', pct: comp.JAGUNG },
    { code: 'DEDAK_CUSTOM', name: 'Dedak Custom (Bekatul+Sekam)', pct: comp.DEDAK_CUSTOM },
    { code: 'TEPUNG_IKAN', name: 'Tepung Ikan Banyuwangi', pct: comp.TEPUNG_IKAN },
    { code: 'MINYAK', name: 'Minyak Goreng Sawit', pct: comp.MINYAK },
    {
      code: 'LIGNOBOND',
      name: useHotWaterSopLignobond ? 'Lignobond (SOP Air Panas 0,20%)' : 'Lignobond',
      pct: useHotWaterSopLignobond ? 0.20 : comp.LIGNOBOND,
    },
    { code: 'MINERAL10', name: 'Mineral-10', pct: comp.MINERAL10 },
    { code: 'PIGMIX', name: 'Pigmix', pct: comp.PIGMIX },
  ].map((item) => {
    const kg = round((totalBatchKg * item.pct) / 100, 2);
    return {
      ...item,
      kg,
      grams: Math.round(kg * 1000),
      sak_50kg: round(kg / 50, 3),
    };
  });

  const dedakKg = items.find((i) => i.code === 'DEDAK_CUSTOM').kg;
  const bekatulKg = round(dedakKg * formulaResult.bekatul_ratio, 2);
  const sekamKg = round(dedakKg * (1 - formulaResult.bekatul_ratio), 2);
  const actualTotalKg = round(items.reduce((acc, i) => acc + i.kg, 0), 2);
  const expectedOutputKg = round(actualTotalKg * actualYieldRatio, 1);
  const expectedSak25 = round(expectedOutputKg / 25, 2);
  const expectedSak50 = round(expectedOutputKg / 50, 2);

  // Hot-water wet mixing guide (Panduan Prosedur Pengadukan Basah & Lignobond)
  // 15% - 18% hot water (85-95°C) => 7.5 - 9.0 liters per 50 kg dry feed
  const hotWaterMinLiters = round(actualTotalKg * 0.15, 1);
  const hotWaterMaxLiters = round(actualTotalKg * 0.18, 1);
  const sopLignobondGrams = Math.round(actualTotalKg * 2); // 0.20% = 100g per 50 kg

  const statusBatch =
    actualTotalKg <= mixerCapacityKg
      ? 'OK'
      : `MELEBIHI KAPASITAS MIXER (${mixerCapacityKg} kg — bagi menjadi ${Math.ceil(actualTotalKg / mixerCapacityKg)} adukan)`;

  return {
    variant: v.name,
    variant_code: v.code,
    scenario: formulaResult.scenario,
    mode,
    anchor_code: anchorCode,
    anchor_kg: Number(anchorKg),
    total_batch_kg: actualTotalKg,
    mixer_capacity_kg: mixerCapacityKg,
    status_batch: statusBatch,
    fits_mixer: actualTotalKg <= mixerCapacityKg,
    items,
    dedak_breakdown: {
      bekatul_kg: bekatulKg,
      sekam_kg: sekamKg,
      ratio_label: `${Math.round(formulaResult.bekatul_ratio * 100)}:${Math.round((1 - formulaResult.bekatul_ratio) * 100)}`,
    },
    expected_output: {
      kg: expectedOutputKg,
      sak_25kg: expectedSak25,
      sak_50kg: expectedSak50,
    },
    wet_mixing_sop: {
      dry_mix_minutes: '5 – 10 menit (termasuk Lignobond bubuk kering)',
      hot_water_temp_c: '85°C – 95°C (air mendidih)',
      hot_water_liters_min: hotWaterMinLiters,
      hot_water_liters_max: hotWaterMaxLiters,
      lignobond_sop_grams: sopLignobondGrams,
      target_dough_moisture_pct: '26% – 30% (Seed Moisture Meter)',
      conditioning_minutes: '15 – 20 menit (tutup rapat terpal/plastik)',
      target_dry_moisture_pct: '10% – 11% (Green House, maks jual 14%)',
    },
    nutrition: v.nutrition,
    economics: v.economics,
  };
}

/**
 * Evaluates a production batch against active formula & QC standards
 */
function evaluateProductionBatch(batch, formulaResult, config = {}) {
  const yieldAlarmPct = Number(config.yield_alarm_pct ?? 98);
  const formulaTolerance = Number(config.formula_tolerance_pts ?? 1.5);

  const jagung = Number(batch.jagung_kg || 0);
  const dedak = Number(batch.dedak_kg || 0);
  const ikan = Number(batch.tepung_ikan_kg || 0);
  const min10 = Number(batch.mineral10_kg || 0);
  const pigmix = Number(batch.pigmix_kg || 0);
  const ligno = Number(batch.lignobond_kg || 0);

  const totalInput = round(jagung + dedak + ikan + min10 + pigmix + ligno, 2);
  const outputSak25 = Number(batch.output_sak25 || 0);
  const outputSak50 = Number(batch.output_sak50 || 0);
  const weighedKg =
    batch.weighed_kg !== null && batch.weighed_kg !== undefined && batch.weighed_kg !== ''
      ? Number(batch.weighed_kg)
      : null;

  const nominalKg = round(outputSak25 * 25 + outputSak50 * 50, 2);
  const effectiveKg =
    weighedKg !== null
      ? round(weighedKg, 2)
      : nominalKg;

  let weightVarianceKg = 0;
  let weightVariancePct = 0;
  let weightVarianceWarning = false;
  if (weighedKg !== null && nominalKg > 0) {
    weightVarianceKg = round(weighedKg - nominalKg, 2);
    weightVariancePct = round((Math.abs(weightVarianceKg) / nominalKg) * 100, 2);
    weightVarianceWarning = weightVariancePct > 3.0;
  }

  let yieldPct = null;
  let flag = '';
  let validBatch = 0;

  if (totalInput > 0) {
    yieldPct = round((effectiveKg / totalInput) * 100, 1);
    if (yieldPct > 100.5) {
      flag = 'CEK: hasil > input';
      validBatch = 0;
    } else if (yieldPct < yieldAlarmPct) {
      flag = 'Yield rendah';
      validBatch = 1;
    } else {
      flag = '';
      validBatch = 1;
    }
  }

  // Formula compliance check
  const variantFormula =
    formulaResult.variants[batch.variant] || formulaResult.variants.Grower;
  let formulaMaxDiff = 0;
  let formulaCompliant = 1;

  if (totalInput > 0 && variantFormula) {
    const jPct = (jagung / totalInput) * 100;
    const dPct = (dedak / totalInput) * 100;
    const iPct = (ikan / totalInput) * 100;
    formulaMaxDiff = round(
      Math.max(
        Math.abs(jPct - variantFormula.composition.JAGUNG),
        Math.abs(dPct - variantFormula.composition.DEDAK_CUSTOM),
        Math.abs(iPct - variantFormula.composition.TEPUNG_IKAN)
      ),
      1
    );
    formulaCompliant = formulaMaxDiff <= formulaTolerance ? 1 : 0;
  }

  // Moisture QC check
  let qcStatus = batch.qc_status || 'LOLOS';
  if (batch.moisture_dry_pct !== null && batch.moisture_dry_pct !== undefined && batch.moisture_dry_pct !== '') {
    const mDry = Number(batch.moisture_dry_pct);
    if (mDry > 14.0) {
      qcStatus = 'DITOLAK (>14%)';
    } else if (mDry > 12.0) {
      qcStatus = 'JEMUR ULANG (12-14%)';
    } else {
      qcStatus = 'LOLOS (≤12%)';
    }
  }

  return {
    total_input_kg: totalInput,
    nominal_kg: nominalKg,
    effective_kg: effectiveKg,
    weight_variance_kg: weightVarianceKg,
    weight_variance_pct: weightVariancePct,
    weight_variance_warning: weightVarianceWarning,
    yield_pct: yieldPct,
    flag,
    valid_batch: validBatch,
    formula_max_diff: formulaMaxDiff,
    formula_compliant: formulaCompliant,
    qc_status: qcStatus,
  };
}

module.exports = {
  VARIANT_TARGETS,
  round,
  computeDedakCustom,
  solveAllFormulas,
  calculateMixingBatch,
  evaluateProductionBatch,
};
