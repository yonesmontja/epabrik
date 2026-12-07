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

  test('MartenStore queues offline mutations cleanly in PendingSyncOp queue', () async {
    final store = MartenStore();
    expect(store.pendingQueue, isEmpty);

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
      notes: 'Offline batch test',
    );
    expect(err, isNull);
    store.addSale(
      customerName: 'Mama Berta',
      type: 'Order',
      sak25: 2,
      sak50: 0,
      amountRp: 540000,
      notes: 'Offline sale',
    );
    store.addOutage(
      minutes: 45,
      startTime: '11:00',
      endTime: '11:45',
      machines: 'LET180B',
      notes: 'Padam lokal',
    );
    store.cycleTaskStatus(store.tasks.first.id);

    expect(store.pendingQueue.length, 4);
    expect(store.pendingQueue[0].path, '/api/production');
    expect(store.pendingQueue[1].path, '/api/sales');
    expect(store.pendingQueue[2].path, '/api/pln-outages');
    expect(store.pendingQueue[3].method, 'PATCH');
  });

  test('MartenStore supports Dion verification edit and delete of production batches', () async {
    final store = MartenStore();
    final initialLen = store.batches.length;
    await store.updateProductionBatch(
      0,
      variant: 'Grower',
      session: 'Pagi',
      jagungKg: 40,
      dedakKg: 10,
      ikanKg: 19,
      min10Kg: 0.7,
      pigmixKg: 0.35,
      lignoKg: 0.14,
      outputSak25: 2.8,
      weighedKg: 70,
      moistureDough: 28,
      moistureDry: 10.6,
      notes: 'Diverifikasi Dion',
    );
    expect(store.batches.first.effectiveKg, 70.0);
    expect(store.batches.first.notes, 'Diverifikasi Dion');
    expect(store.batches.first.qcStatus, 'LOLOS (≤12%)');

    await store.deleteProductionBatch(0);
    expect(store.batches.length, initialLen - 1);
  });
}

