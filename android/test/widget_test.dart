import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:marten_kpg_android/main.dart';
import 'package:marten_kpg_android/services/formula_engine.dart';
import 'package:marten_kpg_android/services/marten_store.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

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
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Theo',
      initialUsername: 'theo',
    );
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
    expect(wa, contains('Operator: Theo'));
    expect(wa, contains('Jagung'));
  });

  testWidgets('MartenKpgApp shows LoginScreen by default and never hardcodes Dion', (tester) async {
    final store = MartenStore(initialPrefsLoaded: true);
    expect(store.isLoggedIn, isFalse);
    expect(store.activeOperator, isEmpty);
    expect(store.authUsername, isEmpty);

    await tester.pumpWidget(MartenKpgApp(initialStore: store));
    await tester.pumpAndSettle();

    expect(find.text('Masuk ke Akun Anda'), findsOneWidget);
    expect(find.text('Masuk ke ePabrik'), findsOneWidget);
    expect(find.byKey(const ValueKey('appbar_user_pill')), findsNothing);
  });

  testWidgets('MartenKpgApp renders dashboard for Theo and supports Account Settings & Logout', (tester) async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Theo',
      initialUsername: 'theo',
      initialRole: 'pj_pabrik',
      initialTitle: 'Penanggung Jawab Pabrik (PJ)',
      initialAuthority: 'Putuskan Sendiri (Operasional)',
    );
    await tester.pumpWidget(MartenKpgApp(initialStore: store));
    await tester.pumpAndSettle();

    expect(find.text('Pabrik Pakan MARTEN'), findsOneWidget);
    expect(find.text('Theo'), findsOneWidget);
    expect(find.text('Dion'), findsNothing);
    expect(find.text('Mixing'), findsOneWidget);
    expect(find.text('Produksi'), findsOneWidget);
    expect(find.text('Stok'), findsOneWidget);
    expect(find.text('Operasi'), findsOneWidget);

    await tester.tap(find.text('Mixing'));
    await tester.pumpAndSettle();
    expect(find.text('Kalkulator Mixing & Solver ME v9.1'), findsOneWidget);

    // Tap AppBar user pill to open Account Settings & Logout
    await tester.tap(find.byKey(const ValueKey('appbar_user_pill')));
    await tester.pumpAndSettle();
    expect(find.text('Pengaturan Akun & Profil'), findsOneWidget);
    expect(find.text('@theo · pj_pabrik'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const ValueKey('account_logout_button')));
    await tester.tap(find.byKey(const ValueKey('account_logout_button')));
    await tester.pumpAndSettle();

    expect(store.isLoggedIn, isFalse);
    expect(find.text('Masuk ke Akun Anda'), findsOneWidget);
  });

  test('MartenStore clears legacy v1.7.1 Dion auto-login token on initPreferences and allows Theo offline login', () async {
    SharedPreferences.setMockInitialValues({
      'marten_operator': 'Dion',
      'marten_auth_token': 'legacy-dion-jwt',
    });
    final store = MartenStore();
    await store.initPreferences();

    // Legacy auto-login without marten_explicit_login_v18 MUST be cleared
    expect(store.isLoggedIn, isFalse);
    expect(store.activeOperator, isEmpty);
    expect(store.authToken, isNull);

    // Theo logs in against unreachable local server -> offline fallback logs in strictly as Theo
    final errWrong = await store.login(
      username: 'theo',
      pin: '9999',
      customServerUrl: 'http://127.0.0.1:1',
    );
    expect(errWrong, isNotNull);
    expect(store.isLoggedIn, isFalse);

    final errOk = await store.login(
      username: 'theo',
      pin: '1234',
      customServerUrl: 'http://127.0.0.1:1',
    );
    expect(errOk, isNull);
    expect(store.isLoggedIn, isTrue);
    expect(store.activeOperator, 'Theo');
    expect(store.authUsername, 'theo');
    expect(store.activeRole, 'pj_pabrik');

    // Restarting app restores Theo (never Dion)
    final restarted = MartenStore();
    await restarted.initPreferences();
    expect(restarted.isLoggedIn, isTrue);
    expect(restarted.activeOperator, 'Theo');
    expect(restarted.authUsername, 'theo');
  });

  test('MartenStore queues offline mutations cleanly in PendingSyncOp queue', () async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Theo',
      initialUsername: 'theo',
    );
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
    expect(store.batches.first.operatorName, 'Theo');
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
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Dion',
      initialUsername: 'dion',
    );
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

  test('MartenStore.evaluateWeightVariance flags >3% mismatch and passes <=3%', () {
    final ok = MartenStore.evaluateWeightVariance(outputSak25: 4, weighedKg: 102.0);
    expect(ok.nominalKg, 100.0);
    expect(ok.diffPct, 2.0);
    expect(ok.warning, isFalse);

    final warn = MartenStore.evaluateWeightVariance(outputSak25: 4, weighedKg: 108.5);
    expect(warn.nominalKg, 100.0);
    expect(warn.diffKg, 8.5);
    expect(warn.diffPct, 8.5);
    expect(warn.warning, isTrue);
  });

  test('PendingSyncOp preserves clientOpId, opType, and retryCount through JSON round-trip', () {
    const op = PendingSyncOp(
      id: 'mob-123',
      clientOpId: 'mob-123',
      opType: 'production',
      method: 'POST',
      path: '/api/production',
      payload: {'client_op_id': 'mob-123', 'variant': 'Grower'},
      label: 'Batch Test',
      createdAt: '2026-12-10T10:00:00Z',
      retryCount: 2,
      lastError: 'timeout',
    );
    final restored = PendingSyncOp.fromJson(op.toJson());
    expect(restored.clientOpId, 'mob-123');
    expect(restored.opType, 'production');
    expect(restored.retryCount, 2);
    expect(restored.lastError, 'timeout');
  });

  test('Gate D1 receipt only increments local stock on LULUS and enqueues W1 offline ops with clientOpId', () async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Theo',
      initialUsername: 'theo',
    );
    final jagungBefore = store.stocks.firstWhere((s) => s.code == 'JAGUNG').currentKg;

    await store.addStockReceipt(
      materialCode: 'JAGUNG',
      weightKg: 500,
      supplier: 'Pemasok Karantina',
      qcGateStatus: 'KARANTINA',
      moisturePct: 16.2,
      lotCode: 'LOT-JG-01',
    );
    expect(store.stocks.firstWhere((s) => s.code == 'JAGUNG').currentKg, jagungBefore);

    await store.addStockReceipt(
      materialCode: 'JAGUNG',
      weightKg: 300,
      supplier: 'Pemasok Lulus',
      qcGateStatus: 'LULUS',
      moisturePct: 12.1,
    );
    expect(store.stocks.firstWhere((s) => s.code == 'JAGUNG').currentKg, jagungBefore + 300);

    await store.addPreprocessLog(
      processType: 'Pengeringan Jagung',
      materialCode: 'JAGUNG',
      wetWeightKg: 200,
      dryWeightKg: 180,
      moistureStartPct: 18.0,
      moistureEndPct: 15.2,
    );
    await store.addLotoChecklist(
      shift: 'Shift 1',
      machineCode: 'AGR-LET180B',
      lotoVerified: true,
      magnetCleaned: true,
      screenIntact: true,
      apdComplete: true,
      singlePelletRuleOk: true,
      emergencyStopTested: true,
    );
    await store.addTduSoakTest(pelletType: 'Tepung Ikan + Lignobond', soakMinutes: 14.5);

    expect(store.pendingQueue.length, 5);
    expect(store.pendingQueue[0].opType, 'receipt');
    expect(store.pendingQueue[0].clientOpId, isNotEmpty);
    expect(store.pendingQueue[2].opType, 'preprocess');
    expect(store.pendingQueue[3].opType, 'loto');
    expect(store.pendingQueue[4].path, '/api/tdu-pellet/soak');
    expect(store.preprocessLogs.first['alarm_flag'], 1);
  });

  testWidgets('RBAC: Super Admin sees all 5 tabs, Saldo Kas Jual, WA Report, and all 4 Ops subtabs', (tester) async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Super Admin',
      initialUsername: 'admin',
      initialRole: 'admin',
      initialTitle: 'Super Administrator Sistem',
    );
    expect(store.isSuperAdmin, isTrue);
    expect(store.allowedTabIds, ['home', 'mixing', 'production', 'stock', 'operations']);
    expect(store.allowedOpsSubtabs, ['sales', 'pln', 'tasks', 'stes']);

    await tester.pumpWidget(MartenKpgApp(initialStore: store));
    await tester.pumpAndSettle();

    expect(find.text('Saldo Kas Jual'), findsOneWidget);
    expect(find.text('Laporan WA 17:00'), findsOneWidget);
    expect(find.text('Mixing'), findsOneWidget);
    expect(find.text('Produksi'), findsOneWidget);

    await tester.tap(find.text('Operasi'));
    await tester.pumpAndSettle();
    expect(find.text('Penjualan'), findsOneWidget);
    expect(find.text('Mesin & PLN'), findsOneWidget);
    expect(find.text('4W1H & Sync'), findsOneWidget);
    expect(find.text('Dokumen STES'), findsOneWidget);
  });

  testWidgets('RBAC: Operator (Pit) hides Saldo Kas Jual, WA Report, Sales & STES subtabs', (tester) async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Pit',
      initialUsername: 'pit',
      initialRole: 'operator',
      initialTitle: 'Operator Pabrik Bersertifikat',
    );
    expect(store.canSeeCashFinancials, isFalse);
    expect(store.canSeeHppGpm, isFalse);
    expect(store.canGenerateWaReport, isFalse);
    expect(store.allowedTabIds, ['home', 'mixing', 'production', 'stock', 'operations']);
    expect(store.allowedOpsSubtabs, ['pln', 'tasks']);

    await tester.pumpWidget(MartenKpgApp(initialStore: store));
    await tester.pumpAndSettle();

    expect(find.text('Saldo Kas Jual'), findsNothing);
    expect(find.text('Tugas 4W1H'), findsOneWidget);
    expect(find.text('Laporan WA 17:00'), findsNothing);
    expect(find.text('STOP K3'), findsOneWidget);

    await tester.tap(find.text('Operasi'));
    await tester.pumpAndSettle();
    expect(find.text('Penjualan'), findsNothing);
    expect(find.text('Dokumen STES'), findsNothing);
    expect(find.text('Mesin & PLN'), findsOneWidget);
    expect(find.text('4W1H & Sync'), findsOneWidget);
  });

  testWidgets('RBAC: Penjualan (Jidon) only sees 3 tabs (no Mixing/Produksi) and hides cash expenses', (tester) async {
    final store = MartenStore(
      initialLoggedIn: true,
      initialPrefsLoaded: true,
      initialOperator: 'Jidon',
      initialUsername: 'jidon',
      initialRole: 'penjualan',
      initialTitle: 'Penjualan & Pemasaran',
    );
    expect(store.allowedTabIds, ['home', 'stock', 'operations']);
    expect(store.allowedOpsSubtabs, ['sales', 'tasks']);
    expect(store.canSeeCashExpenses, isFalse);
    expect(store.canSeeCashFinancials, isFalse);
    expect(store.canActivateEmergencyStop, isFalse);

    await tester.pumpWidget(MartenKpgApp(initialStore: store));
    await tester.pumpAndSettle();

    expect(find.text('Beranda'), findsOneWidget);
    expect(find.text('Stok'), findsOneWidget);
    expect(find.text('Operasi'), findsOneWidget);
    expect(find.text('Mixing'), findsNothing);
    expect(find.text('Produksi'), findsNothing);
    expect(find.text('Saldo Kas Jual'), findsNothing);
    expect(find.text('Laporan WA 17:00'), findsNothing);
    expect(find.text('STOP K3'), findsNothing);

    await tester.tap(find.text('Operasi'));
    await tester.pumpAndSettle();
    expect(find.text('Penjualan'), findsOneWidget);
    expect(find.text('4W1H & Sync'), findsOneWidget);
    expect(find.text('Mesin & PLN'), findsNothing);
    expect(find.text('Dokumen STES'), findsNothing);
    expect(find.text('Saldo Kas Penjualan'), findsNothing);
    expect(find.text('Order & Sampel Pelanggan'), findsOneWidget);
  });
}



