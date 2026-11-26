import 'dart:math';

class FormulaVariantResult {
  final String name;
  final String code;
  final double jagungPct;
  final double dedakPct;
  final double tepungIkanPct;
  final double minyakPct;
  final double lignobondPct;
  final double mineral10Pct;
  final double pigmixPct;
  final double cpPct;
  final int meKcal;
  final double cfPct;
  final double lysSidPct;
  final int hppBahanKg;
  final int hppEfektifKg;
  final double gpmPct;
  final bool allTargetOk;

  const FormulaVariantResult({
    required this.name,
    required this.code,
    required this.jagungPct,
    required this.dedakPct,
    required this.tepungIkanPct,
    required this.minyakPct,
    required this.lignobondPct,
    required this.mineral10Pct,
    required this.pigmixPct,
    required this.cpPct,
    required this.meKcal,
    required this.cfPct,
    required this.lysSidPct,
    required this.hppBahanKg,
    required this.hppEfektifKg,
    required this.gpmPct,
    required this.allTargetOk,
  });

  double pctOf(String code) {
    switch (code) {
      case 'JAGUNG':
        return jagungPct;
      case 'DEDAK_CUSTOM':
        return dedakPct;
      case 'TEPUNG_IKAN':
        return tepungIkanPct;
      case 'MINYAK':
        return minyakPct;
      case 'LIGNOBOND':
        return lignobondPct;
      case 'MINERAL10':
        return mineral10Pct;
      case 'PIGMIX':
        return pigmixPct;
      default:
        return 0;
    }
  }
}

class MixingItem {
  final String code;
  final String name;
  final double pct;
  final double kg;
  final int grams;

  const MixingItem({
    required this.code,
    required this.name,
    required this.pct,
    required this.kg,
    required this.grams,
  });
}

class MixingCalculation {
  final FormulaVariantResult formula;
  final double totalBatchKg;
  final bool fitsMixer;
  final List<MixingItem> items;
  final double bekatulKg;
  final double sekamKg;
  final double expectedOutputKg;
  final double expectedSak25;
  final double hotWaterMinL;
  final double hotWaterMaxL;
  final int sopLignobondGrams;

  const MixingCalculation({
    required this.formula,
    required this.totalBatchKg,
    required this.fitsMixer,
    required this.items,
    required this.bekatulKg,
    required this.sekamKg,
    required this.expectedOutputKg,
    required this.expectedSak25,
    required this.hotWaterMinL,
    required this.hotWaterMaxL,
    required this.sopLignobondGrams,
  });
}

class MartenFormulaEngine {
  static double _round(double v, int places) {
    final mod = pow(10.0, places);
    return (v * mod).roundToDouble() / mod;
  }

  /// Solves Starter / Grower / Finisher / Lapangan exactly matching Kalkulator_Bahan_Pakan_KPG_v3
  static Map<String, FormulaVariantResult> solveAll({
    String scenario = 'B',
    String fishPreset = 'v3',
    double bekatulRatio = 0.92,
    double actualYieldRatio = 0.9784,
    double sellPriceKg = 10000,
  }) {
    const jagungCp = 8.50, jagungMe = 3370.0, jagungCf = 2.20, jagungLys = 0.24, jagungPrice = 6000.0;
    const bekatulCp = 12.50, bekatulMe = 2870.0, bekatulCf = 8.00, bekatulLys = 0.52, bekatulPrice = 3200.0;
    const sekamCp = 1.92, sekamMe = 300.0, sekamCf = 37.33, sekamLys = 0.03, sekamPrice = 1800.0;
    const ikanCp = 40.00, ikanMe = 2954.0, ikanCf = 3.49, ikanLys = 2.99, ikanPrice = 6000.0;
    const minyakMe = 8100.0, minyakPrice = 40000.0;
    const lignoPrice = 40500.0, min10Price = 10400.0, pigmixPrice = 39500.0;

    final r = bekatulRatio.clamp(0.0, 1.0);
    final s = 1.0 - r;
    final dedakCp = bekatulCp * r + sekamCp * s;
    final dedakMe = bekatulMe * r + sekamMe * s;
    final dedakCf = bekatulCf * r + sekamCf * s;
    final dedakLys = bekatulLys * r + sekamLys * s;
    final dedakPrice = bekatulPrice * r + sekamPrice * s;

    const lignoPct = 0.10;
    const min10Pct = 1.00;
    const pigmixPct = 0.50;
    const fixedPct = lignoPct + min10Pct + pigmixPct;

    final specs = <String, Map<String, dynamic>>{
      'Starter': {'code': 'F-101', 'cpMin': 18.0, 'lysMin': 0.90, 'fishV3': 33.0, 'fishV91': 35.0, 'jA': 40.0},
      'Grower': {'code': 'F-102', 'cpMin': 16.0, 'lysMin': 0.85, 'fishV3': 27.0, 'fishV91': 27.0, 'jA': 46.0},
      'Finisher': {'code': 'F-103', 'cpMin': 14.0, 'lysMin': 0.75, 'fishV3': 21.0, 'fishV91': 18.0, 'jA': 52.0},
      'Lapangan': {'code': 'LAP-01', 'cpMin': 16.0, 'lysMin': 0.85, 'manual': true},
    };

    final results = <String, FormulaVariantResult>{};

    for (final entry in specs.entries) {
      final name = entry.key;
      final sp = entry.value;
      double jPct, dPct, iPct, mPct;

      if (sp['manual'] == true) {
        jPct = 56.0;
        dPct = 15.0;
        iPct = 27.0;
        mPct = 0.0;
      } else if (scenario == 'A') {
        jPct = sp['jA'] as double;
        dPct = 23.0;
        iPct = (fishPreset == 'v9_1' ? sp['fishV91'] : sp['fishV3']) as double;
        mPct = 2.60;
      } else {
        iPct = (fishPreset == 'v9_1' ? sp['fishV91'] : sp['fishV3']) as double;
        final rem = 100.0 - fixedPct - iPct;
        final rawJ = (100.0 * 3100.0 - iPct * ikanMe - rem * dedakMe) / (jagungMe - dedakMe);
        jPct = _round(rawJ, 2);
        dPct = _round(rem - rawJ, 2);
        mPct = 0.0;
      }

      final cp = _round((jPct * jagungCp + dPct * dedakCp + iPct * ikanCp) / 100.0, 2);
      final me = ((jPct * jagungMe + dPct * dedakMe + iPct * ikanMe + mPct * minyakMe) / 100.0).round();
      final cf = _round((jPct * jagungCf + dPct * dedakCf + iPct * ikanCf) / 100.0, 2);
      final lysTotal = (jPct * jagungLys + dPct * dedakLys + iPct * ikanLys) / 100.0;
      final lysSid = _round(lysTotal * 0.85, 2);

      final hppBahan = ((jPct * jagungPrice +
                  dPct * dedakPrice +
                  iPct * ikanPrice +
                  mPct * minyakPrice +
                  lignoPct * lignoPrice +
                  min10Pct * min10Price +
                  pigmixPct * pigmixPrice) /
              100.0)
          .round();
      final hppEfektif = (hppBahan / actualYieldRatio).round();
      final gpm = _round(((sellPriceKg - hppEfektif) / sellPriceKg) * 100.0, 1);

      final ok = cp >= (sp['cpMin'] as double) &&
          me >= 3095 &&
          lysSid >= (sp['lysMin'] as double) &&
          cf <= 8.0;

      results[name] = FormulaVariantResult(
        name: name,
        code: sp['code'] as String,
        jagungPct: jPct,
        dedakPct: dPct,
        tepungIkanPct: iPct,
        minyakPct: mPct,
        lignobondPct: lignoPct,
        mineral10Pct: min10Pct,
        pigmixPct: pigmixPct,
        cpPct: cp,
        meKcal: me,
        cfPct: cf,
        lysSidPct: lysSid,
        hppBahanKg: hppBahan,
        hppEfektifKg: hppEfektif,
        gpmPct: gpm,
        allTargetOk: ok,
      );
    }
    return results;
  }

