import 'package:flutter_test/flutter_test.dart';
import 'package:marten_kpg_android/main.dart';
import 'package:marten_kpg_android/services/formula_engine.dart';
import 'package:marten_kpg_android/services/marten_store.dart';

void main() {
  test('MartenFormulaEngine reproduces Kalkulator_Bahan_Pakan_KPG_v3 Skenario B exactly', () {
    final res = MartenFormulaEngine.solveAll(scenario: 'B', fishPreset: 'v3');
    final starter = res['Starter']!;
    final grower = res['Grower']!;
    final finisher = res['Finisher']!;

    expect(starter.jagungPct, 54.23);
    expect(starter.dedakPct, 11.17);
    expect(starter.tepungIkanPct, 33.0);
    expect(starter.cpPct, 19.11);
    expect(starter.meKcal, 3100);

    expect(grower.jagungPct, 56.69);
    expect(grower.dedakPct, 14.71);
    expect(grower.tepungIkanPct, 27.0);
    expect(grower.cpPct, 17.33);
    expect(grower.hppBahanKg, 5818);

    expect(finisher.jagungPct, 59.16);
    expect(finisher.dedakPct, 18.24);
    expect(finisher.tepungIkanPct, 21.0);
  });

  test('Mixing calculator calculates hot-water SOP and batch weight accurately', () {
    final grower = MartenFormulaEngine.solveAll(scenario: 'B')['Grower']!;
    final mix = MartenFormulaEngine.calculateMix(
      formula: grower,
      inputKg: 40,
      mode: 'ingredient',
      anchorCode: 'JAGUNG',
      useHotWaterSopLignobond: true,
    );
    expect(mix.totalBatchKg, closeTo(70.63, 0.2));
    expect(mix.fitsMixer, isTrue);
    expect(mix.hotWaterMinL, greaterThanOrEqualTo(10.5));
    expect(mix.sopLignobondGrams, greaterThanOrEqualTo(140));
  });

  test('MartenStore enforces K3 Emergency Stop and generates 17:00 WIT WA report', () async {
    final store = MartenStore();
    await store.toggleEmergencyStop();
    final err = await store.addProductionBatch(
      variant: 'Grower',
      session: 'Pagi',
      jagungKg: 40,
      dedakKg: 10.38,
      ikanKg: 19.05,
      min10Kg: 0.71,
      pigmixKg: 0.35,
      lignoKg: 0.14,
      outputSak25: 2.8,
      weighedKg: 70,
      moistureDough: 28,
      moistureDry: 10.8,
      notes: 'test',
    );
    expect(err, isNotNull);
    expect(err, contains('STOP PRODUKSI K3'));

    final wa = store.generateWhatsAppReport();
    expect(wa, contains('LAPORAN SORE PABRIK PAKAN MARTEN'));
    expect(wa, contains('Jagung'));
  });

  testWidgets('MartenKpgApp renders dashboard and bottom navigation tabs cleanly', (tester) async {
    await tester.pumpWidget(MartenKpgApp(initialStore: MartenStore()));
    await tester.pumpAndSettle();

    expect(find.text('Pabrik Pakan MARTEN'), findsOneWidget);
    expect(find.text('Mixing'), findsOneWidget);
    expect(find.text('Produksi'), findsOneWidget);
    expect(find.text('Stok'), findsOneWidget);
    expect(find.text('Operasi'), findsOneWidget);

    await tester.tap(find.text('Mixing'));
    await tester.pumpAndSettle();
    expect(find.text('Kalkulator Mixing & Solver ME v9.1'), findsOneWidget);
  });
}