  static MixingCalculation calculateMix({
    required FormulaVariantResult formula,
    required double inputKg,
    String mode = 'ingredient', // 'ingredient' or 'total'
    String anchorCode = 'JAGUNG',
    double bekatulRatio = 0.92,
    bool useHotWaterSopLignobond = true,
    double mixerCapacityKg = 100.0,
    double actualYieldRatio = 0.9784,
  }) {
    final safeKg = inputKg <= 0 ? 50.0 : inputKg;
    double totalBatchKg;
    if (mode == 'total') {
      totalBatchKg = safeKg;
    } else {
      final p = formula.pctOf(anchorCode);
      totalBatchKg = p > 0 ? (safeKg / p) * 100.0 : safeKg;
    }

    final lignoPct = useHotWaterSopLignobond ? 0.20 : formula.lignobondPct;
    final rawEntries = <(String, String, double)>[
      ('JAGUNG', 'Jagung Kuning', formula.jagungPct),
      ('DEDAK_CUSTOM', 'Dedak Custom (92:8)', formula.dedakPct),
      ('TEPUNG_IKAN', 'Tepung Ikan Banyuwangi', formula.tepungIkanPct),
      if (formula.minyakPct > 0) ('MINYAK', 'Minyak Goreng Sawit', formula.minyakPct),
      ('LIGNOBOND', useHotWaterSopLignobond ? 'Lignobond (SOP 0,20%)' : 'Lignobond', lignoPct),
      ('MINERAL10', 'Mineral-10', formula.mineral10Pct),
      ('PIGMIX', 'Pigmix', formula.pigmixPct),
    ];

    final items = rawEntries.map((e) {
      final kg = _round(totalBatchKg * e.$3 / 100.0, 2);
      return MixingItem(
        code: e.$1,
        name: e.$2,
        pct: e.$3,
        kg: kg,
        grams: (kg * 1000).round(),
      );
    }).toList();

    final actualTotal = _round(items.fold<double>(0, (s, i) => s + i.kg), 2);
    final dedakKg = items.firstWhere((i) => i.code == 'DEDAK_CUSTOM').kg;
    final expectedOut = _round(actualTotal * actualYieldRatio, 1);

    return MixingCalculation(
      formula: formula,
      totalBatchKg: actualTotal,
      fitsMixer: actualTotal <= mixerCapacityKg,
      items: items,
      bekatulKg: _round(dedakKg * bekatulRatio, 2),
      sekamKg: _round(dedakKg * (1 - bekatulRatio), 2),
      expectedOutputKg: expectedOut,
      expectedSak25: _round(expectedOut / 25.0, 2),
      hotWaterMinL: _round(actualTotal * 0.15, 1),
      hotWaterMaxL: _round(actualTotal * 0.18, 1),
      sopLignobondGrams: (actualTotal * 2).round(),
    );
  }
}
