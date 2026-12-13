import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'formula_engine.dart';

class ProductionBatch {
  final int? id;
  final String batchCode;
  final String prodDate;
  final String expiryDate;
  final String session;
  final String variant;
  final double jagungKg;
  final double dedakKg;
  final double tepungIkanKg;
  final double mineral10Kg;
  final double pigmixKg;
  final double lignobondKg;
  final double totalInputKg;
  final double outputSak25;
  final double effectiveKg;
  final double yieldPct;
  final double moistureDoughPct;
  final double moistureDryPct;
  final String qcStatus;
  final bool formulaCompliant;
  final String operatorName;
  final String notes;

  const ProductionBatch({
    this.id,
    required this.batchCode,
    required this.prodDate,
    required this.expiryDate,
    required this.session,
    required this.variant,
    required this.jagungKg,
    required this.dedakKg,
    required this.tepungIkanKg,
    required this.mineral10Kg,
    required this.pigmixKg,
    required this.lignobondKg,
    required this.totalInputKg,
    required this.outputSak25,
    required this.effectiveKg,
    required this.yieldPct,
    required this.moistureDoughPct,
    required this.moistureDryPct,
    required this.qcStatus,
    required this.formulaCompliant,
    required this.operatorName,
    required this.notes,
  });

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'batch_code': batchCode,
        'prod_date': prodDate,
        'expiry_date': expiryDate,
        'session': session,
        'variant': variant,
        'jagung_kg': jagungKg,
        'dedak_kg': dedakKg,
        'tepung_ikan_kg': tepungIkanKg,
        'mineral10_kg': mineral10Kg,
        'pigmix_kg': pigmixKg,
        'lignobond_kg': lignobondKg,
        'total_input_kg': totalInputKg,
        'output_sak25': outputSak25,
        'effective_kg': effectiveKg,
        'yield_pct': yieldPct,
        'moisture_dough_pct': moistureDoughPct,
        'moisture_dry_pct': moistureDryPct,
        'qc_status': qcStatus,
        'formula_compliant': formulaCompliant ? 1 : 0,
        'operator_name': operatorName,
        'notes': notes,
      };

  factory ProductionBatch.fromJson(Map<String, dynamic> j) => ProductionBatch(
        id: (j['id'] as num?)?.toInt(),
        batchCode: (j['batch_code'] ?? '').toString(),
        prodDate: (j['prod_date'] ?? '').toString(),
        expiryDate: (j['expiry_date'] ?? '').toString(),
        session: (j['session'] ?? 'Pagi').toString(),
        variant: (j['variant'] ?? 'Grower').toString(),
        jagungKg: (j['jagung_kg'] as num?)?.toDouble() ?? 0,
        dedakKg: (j['dedak_kg'] as num?)?.toDouble() ?? 0,
        tepungIkanKg: (j['tepung_ikan_kg'] as num?)?.toDouble() ?? 0,
        mineral10Kg: (j['mineral10_kg'] as num?)?.toDouble() ?? 0,
        pigmixKg: (j['pigmix_kg'] as num?)?.toDouble() ?? 0,
        lignobondKg: (j['lignobond_kg'] as num?)?.toDouble() ?? 0,
        totalInputKg: (j['total_input_kg'] as num?)?.toDouble() ?? 0,
        outputSak25: (j['output_sak25'] as num?)?.toDouble() ?? 0,
        effectiveKg: (j['effective_kg'] as num?)?.toDouble() ?? 0,
        yieldPct: (j['yield_pct'] as num?)?.toDouble() ?? 98.0,
        moistureDoughPct: (j['moisture_dough_pct'] as num?)?.toDouble() ?? 28.0,
        moistureDryPct: (j['moisture_dry_pct'] as num?)?.toDouble() ?? 10.8,
        qcStatus: (j['qc_status'] ?? 'LOLOS (≤12%)').toString(),
        formulaCompliant: (j['formula_compliant'] == 1 || j['formula_compliant'] == true),
        operatorName: (j['operator_name'] ?? 'Gabriel').toString(),
        notes: (j['notes'] ?? '').toString(),
      );
}

class StockItem {
  final String code;
  final String name;
  final double currentKg;
  final double avgDailyUseKg;
  final double coverageDays;
  final int reorderPointKg;
  final String status;
  final int maxFeedSak50;
  final int pricePerKg;

  const StockItem({
    required this.code,
    required this.name,
    required this.currentKg,
    required this.avgDailyUseKg,
    required this.coverageDays,
    required this.reorderPointKg,
    required this.status,
    required this.maxFeedSak50,
    required this.pricePerKg,
  });

  StockItem copyWith({double? currentKg}) {
    final nextKg = currentKg ?? this.currentKg;
    final nextCov = avgDailyUseKg > 0 ? double.parse((nextKg / avgDailyUseKg).toStringAsFixed(1)) : 999.0;
    final nextStatus = nextKg <= 0 || nextCov < 7
        ? 'Kritis'
        : (nextKg <= reorderPointKg || nextCov < 32 ? 'Pesan Ulang' : 'Aman');
    return StockItem(
      code: code,
      name: name,
      currentKg: nextKg,
      avgDailyUseKg: avgDailyUseKg,
      coverageDays: nextCov,
      reorderPointKg: reorderPointKg,
      status: nextStatus,
      maxFeedSak50: maxFeedSak50,
      pricePerKg: pricePerKg,
    );
  }
}

class SalesEntry {
  final int? id;
  final String date;
  final String customerName;
  final String type;
  final double sak25;
  final double sak50;
  final int debit;
  final int credit;
  final String status;
  final String notes;

  const SalesEntry({
    this.id,
    required this.date,
    required this.customerName,
    required this.type,
    required this.sak25,
    required this.sak50,
    required this.debit,
    required this.credit,
    required this.status,
    required this.notes,
  });
}

class Task4W1H {
  final int id;
  final int taskNo;
  final String phase;
  final String whatTask;
  final String whoPj;
  final String whoExecutor;
  final String whenEnd;
  final String status;

  const Task4W1H({
    required this.id,
    required this.taskNo,
    required this.phase,
    required this.whatTask,
    required this.whoPj,
    required this.whoExecutor,
    required this.whenEnd,
    required this.status,
  });

  Task4W1H copyWith({String? status}) => Task4W1H(
        id: id,
        taskNo: taskNo,
        phase: phase,
        whatTask: whatTask,
        whoPj: whoPj,
        whoExecutor: whoExecutor,
        whenEnd: whenEnd,
        status: status ?? this.status,
      );
}

class PlnOutage {
  final int? id;
  final String date;
  final String startTime;
  final String endTime;
  final int durationMinutes;
  final String machines;
  final String notes;

  const PlnOutage({
    this.id,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.durationMinutes,
    required this.machines,
    required this.notes,
  });
}

class PendingSyncOp {
  final String id;
  final String clientOpId;
  final String? opType; // 'production', 'receipt', 'preprocess', 'loto' for /api/sync/offline-batch
  final String method; // POST, PATCH, or DELETE
  final String path; // e.g. /api/production
  final Map<String, dynamic> payload;
  final String label;
  final String createdAt;
  final int retryCount;
  final String? lastError;

  const PendingSyncOp({
    required this.id,
    String? clientOpId,
    this.opType,
    required this.method,
    required this.path,
    required this.payload,
    required this.label,
    required this.createdAt,
    this.retryCount = 0,
    this.lastError,
  }) : clientOpId = clientOpId ?? id;

  PendingSyncOp copyWith({int? retryCount, String? lastError}) => PendingSyncOp(
        id: id,
        clientOpId: clientOpId,
        opType: opType,
        method: method,
        path: path,
        payload: payload,
        label: label,
        createdAt: createdAt,
        retryCount: retryCount ?? this.retryCount,
        lastError: lastError ?? this.lastError,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'client_op_id': clientOpId,
        if (opType != null) 'op_type': opType,
        'method': method,
        'path': path,
        'payload': payload,
        'label': label,
        'created_at': createdAt,
        'retry_count': retryCount,
        if (lastError != null) 'last_error': lastError,
      };

  factory PendingSyncOp.fromJson(Map<String, dynamic> j) => PendingSyncOp(
        id: j['id']?.toString() ?? '',
        clientOpId: (j['client_op_id'] ?? j['id'])?.toString() ?? '',
        opType: j['op_type']?.toString(),
        method: j['method']?.toString() ?? 'POST',
        path: j['path']?.toString() ?? '',
        payload: (j['payload'] as Map?)?.cast<String, dynamic>() ?? const {},
        label: j['label']?.toString() ?? 'Transaksi Offline',
        createdAt: j['created_at']?.toString() ?? '',
        retryCount: (j['retry_count'] as num?)?.toInt() ?? 0,
        lastError: j['last_error']?.toString(),
      );
}

class KpgUserAccount {
  final String username;
  final String fullName;
  final String role;
  final String title;
  final String authorityLevel;
  final bool certifiedOperator;

  const KpgUserAccount({
    required this.username,
    required this.fullName,
    required this.role,
    required this.title,
    this.authorityLevel = '',
    this.certifiedOperator = false,
  });

  factory KpgUserAccount.fromJson(Map<String, dynamic> j) => KpgUserAccount(
        username: (j['username'] ?? '').toString(),
        fullName: (j['full_name'] ?? j['username'] ?? '').toString(),
        role: (j['role'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        authorityLevel: (j['authority_level'] ?? '').toString(),
        certifiedOperator: j['certified_operator'] == true || j['certified_operator'] == 1,
      );
}

class MartenStore extends ChangeNotifier {
  static const List<KpgUserAccount> defaultKpgUsers = [
    KpgUserAccount(
      username: 'admin',
      fullName: 'Super Admin',
      role: 'admin',
      title: 'Super Administrator Sistem',
      authorityLevel: 'Super Akses Penuh (100% Sistem)',
      certifiedOperator: true,
    ),
    KpgUserAccount(
      username: 'theo',
      fullName: 'Theo',
      role: 'pj_pabrik',
      title: 'Penanggung Jawab Pabrik (PJ)',
      authorityLevel: 'Putuskan Sendiri (Operasional)',
      certifiedOperator: false,
    ),
    KpgUserAccount(
      username: 'gabriel',
      fullName: 'Gabriel',
      role: 'supervisor',
      title: 'Pelaksana Lapangan Senior',
      authorityLevel: 'Operasi & QC Harian',
      certifiedOperator: true,
    ),
    KpgUserAccount(
      username: 'dion',
      fullName: 'Dion',
      role: 'manajer_proyek',
      title: 'Manajer Proyek & Formulator',
      authorityLevel: 'Konsultasi & Approval Formula',
      certifiedOperator: true,
    ),
    KpgUserAccount(
      username: 'pak_eng',
      fullName: 'Pak Eng Go',
      role: 'direktur',
      title: 'Direktur PT KPG (Eskalasi Tertinggi)',
      authorityLevel: 'Eskalasi Tertinggi',
      certifiedOperator: false,
    ),
    KpgUserAccount(
      username: 'shanti',
      fullName: 'Shanti',
      role: 'keuangan',
      title: 'Pengadaan & Keuangan (PR / UM Closingan)',
      authorityLevel: 'Pengadaan & Kas',
      certifiedOperator: false,
    ),
    KpgUserAccount(
      username: 'jidon',
      fullName: 'Jidon',
      role: 'penjualan',
      title: 'Penjualan & Pemasaran',
      authorityLevel: 'Penjualan & Agen',
      certifiedOperator: false,
    ),
    KpgUserAccount(
      username: 'pit',
      fullName: 'Pit',
      role: 'operator',
      title: 'Operator Pabrik Bersertifikat',
      authorityLevel: 'Operator Mesin SOP',
      certifiedOperator: true,
    ),
    KpgUserAccount(
      username: 'jerry',
      fullName: 'Jerry',
      role: 'staf_uji_coba',
      title: 'Staf Lapangan (Masa Uji Coba)',
      authorityLevel: 'Bantu Angkut/Jemur/Kemas (Dilarang Mesin Utama Sendiri)',
      certifiedOperator: false,
    ),
  ];

  // Role-Based Access Control (RBAC) getters synced with backend/src/config/rbac.js
  String get _normRole => activeRole.trim().toLowerCase();
  bool get isSuperAdmin => _normRole == 'admin';
  bool get canSeeCashFinancials =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'keuangan'}.contains(_normRole);
  bool get canSeeHppGpm =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'keuangan'}.contains(_normRole);
  bool get canAccessMixing =>
      isSuperAdmin ||
      const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator', 'staf_uji_coba'}.contains(_normRole);
  bool get canAccessProduction =>
      isSuperAdmin ||
      const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator', 'staf_uji_coba'}.contains(_normRole);
  bool get canInputProduction =>
      isSuperAdmin || const {'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator'}.contains(_normRole);
  bool get canVerifyProduction =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor'}.contains(_normRole);
  bool get canAccessSales =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik', 'keuangan', 'penjualan'}.contains(_normRole);
  bool get canSeeCashExpenses =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik', 'keuangan'}.contains(_normRole);
  bool get canAccessPlnLoto =>
      isSuperAdmin ||
      const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator', 'staf_uji_coba'}.contains(_normRole);
  bool get canAccessStes =>
      isSuperAdmin || const {'direktur', 'manajer_proyek'}.contains(_normRole);
  bool get canGenerateWaReport =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor'}.contains(_normRole);
  bool get canActivateEmergencyStop =>
      isSuperAdmin ||
      const {'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator', 'staf_uji_coba'}.contains(_normRole);
  bool get canReleaseEmergencyStop =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik'}.contains(_normRole);
  bool get canReceiveStock =>
      isSuperAdmin ||
      const {'manajer_proyek', 'pj_pabrik', 'supervisor', 'keuangan', 'operator', 'staf_uji_coba'}
          .contains(_normRole);
  bool get canRecordSales =>
      isSuperAdmin || const {'manajer_proyek', 'pj_pabrik', 'keuangan', 'penjualan'}.contains(_normRole);
  bool get canTriggerSheetsSync =>
      isSuperAdmin || const {'direktur', 'manajer_proyek', 'pj_pabrik'}.contains(_normRole);

  List<String> get allowedTabIds => [
        'home',
        if (canAccessMixing) 'mixing',
        if (canAccessProduction) 'production',
        'stock',
        'operations',
      ];

  List<String> get allowedOpsSubtabs => [
        if (canAccessSales) 'sales',
        if (canAccessPlnLoto) 'pln',
        'tasks',
        if (canAccessStes) 'stes',
      ];

  String serverUrl = 'https://kpg.saprapor.com';
  bool isSynced = false;
  String syncStatus = 'Mode Offline Lapangan (Server: kpg.saprapor.com)';

  // Explicit per-device login session (never hardcoded to Dion)
  bool isLoggedIn = false;
  bool prefsLoaded = false;
  String activeOperator = '';
  String authUsername = '';
  String activeRole = '';
  String activeTitle = '';
  String activeAuthority = '';
  bool activeCertified = false;
  String authPin = '';
  String? authToken;
  bool emergencyStop = false;

  List<KpgUserAccount> availableUsers = List<KpgUserAccount>.from(defaultKpgUsers);

  // Persistent Offline-First Write Queue (replayed FIFO when server reconnects)
  List<PendingSyncOp> pendingQueue = [];

  // Connected Google Drive Folder & Sheets IDs
  final String gdriveFolderId = '1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R';
  final String gdriveFolderUrl =
      'https://drive.google.com/drive/folders/1JbNJhKEt2zoOyHwqYkkXvLSeMrFzis0R?usp=drive_link';
  final String gsheetsKalkulatorId = '1K473932HGmRvjG4FJtum0rB-8GGKnPXlgUOqYH3D30M';

  // Exact synced KPIs from Kalkulator_Bahan_Pakan_KPG_v3 (30 Nov 2026)
  double baseOutputSak50 = 169.6;
  double baseFinishedSak25 = 171.3;
  double validYieldPct = 98.3;
  int plnPowerVa = 7700;

  // Prefill transfer from Mixing -> Produksi
  MixingCalculation? pendingMixForProduction;

  List<ProductionBatch> batches = [];
  List<StockItem> stocks = [];
  List<SalesEntry> sales = [];
  List<Task4W1H> tasks = [];
  List<PlnOutage> outages = [];
  List<Map<String, String>> machineCatalog = [];
  List<Map<String, dynamic>> preprocessLogs = [];
  List<Map<String, dynamic>> lotoChecklists = [];
  List<Map<String, dynamic>> tduSoakLogs = [];

  static ({double nominalKg, double diffKg, double diffPct, bool warning}) evaluateWeightVariance({
    required double outputSak25,
    double outputSak50 = 0,
    required double weighedKg,
  }) {
    final nominalKg = outputSak25 * 25.0 + outputSak50 * 50.0;
    if (nominalKg <= 0 || weighedKg <= 0) {
      return (nominalKg: nominalKg, diffKg: 0.0, diffPct: 0.0, warning: false);
    }
    final diffKg = (weighedKg - nominalKg).abs();
    final diffPct = double.parse(((diffKg / nominalKg) * 100.0).toStringAsFixed(2));
    return (
      nominalKg: double.parse(nominalKg.toStringAsFixed(2)),
      diffKg: double.parse(diffKg.toStringAsFixed(2)),
      diffPct: diffPct,
      warning: diffPct > 3.0,
    );
  }

  MartenStore({
    bool initialLoggedIn = false,
    bool initialPrefsLoaded = false,
    String initialOperator = '',
    String initialUsername = '',
    String initialRole = '',
    String initialTitle = '',
    String initialAuthority = '',
    bool initialCertified = false,
  }) {
    isLoggedIn = initialLoggedIn;
    prefsLoaded = initialPrefsLoaded;
    activeOperator = initialOperator;
    authUsername = initialUsername;
    activeRole = initialRole;
    activeTitle = initialTitle;
    activeAuthority = initialAuthority;
    activeCertified = initialCertified;
    _loadDefaultSeed();
  }

  void _loadDefaultSeed() {
    batches = [
      const ProductionBatch(
        batchCode: 'MRT-20261130-133',
        prodDate: '2026-11-30',
        expiryDate: '2027-02-28',
        session: 'Pagi',
        variant: 'Grower',
        jagungKg: 40,
        dedakKg: 10,
        tepungIkanKg: 25,
        mineral10Kg: 1.00,
        pigmixKg: 0.45,
        lignobondKg: 0.07,
        totalInputKg: 76.52,
        outputSak25: 2.0,
        effectiveKg: 72.0,
        yieldPct: 94.1,
        moistureDoughPct: 27.5,
        moistureDryPct: 10.6,
        qcStatus: 'LOLOS (≤12%)',
        formulaCompliant: false,
        operatorName: 'Pit',
        notes: 'Gabriel sakit, Jerry tidak hadir, Pit masuk. Mesin baru 4 roller banyak tepung & panas di sesi akhir.',
      ),
      const ProductionBatch(
        batchCode: 'MRT-20261130-132',
        prodDate: '2026-11-30',
        expiryDate: '2027-02-28',
        session: 'Pagi',
        variant: 'Grower',
        jagungKg: 200,
        dedakKg: 50,
        tepungIkanKg: 95,
        mineral10Kg: 3.55,
        pigmixKg: 1.50,
        lignobondKg: 0.35,
        totalInputKg: 350.4,
        outputSak25: 10.0,
        effectiveKg: 350.0,
        yieldPct: 99.9,
        moistureDoughPct: 27.5,
        moistureDryPct: 10.6,
        qcStatus: 'LOLOS (≤12%)',
        formulaCompliant: true,
        operatorName: 'Pit',
        notes: '5 batch pagi normal (termasuk 1 sak 25kg dibeli)',
      ),
      const ProductionBatch(
        batchCode: 'MRT-20261128-127',
        prodDate: '2026-11-28',
        expiryDate: '2027-02-26',
        session: 'Pagi',
        variant: 'Grower',
        jagungKg: 80,
        dedakKg: 20,
        tepungIkanKg: 38,
        mineral10Kg: 1.42,
        pigmixKg: 0.60,
        lignobondKg: 0.14,
        totalInputKg: 140.16,
        outputSak25: 4.0,
        effectiveKg: 140.0,
        yieldPct: 99.9,
        moistureDoughPct: 27.5,
        moistureDryPct: 10.5,
        qcStatus: 'LOLOS (≤12%)',
        formulaCompliant: true,
        operatorName: 'Gabriel',
        notes: 'Listrik PLN padam sejak pukul 10.00 WIT hingga pukul 16.30 WIT (6,5 jam).',
      ),
      const ProductionBatch(
        batchCode: 'MRT-20261127-125',
        prodDate: '2026-11-27',
        expiryDate: '2027-02-25',
        session: 'Pagi',
        variant: 'Grower',
        jagungKg: 200,
        dedakKg: 50,
        tepungIkanKg: 95,
        mineral10Kg: 3.55,
        pigmixKg: 1.50,
        lignobondKg: 0.35,
        totalInputKg: 350.4,
        outputSak25: 10.0,
        effectiveKg: 350.0,
        yieldPct: 99.9,
        moistureDoughPct: 27.0,
        moistureDryPct: 10.5,
        qcStatus: 'LOLOS (≤12%)',
        formulaCompliant: true,
        operatorName: 'Gabriel',
        notes: '5 batch pagi stabil (350 kg) — stok gudang 50 sak 50kg + 50 sak 25kg',
      ),
      const ProductionBatch(
        batchCode: 'MRT-20261126-120',
        prodDate: '2026-11-26',
        expiryDate: '2027-02-24',
        session: 'Pagi',
        variant: 'Grower',
        jagungKg: 200,
        dedakKg: 50,
        tepungIkanKg: 95,
        mineral10Kg: 3.55,
        pigmixKg: 1.50,
        lignobondKg: 0.35,
        totalInputKg: 350.4,
        outputSak25: 10.0,
        effectiveKg: 350.0,
        yieldPct: 99.9,
        moistureDoughPct: 27.0,
        moistureDryPct: 10.5,
        qcStatus: 'LOLOS (≤12%)',
        formulaCompliant: true,
        operatorName: 'Gabriel',
        notes: '5 batch pagi konsisten (350 kg/hari)',
      ),
    ];

    stocks = const [
      StockItem(code: 'JAGUNG', name: 'Jagung Kuning', currentKg: 4216, avgDailyUseKg: 93.1, coverageDays: 45.0, reorderPointKg: 2978, status: 'Aman', maxFeedSak50: 155, pricePerKg: 6000),
      StockItem(code: 'BEKATUL', name: 'Bekatul Murni', currentKg: 5953, avgDailyUseKg: 22.4, coverageDays: 265.0, reorderPointKg: 718, status: 'Aman', maxFeedSak50: 1158, pricePerKg: 3200),
      StockItem(code: 'TEPUNG_IKAN', name: 'Tepung Ikan Banyuwangi', currentKg: 14582, avgDailyUseKg: 45.3, coverageDays: 321.0, reorderPointKg: 1450, status: 'Aman', maxFeedSak50: 883, pricePerKg: 6000),
      StockItem(code: 'MINERAL10', name: 'Mineral-10', currentKg: 620, avgDailyUseKg: 1.7, coverageDays: 371.0, reorderPointKg: 53, status: 'Aman', maxFeedSak50: 1239, pricePerKg: 10400),
      StockItem(code: 'PIGMIX', name: 'Pigmix', currentKg: 130, avgDailyUseKg: 0.8, coverageDays: 166.0, reorderPointKg: 25, status: 'Aman', maxFeedSak50: 520, pricePerKg: 39500),
      StockItem(code: 'LIGNOBOND', name: 'Lignobond (Perekat)', currentKg: 56, avgDailyUseKg: 0.3, coverageDays: 175.0, reorderPointKg: 10, status: 'Aman', maxFeedSak50: 1121, pricePerKg: 40500),
    ];

    sales = const [
      SalesEntry(date: '2026-11-24', customerName: 'Operasional — Isi Bensin', type: 'Operasional', sak25: 0, sak50: 0, debit: 0, credit: 50000, status: 'Lunas', notes: 'BBM kunjungan retail'),
      SalesEntry(date: '2026-11-24', customerName: 'Jun (Retail Pakan)', type: 'Marketing', sak25: 1, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Prospek agen konsinyasi'),
      SalesEntry(date: '2026-11-23', customerName: 'Amoye (Bapak Suku Mee)', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Repeat order 1 sak 25kg'),
      SalesEntry(date: '2026-11-19', customerName: 'Amoye (Bapak Suku Mee)', type: 'Order', sak25: 0, sak50: 1, debit: 540000, credit: 0, status: 'Lunas', notes: 'Ambil sore di gudang'),
      SalesEntry(date: '2026-11-18', customerName: 'Sample Jeremy', type: 'Marketing', sak25: 1, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Sampel peternak'),
      SalesEntry(date: '2026-11-17', customerName: 'Ongkir Pak Sitohang', type: 'Ongkir', sak25: 0, sak50: 0, debit: 0, credit: 350000, status: 'Lunas', notes: 'Sewa mobil antar pakan'),
      SalesEntry(date: '2026-11-17', customerName: 'Pak Sitohang', type: 'Order', sak25: 0, sak50: 10, debit: 5300000, credit: 0, status: 'Lunas', notes: '10 sak @50kg Starter/Grower'),
      SalesEntry(date: '2026-11-12', customerName: 'Ibu Yolena', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Order 1 sak @25kg'),
      SalesEntry(date: '2026-10-31', customerName: 'Marius Tebai (Distributor KPG)', type: 'Order Distributor', sak25: 26, sak50: 0, debit: 6630000, credit: 0, status: 'Lunas', notes: 'Harga distributor Rp 255.000'),
      SalesEntry(date: '2026-10-22', customerName: 'Agus', type: 'Order', sak25: 23, sak50: 0, debit: 6210000, credit: 0, status: 'Lunas', notes: 'Order 23 sak @25kg'),
      SalesEntry(date: '2026-10-20', customerName: 'Isi bensin', type: 'Operasional', sak25: 0, sak50: 0, debit: 0, credit: 63000, status: 'Lunas', notes: 'BBM operasional'),
      SalesEntry(date: '2026-10-19', customerName: 'Ganti ban *Pecah', type: 'Ongkir', sak25: 0, sak50: 0, debit: 0, credit: 380000, status: 'Lunas', notes: 'Perbaikan ban kendaraan antar'),
      SalesEntry(date: '2026-10-18', customerName: 'Mama Pendeta', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Order 1 sak @25kg'),
      SalesEntry(date: '2026-10-18', customerName: 'Sample Demas Sinaga', type: 'Marketing', sak25: 1, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Sampel marketing'),
      SalesEntry(date: '2026-10-17', customerName: 'Pak Sinaga', type: 'Order', sak25: 3, sak50: 0, debit: 810000, credit: 0, status: 'Lunas', notes: 'Order 3 sak @25kg'),
      SalesEntry(date: '2026-10-17', customerName: 'Isi bensin', type: 'Operasional', sak25: 0, sak50: 0, debit: 0, credit: 50000, status: 'Lunas', notes: 'BBM operasional'),
      SalesEntry(date: '2026-10-16', customerName: 'Mas Nugroho', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Order 1 sak @25kg'),
      SalesEntry(date: '2026-10-16', customerName: 'Sample Martinus Tebai', type: 'Marketing', sak25: 1, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Sampel marketing'),
      SalesEntry(date: '2026-10-16', customerName: 'Geraldus Gombo', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Order 1 sak @25kg'),
      SalesEntry(date: '2026-10-15', customerName: 'Isi bensin', type: 'Operasional', sak25: 0, sak50: 0, debit: 0, credit: 60000, status: 'Lunas', notes: 'BBM operasional'),
      SalesEntry(date: '2026-10-15', customerName: 'Mama Pendeta', type: 'Order', sak25: 1, sak50: 0, debit: 270000, credit: 0, status: 'Lunas', notes: 'Order 1 sak @25kg'),
      SalesEntry(date: '2026-10-15', customerName: 'Sample Geraldus Gombo', type: 'Marketing', sak25: 1, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Sampel marketing'),
      SalesEntry(date: '2026-10-15', customerName: 'Sample Marius Tebai', type: 'Order', sak25: 0, sak50: 0, debit: 0, credit: 0, status: 'Sampel', notes: 'Sampel distributor'),
      SalesEntry(date: '2026-10-15', customerName: 'Mama Berta', type: 'Order', sak25: 2, sak50: 0, debit: 540000, credit: 0, status: 'Lunas', notes: 'Order 2 sak @25kg'),
    ];

    tasks = const [
      Task4W1H(id: 1, taskNo: 1, phase: 'A. Serah Terima', whatTask: 'Briefing kondisi pabrik, target, formula & stok', whoPj: 'Dion', whoExecutor: 'Theo', whenEnd: '2026-11-14', status: 'Selesai'),
      Task4W1H(id: 4, taskNo: 4, phase: 'A. Serah Terima', whatTask: 'Konektor GDrive 03_Pabrik_Pakan & Kalkulator v3 aktif', whoPj: 'Dion', whoExecutor: 'Theo', whenEnd: '2026-11-27', status: 'Selesai'),
      Task4W1H(id: 7, taskNo: 7, phase: 'B. Produksi', whatTask: 'Log produksi harian 133 batch tercatat s.d. 30 Nov', whoPj: 'Theo', whoExecutor: 'Gabriel', whenEnd: '2026-12-05', status: 'Selesai'),
      Task4W1H(id: 8, taskNo: 8, phase: 'B. Produksi', whatTask: 'Ukur arus tiap mesin (clamp meter) beban penuh', whoPj: 'Theo', whoExecutor: 'Gabriel + Teknisi', whenEnd: '2026-11-19', status: 'Proses'),
      Task4W1H(id: 9, taskNo: 9, phase: 'B. Produksi', whatTask: 'Jadwal giliran mesin PLN 7.700 VA (LET180B prioritas)', whoPj: 'Theo', whoExecutor: 'Gabriel', whenEnd: '2026-12-05', status: 'Selesai'),
      Task4W1H(id: 10, taskNo: 10, phase: 'B. Produksi', whatTask: 'Pasang katrol listrik angkat karung (cegah insiden)', whoPj: 'Theo', whoExecutor: 'Gabriel, Pit', whenEnd: '2026-11-27', status: 'Proses'),
      Task4W1H(id: 14, taskNo: 14, phase: 'B. Produksi', whatTask: 'Terapkan SOP Air Panas 85-95°C & perluas area jemur', whoPj: 'Theo', whoExecutor: 'Gabriel, Pit, Jerry', whenEnd: '2026-11-30', status: 'Proses'),
      Task4W1H(id: 17, taskNo: 17, phase: 'C. Listrik & PLN', whatTask: 'Konfirmasi tanggal pasang PLN 23 kVA 3-fasa', whoPj: 'Theo', whoExecutor: 'Shanti', whenEnd: '2026-11-18', status: 'Proses'),
      Task4W1H(id: 20, taskNo: 20, phase: 'D. Penjualan', whatTask: 'Daftar ≥ 20 peternak sasaran P1/P2 Nabire', whoPj: 'Theo', whoExecutor: 'Jidon', whenEnd: '2026-11-20', status: 'Proses'),
      Task4W1H(id: 26, taskNo: 26, phase: 'E. Ritme', whatTask: 'Laporan sore 17:00 WIT via WhatsApp ke Dion & Pak Eng', whoPj: 'Theo', whoExecutor: 'Gabriel', whenEnd: '2026-12-05', status: 'Proses'),
      Task4W1H(id: 30, taskNo: 30, phase: 'F. Dion Off', whatTask: 'Jadwal piket Natal/Tahun Baru & buffer pakan babi KPG 3 hr', whoPj: 'Theo', whoExecutor: 'Gabriel', whenEnd: '2026-12-24', status: 'Belum'),
    ];

    outages = const [
      PlnOutage(date: '2026-11-28', startTime: '10:00', endTime: '16:30', durationMinutes: 390, machines: 'LET180B, LET160B-1, AGR-MVT100', notes: 'Padam PLN 6,5 jam (LOG PRODUKSI 28 Nov)'),
      PlnOutage(date: '2026-11-19', startTime: '10:20', endTime: '11:05', durationMinutes: 45, machines: 'LET160B-1, DRYER-01', notes: 'MCB trip beban puncak'),
      PlnOutage(date: '2026-11-15', startTime: '13:15', endTime: '14:45', durationMinutes: 90, machines: 'LET180B', notes: 'Padam mendadak siang'),
      PlnOutage(date: '2026-09-30', startTime: '11:00', endTime: '16:00', durationMinutes: 300, machines: 'LET180B, AGR-MVT100', notes: 'Padam 5 jam; lanjut sesi malam'),
    ];

    machineCatalog = const [
      {'code': 'AGR-LET180B', 'name': 'Pelet 4 Roller Listrik (Aktif)', 'spec': '5,5 kW 220V · ±250 kg/jam · 4 roller', 'price': 'Rp 6.990.000'},
      {'code': 'AGR-LET160B', 'name': 'Pelet 3 Roller Listrik (Aktif #1/#2)', 'spec': '5,5 kW 220V · 200-250 kg/jam · 3 roller', 'price': 'Rp 6.450.000'},
      {'code': 'AGR-MVT100', 'name': 'Mixer Vertikal Stainless (Aktif)', 'spec': '3,0 kW 220V · 100 kg/proses', 'price': 'Rp 7.990.000'},
      {'code': 'AGR-HMR90', 'name': 'Hammer Mill Jagung (Stasiun S2)', 'spec': '3,0 kW 220V · ±600 kg/jam · 24 hammer', 'price': 'Rp 4.990.000'},
      {'code': 'AGR-MH50', 'name': 'Mixer Horizontal Kering & Basah', 'spec': '3,0 kW 220V · 50 kg/proses', 'price': 'Rp 9.900.000'},
      {'code': 'AGR-LET180B-D', 'name': 'Pelet 4 Roller Diesel 8 HP', 'spec': 'Diesel 8 HP · ±250 kg/jam (bebas PLN)', 'price': 'Rp 15.290.000'},
      {'code': 'AGR-LET210', 'name': 'Pelet 3-Fasa 380V (Upgrade 23 kVA)', 'spec': '7,5 kW 380V · 220-260 kg/jam', 'price': 'Rp 15.900.000'},
      {'code': 'AGR-LET300', 'name': 'Pelet Industri 3-Fasa 1 Ton/Jam', 'spec': '22 kW 380V · 800-1000 kg/jam', 'price': 'Rp 39.000.000'},
      {'code': 'AGR-LET400', 'name': 'Pelet Komersial 3-Fasa 2 Ton/Jam', 'spec': '37 kW 380V · 1500-2000 kg/jam', 'price': 'Rp 64.900.000'},
    ];
  }

  Map<String, String> _authHeaders() {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (authToken != null && authToken!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $authToken';
    }
    return headers;
  }

  Future<void> _persistQueue() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        'marten_pending_ops_v1',
        jsonEncode(pendingQueue.map((e) => e.toJson()).toList()),
      );
    } catch (_) {}
  }

  void _enqueueOp({
    required String method,
    required String path,
    required Map<String, dynamic> payload,
    required String label,
    String? opType,
    String? clientOpId,
  }) {
    final opId = clientOpId ?? 'mob-${DateTime.now().microsecondsSinceEpoch}-${pendingQueue.length}';
    final enrichedPayload = <String, dynamic>{
      ...payload,
      if (opType != null) 'client_op_id': opId,
    };
    final op = PendingSyncOp(
      id: opId,
      clientOpId: opId,
      opType: opType,
      method: method,
      path: path,
      payload: enrichedPayload,
      label: label,
      createdAt: DateTime.now().toIso8601String(),
    );
    pendingQueue = [...pendingQueue, op];
    _persistQueue();
  }

  Future<void> fetchAvailableUsers({String? customServerUrl}) async {
    final targetUrl = (customServerUrl != null && customServerUrl.trim().isNotEmpty)
        ? customServerUrl.trim().replaceAll(RegExp(r'/$'), '')
        : serverUrl;
    try {
      final res = await http
          .get(Uri.parse('$targetUrl/api/auth/users'))
          .timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (body['users'] as List? ?? const []).cast<Map<String, dynamic>>();
        if (list.isNotEmpty) {
          availableUsers = list.map(KpgUserAccount.fromJson).toList();
          notifyListeners();
        }
      }
    } catch (_) {
      // Keep defaultKpgUsers for offline Nabire mode
    }
  }

  Future<String?> login({
    required String username,
    required String pin,
    String? customServerUrl,
  }) async {
    final cleanUser = username.trim().toLowerCase();
    final cleanPin = pin.trim();
    if (cleanUser.isEmpty) return 'Pilih akun pengguna terlebih dahulu.';
    if (cleanPin.isEmpty) return 'PIN akun wajib diisi.';

    if (customServerUrl != null && customServerUrl.trim().isNotEmpty) {
      serverUrl = customServerUrl.trim().replaceAll(RegExp(r'/$'), '');
    }

    SharedPreferences? prefs;
    try {
      prefs = await SharedPreferences.getInstance();
      await prefs.setString('marten_server_url', serverUrl);
    } catch (_) {}

    // 1. Attempt online authentication against MARTEN server
    try {
      final res = await http
          .post(
            Uri.parse('$serverUrl/api/auth/login'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'username': cleanUser, 'pin': cleanPin}),
          )
          .timeout(const Duration(seconds: 6));

      Map<String, dynamic> body = const {};
      try {
        body = (jsonDecode(res.body) as Map).cast<String, dynamic>();
      } catch (_) {}

      if (res.statusCode == 200) {
        final userMap = (body['user'] as Map?)?.cast<String, dynamic>() ?? const {};
        authToken = body['token']?.toString();
        authUsername = (userMap['username'] ?? cleanUser).toString();
        activeOperator = (userMap['full_name'] ?? authUsername).toString();
        activeRole = (userMap['role'] ?? '').toString();
        activeTitle = (userMap['title'] ?? '').toString();
        activeAuthority = (userMap['authority_level'] ?? '').toString();
        activeCertified = userMap['certified_operator'] == true || userMap['certified_operator'] == 1;
        authPin = cleanPin;
        isLoggedIn = true;
        prefsLoaded = true;
        isSynced = true;
        syncStatus = 'Tersinkron sebagai $activeOperator ($serverUrl)';

        await _persistSession(prefs);
        try {
          await prefs?.setString('marten_offline_pin_$authUsername', cleanPin);
        } catch (_) {}

        notifyListeners();
        // Refresh operational data in background for the logged-in user
        syncWithServer();
        return null;
      }

      // Explicit server rejection (wrong PIN / inactive account) with real API JSON error — NEVER fall back to Dion!
      final serverErr = body['error']?.toString();
      if (serverErr != null && serverErr.isNotEmpty) {
        return serverErr;
      }
      // Non-JSON / empty / 5xx / captive-portal response -> treat as server unreachable and fall back to verified offline login
      throw Exception('Non-API HTTP ${res.statusCode}');
    } catch (_) {
      // 2. Network unreachable — allow verified offline login ONLY for the selected user
      KpgUserAccount? matched;
      for (final u in availableUsers) {
        if (u.username.toLowerCase() == cleanUser) {
          matched = u;
          break;
        }
      }
      if (matched == null) {
        return 'Server tidak terjangkau ($serverUrl) dan akun "$cleanUser" tidak ditemukan di daftar offline.';
      }
      final expectedOfflinePin = prefs?.getString('marten_offline_pin_${matched.username}') ?? '1234';
      if (cleanPin != expectedOfflinePin) {
        return 'Mode offline aktif: PIN untuk ${matched.fullName} tidak cocok (atau sambungkan ke server untuk verifikasi PIN baru).';
      }

      authToken = null;
      authUsername = matched.username;
      activeOperator = matched.fullName;
      activeRole = matched.role;
      activeTitle = matched.title;
      activeAuthority = matched.authorityLevel;
      activeCertified = matched.certifiedOperator;
      authPin = cleanPin;
      isLoggedIn = true;
      prefsLoaded = true;
      isSynced = false;
      syncStatus = 'Mode Offline (${matched.fullName} · Menunggu koneksi server)';

      await _persistSession(prefs);
      notifyListeners();
      return null;
    }
  }

  Future<void> _persistSession(SharedPreferences? prefs) async {
    try {
      final p = prefs ?? await SharedPreferences.getInstance();
      await p.setBool('marten_explicit_login_v18', true);
      await p.setString('marten_server_url', serverUrl);
      await p.setString('marten_username', authUsername);
      await p.setString('marten_operator', activeOperator);
      await p.setString('marten_user_role', activeRole);
      await p.setString('marten_user_title', activeTitle);
      await p.setString('marten_user_authority', activeAuthority);
      await p.setBool('marten_user_certified', activeCertified);
      if (authToken != null && authToken!.isNotEmpty) {
        await p.setString('marten_auth_token', authToken!);
      } else {
        await p.remove('marten_auth_token');
      }
    } catch (_) {}
  }

  Future<void> logout() async {
    if (authToken != null && authToken!.isNotEmpty) {
      try {
        await http
            .post(
              Uri.parse('$serverUrl/api/auth/logout'),
              headers: _authHeaders(),
            )
            .timeout(const Duration(seconds: 3));
      } catch (_) {}
    }

    authToken = null;
    authPin = '';
    authUsername = '';
    activeOperator = '';
    activeRole = '';
    activeTitle = '';
    activeAuthority = '';
    activeCertified = false;
    isLoggedIn = false;
    isSynced = false;
    syncStatus = 'Belum login — pilih akun KPG Anda';

    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('marten_explicit_login_v18');
      await prefs.remove('marten_auth_token');
      await prefs.remove('marten_username');
      await prefs.remove('marten_operator');
      await prefs.remove('marten_user_role');
      await prefs.remove('marten_user_title');
      await prefs.remove('marten_user_authority');
      await prefs.remove('marten_user_certified');
    } catch (_) {}

    notifyListeners();
  }

  Future<String?> changePin({
    required String currentPin,
    required String newPin,
  }) async {
    final cleanCurr = currentPin.trim();
    final cleanNew = newPin.trim();
    if (cleanCurr.isEmpty || cleanNew.isEmpty) {
      return 'PIN lama dan PIN baru wajib diisi.';
    }
    if (!RegExp(r'^\d{4,8}$').hasMatch(cleanNew)) {
      return 'PIN baru harus terdiri dari 4 hingga 8 digit angka.';
    }

    final okAuth = await _ensureAuthenticated();
    if (!okAuth && (authToken == null || authToken!.isEmpty)) {
      return 'Tidak dapat terhubung ke server untuk mengganti PIN. Pastikan internet aktif.';
    }

    try {
      final res = await http
          .post(
            Uri.parse('$serverUrl/api/auth/change-pin'),
            headers: _authHeaders(),
            body: jsonEncode({'current_pin': cleanCurr, 'new_pin': cleanNew}),
          )
          .timeout(const Duration(seconds: 6));

      Map<String, dynamic> body = const {};
      try {
        body = (jsonDecode(res.body) as Map).cast<String, dynamic>();
      } catch (_) {}

      if (res.statusCode == 200) {
        authPin = cleanNew;
        try {
          final prefs = await SharedPreferences.getInstance();
          await prefs.setString('marten_offline_pin_$authUsername', cleanNew);
        } catch (_) {}
        return null;
      }
      return body['error']?.toString() ?? 'Gagal mengganti PIN (HTTP ${res.statusCode}).';
    } catch (_) {
      return 'Server tidak terjangkau ($serverUrl). Ganti PIN membutuhkan koneksi ke server.';
    }
  }

  Future<bool> _ensureAuthenticated() async {
    if (!isLoggedIn || authUsername.isEmpty) return false;
    if (authToken != null && authToken!.isNotEmpty) return true;
    if (authPin.isEmpty) return false;

    // Strictly authenticate ONLY as the currently logged-in user (never fall back to Dion)
    try {
      final res = await http
          .post(
            Uri.parse('$serverUrl/api/auth/login'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'username': authUsername, 'pin': authPin}),
          )
          .timeout(const Duration(seconds: 4));
      if (res.statusCode == 200) {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        final userMap = (body['user'] as Map?)?.cast<String, dynamic>();
        authToken = body['token']?.toString();
        if (userMap != null) {
          activeOperator = (userMap['full_name'] ?? activeOperator).toString();
          activeRole = (userMap['role'] ?? activeRole).toString();
          activeTitle = (userMap['title'] ?? activeTitle).toString();
          activeAuthority = (userMap['authority_level'] ?? activeAuthority).toString();
          activeCertified = userMap['certified_operator'] == true || userMap['certified_operator'] == 1;
        }
        await _persistSession(null);
        return true;
      }
    } catch (_) {}
    return false;
  }

  Future<bool> _sendOpNow(PendingSyncOp op) async {
    final uri = Uri.parse('$serverUrl${op.path}');
    final headers = _authHeaders();
    final encoded = jsonEncode(op.payload);
    final http.Response res;
    if (op.method == 'PATCH') {
      res = await http.patch(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 6));
    } else if (op.method == 'DELETE') {
      res = await http.delete(uri, headers: headers).timeout(const Duration(seconds: 6));
    } else {
      res = await http.post(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 6));
    }
    return res.statusCode >= 200 && res.statusCode < 300;
  }

  Future<int> flushPendingQueue() async {
    if (pendingQueue.isEmpty) return 0;
    await _ensureAuthenticated();
    final remaining = <PendingSyncOp>[];
    int sent = 0;

    // 1. Batch-flush supported idempotent ops via POST /api/sync/offline-batch
    final batchable = pendingQueue.where((op) => op.opType != null).toList();
    final standalone = pendingQueue.where((op) => op.opType == null).toList();

    if (batchable.isNotEmpty) {
      bool batchHandled = false;
      try {
        final res = await http
            .post(
              Uri.parse('$serverUrl/api/sync/offline-batch'),
              headers: _authHeaders(),
              body: jsonEncode({
                'operations': batchable
                    .map((op) => {
                          'client_op_id': op.clientOpId,
                          'type': op.opType,
                          'payload': op.payload,
                        })
                    .toList(),
              }),
            )
            .timeout(const Duration(seconds: 10));

        if (res.statusCode >= 200 && res.statusCode < 300) {
          batchHandled = true;
          final body = jsonDecode(res.body) as Map<String, dynamic>;
          final results = (body['results'] as List? ?? const []).cast<Map<String, dynamic>>();
          final resultByOpId = <String, Map<String, dynamic>>{
            for (final r in results) (r['client_op_id'] ?? '').toString(): r,
          };
          for (final op in batchable) {
            final r = resultByOpId[op.clientOpId];
            final st = r?['status']?.toString() ?? '';
            if (st == 'applied' || st == 'duplicate_skipped') {
              sent++;
            } else {
              remaining.add(op.copyWith(
                retryCount: op.retryCount + 1,
                lastError: r?['error']?.toString() ?? 'Gagal sinkronisasi batch',
              ));
            }
          }
        }
      } catch (_) {
        batchHandled = false;
      }

      if (!batchHandled) {
        // Fallback to single-op replay if batch endpoint unreachable
        for (final op in batchable) {
          try {
            final ok = await _sendOpNow(op);
            if (ok) {
              sent++;
            } else {
              remaining.add(op.copyWith(retryCount: op.retryCount + 1, lastError: 'HTTP error'));
            }
          } catch (e) {
            remaining.add(op.copyWith(retryCount: op.retryCount + 1, lastError: e.toString()));
          }
        }
      }
    }

    // 2. Replay remaining single-op mutations
    for (final op in standalone) {
      try {
        final ok = await _sendOpNow(op);
        if (ok) {
          sent++;
        } else {
          remaining.add(op.copyWith(retryCount: op.retryCount + 1, lastError: 'HTTP error'));
        }
      } catch (e) {
        remaining.add(op.copyWith(retryCount: op.retryCount + 1, lastError: e.toString()));
      }
    }

    pendingQueue = remaining;
    await _persistQueue();
    notifyListeners();
    return sent;
  }

  Future<void> _sendOrQueue({
    required String method,
    required String path,
    required Map<String, dynamic> payload,
    required String label,
    String? opType,
  }) async {
    final opId = 'mob-${DateTime.now().microsecondsSinceEpoch}-${pendingQueue.length}';
    final enrichedPayload = <String, dynamic>{
      ...payload,
      if (opType != null) 'client_op_id': opId,
    };
    if (isSynced) {
      try {
        await _ensureAuthenticated();
        final op = PendingSyncOp(
          id: opId,
          clientOpId: opId,
          opType: opType,
          method: method,
          path: path,
          payload: enrichedPayload,
          label: label,
          createdAt: DateTime.now().toIso8601String(),
        );
        final ok = await _sendOpNow(op);
        if (ok) return;
      } catch (_) {}
    }
    _enqueueOp(
      method: method,
      path: path,
      payload: enrichedPayload,
      label: label,
      opType: opType,
      clientOpId: opId,
    );
  }

  Future<String> triggerGoogleSheetsSyncViaServer() async {
    try {
      await _ensureAuthenticated();
      final res = await http
          .post(
            Uri.parse('$serverUrl/api/integrations/gsheets/sync-all'),
            headers: _authHeaders(),
          )
          .timeout(const Duration(seconds: 20));
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      if (res.statusCode != 200) {
        return body['error']?.toString() ?? 'Gagal sinkron Google Sheets';
      }
      await syncWithServer();
      return body['summary']?.toString() ?? 'Sinkron 3 Google Sheets berhasil!';
    } catch (e) {
      return 'Server tidak terjangkau ($serverUrl). Pastikan terhubung ke Wi-Fi server pabrik.';
    }
  }

  Future<void> initPreferences() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedUrl = prefs.getString('marten_server_url');
      if (savedUrl != null && savedUrl.isNotEmpty) serverUrl = savedUrl;

      // Only restore session if the user explicitly logged in (v1.8+).
      // Legacy v1.7.1 auto-login tokens (which defaulted to Dion) are intentionally cleared
      // so every user on their own phone signs in with their real account (e.g. Theo).
      if (!isLoggedIn) {
        final explicitLogin = prefs.getBool('marten_explicit_login_v18') ?? false;
        final savedUsername = (prefs.getString('marten_username') ?? '').trim();
        final savedOp = (prefs.getString('marten_operator') ?? '').trim();
        if (explicitLogin && savedUsername.isNotEmpty && savedOp.isNotEmpty) {
          authUsername = savedUsername;
          activeOperator = savedOp;
          activeRole = prefs.getString('marten_user_role') ?? '';
          activeTitle = prefs.getString('marten_user_title') ?? '';
          activeAuthority = prefs.getString('marten_user_authority') ?? '';
          activeCertified = prefs.getBool('marten_user_certified') ?? false;
          authToken = prefs.getString('marten_auth_token');
          authPin = prefs.getString('marten_offline_pin_$savedUsername') ?? '';
          isLoggedIn = true;
          syncStatus = 'Siap sinkron sebagai $activeOperator ($serverUrl)';
        } else {
          // Discard any stale v1.7.1 auto-logged-in Dion session
          authToken = null;
          await prefs.remove('marten_auth_token');
          await prefs.remove('marten_operator');
        }
      }

      emergencyStop = prefs.getBool('marten_emergency_stop') ?? false;
      final rawQueue = prefs.getString('marten_pending_ops_v1');
      if (rawQueue != null && rawQueue.isNotEmpty) {
        final decoded = (jsonDecode(rawQueue) as List).cast<Map<String, dynamic>>();
        pendingQueue = decoded.map(PendingSyncOp.fromJson).toList();
      }
    } catch (_) {
      // Ignore SharedPreferences errors in pure unit tests
    } finally {
      prefsLoaded = true;
      notifyListeners();
    }
  }

  Future<void> updateSettings({String? newUrl}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (newUrl != null && newUrl.trim().isNotEmpty) {
        serverUrl = newUrl.trim().replaceAll(RegExp(r'/$'), '');
        await prefs.setString('marten_server_url', serverUrl);
      }
    } catch (_) {
      if (newUrl != null && newUrl.trim().isNotEmpty) {
        serverUrl = newUrl.trim().replaceAll(RegExp(r'/$'), '');
      }
    }
    notifyListeners();
  }

  Future<bool> syncWithServer() async {
    syncStatus = 'Menghubungkan ke $serverUrl ...';
    notifyListeners();
    try {
      await _ensureAuthenticated();

      // Verify token identity matches logged-in user and refresh profile metadata
      if (authToken != null && authToken!.isNotEmpty) {
        try {
          final meRes = await http
              .get(Uri.parse('$serverUrl/api/auth/me'), headers: _authHeaders())
              .timeout(const Duration(seconds: 4));
          if (meRes.statusCode == 200) {
            final meJson = jsonDecode(meRes.body) as Map<String, dynamic>;
            final meUser = (meJson['user'] as Map?)?.cast<String, dynamic>();
            if (meUser == null) {
              authToken = null;
            } else {
              final serverUname = (meUser['username'] ?? '').toString().toLowerCase();
              if (authUsername.isNotEmpty && serverUname != authUsername.toLowerCase()) {
                // Prevent cross-user token mismatch
                authToken = null;
              } else {
                activeOperator = (meUser['full_name'] ?? activeOperator).toString();
                activeRole = (meUser['role'] ?? activeRole).toString();
                activeTitle = (meUser['title'] ?? activeTitle).toString();
                activeAuthority = (meUser['authority_level'] ?? activeAuthority).toString();
                activeCertified = meUser['certified_operator'] == true || meUser['certified_operator'] == 1;
                await _persistSession(null);
              }
            }
          }
        } catch (_) {}
      }

      final flushed = await flushPendingQueue();

      final hdrs = _authHeaders();
      final dashRes = await http
          .get(Uri.parse('$serverUrl/api/dashboard'), headers: hdrs)
          .timeout(const Duration(seconds: 5));
      if (dashRes.statusCode != 200) {
        throw Exception('HTTP ${dashRes.statusCode}');
      }
      final dash = jsonDecode(dashRes.body) as Map<String, dynamic>;
      final kpi = dash['kpi'] as Map<String, dynamic>;
      baseOutputSak50 = (kpi['total_output_sak50'] as num).toDouble();
      baseFinishedSak25 = (kpi['finished_stock_sak25'] as num).toDouble();
      validYieldPct = (kpi['valid_yield_pct'] as num).toDouble();
      emergencyStop = (dash['company']?['emergency_stop'] == true);

      if (canAccessProduction) {
        final prodRes = await http
            .get(Uri.parse('$serverUrl/api/production?limit=25'), headers: hdrs)
            .timeout(const Duration(seconds: 5));
        if (prodRes.statusCode == 200) {
          final pJson = jsonDecode(prodRes.body) as Map<String, dynamic>;
          final list = (pJson['logs'] as List).cast<Map<String, dynamic>>();
          batches = list.map(ProductionBatch.fromJson).toList();
        }
      }

      final invRes = await http
          .get(Uri.parse('$serverUrl/api/inventory'), headers: hdrs)
          .timeout(const Duration(seconds: 5));
      if (invRes.statusCode == 200) {
        final iJson = jsonDecode(invRes.body) as Map<String, dynamic>;
        final list = (iJson['items'] as List).cast<Map<String, dynamic>>();
        stocks = list
            .map((e) => StockItem(
                  code: e['code'].toString(),
                  name: e['name'].toString(),
                  currentKg: (e['current_kg'] as num).toDouble(),
                  avgDailyUseKg: (e['avg_daily_use_kg'] as num).toDouble(),
                  coverageDays: (e['coverage_days'] as num).toDouble(),
                  reorderPointKg: (e['reorder_point_kg'] as num).round(),
                  status: e['status'].toString(),
                  maxFeedSak50: (e['max_feed_sak50'] as num).round(),
                  pricePerKg: (e['price_per_kg'] as num?)?.round() ?? 0,
                ))
            .toList();
      }

      final taskRes = await http
          .get(Uri.parse('$serverUrl/api/tasks'), headers: hdrs)
          .timeout(const Duration(seconds: 5));
      if (taskRes.statusCode == 200) {
        final tJson = jsonDecode(taskRes.body) as Map<String, dynamic>;
        final list = (tJson['tasks'] as List).cast<Map<String, dynamic>>();
        tasks = list
            .map((t) => Task4W1H(
                  id: (t['id'] as num).toInt(),
                  taskNo: (t['task_no'] as num).toInt(),
                  phase: t['phase'].toString(),
                  whatTask: t['what_task'].toString(),
                  whoPj: t['who_pj'].toString(),
                  whoExecutor: t['who_executor'].toString(),
                  whenEnd: t['when_end'].toString(),
                  status: t['status'].toString(),
                ))
            .toList();
      }

      if (canAccessSales) {
        final salesRes = await http
            .get(Uri.parse('$serverUrl/api/sales'), headers: hdrs)
            .timeout(const Duration(seconds: 5));
        if (salesRes.statusCode == 200) {
          final sJson = jsonDecode(salesRes.body) as Map<String, dynamic>;
          final list = ((sJson['ledger'] ?? sJson['sales']) as List? ?? const []).cast<Map<String, dynamic>>();
          if (list.isNotEmpty) {
            sales = list
                .map((s) => SalesEntry(
                      id: (s['id'] as num?)?.toInt(),
                      date: (s['tx_date'] ?? '').toString(),
                      customerName: (s['customer_name'] ?? '').toString(),
                      type: (s['tx_type'] ?? 'Order').toString(),
                      sak25: (s['sak_25kg'] as num?)?.toDouble() ?? 0,
                      sak50: (s['sak_50kg'] as num?)?.toDouble() ?? 0,
                      debit: (s['debit'] as num?)?.round() ?? 0,
                      credit: (s['credit'] as num?)?.round() ?? 0,
                      status: (s['status'] ?? 'Lunas').toString(),
                      notes: (s['notes'] ?? '').toString(),
                    ))
                .toList();
          }
        }
      }

      if (canAccessPlnLoto) {
        final machRes = await http
            .get(Uri.parse('$serverUrl/api/machines'), headers: hdrs)
            .timeout(const Duration(seconds: 5));
        if (machRes.statusCode == 200) {
          final mJson = jsonDecode(machRes.body) as Map<String, dynamic>;
          final list = (mJson['outages'] as List? ?? const []).cast<Map<String, dynamic>>();
          if (list.isNotEmpty) {
            outages = list
                .map((o) => PlnOutage(
                      id: (o['id'] as num?)?.toInt(),
                      date: (o['outage_date'] ?? '').toString(),
                      startTime: (o['start_time'] ?? '').toString(),
                      endTime: (o['end_time'] ?? '').toString(),
                      durationMinutes: (o['duration_minutes'] as num?)?.round() ?? 0,
                      machines: (o['affected_machines'] ?? '').toString(),
                      notes: (o['notes'] ?? '').toString(),
                    ))
                .toList();
          }
        }
      }

      isSynced = true;
      syncStatus = flushed > 0
          ? 'Tersinkron ($flushed antrean offline terkirim ke server)'
          : 'Tersinkron dengan Server ($serverUrl)';
      notifyListeners();
      return true;
    } catch (e) {
      isSynced = false;
      syncStatus = 'Mode Offline (${pendingQueue.length} antrean lokal tersimpan aman)';
      notifyListeners();
      return false;
    }
  }

  Future<void> toggleEmergencyStop() async {
    emergencyStop = !emergencyStop;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('marten_emergency_stop', emergencyStop);
    } catch (_) {}
    await _sendOrQueue(
      method: 'POST',
      path: '/api/emergency-stop',
      payload: {'active': emergencyStop},
      label: emergencyStop ? 'Aktifkan STOP PRODUKSI K3' : 'Cabut STOP PRODUKSI K3',
    );
    notifyListeners();
  }

  Future<String?> addProductionBatch({
    required String variant,
    required String session,
    required double jagungKg,
    required double dedakKg,
    required double ikanKg,
    required double min10Kg,
    required double pigmixKg,
    required double lignoKg,
    required double outputSak25,
    required double weighedKg,
    required double moistureDough,
    required double moistureDry,
    required String notes,
    double? finesPct,
    String qcReleaseStatus = 'RELEASED',
  }) async {
    if (emergencyStop) {
      return 'STOP PRODUKSI K3 sedang aktif! Cabut status darurat terlebih dahulu.';
    }
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final exp = now.add(const Duration(days: 90));
    final expStr = '${exp.year}-${exp.month.toString().padLeft(2, '0')}-${exp.day.toString().padLeft(2, '0')}';

    final totalIn = jagungKg + dedakKg + ikanKg + min10Kg + pigmixKg + lignoKg;
    final effKg = weighedKg > 0 ? weighedKg : outputSak25 * 25.0;
    final yPct = totalIn > 0 ? double.parse(((effKg / totalIn) * 100).toStringAsFixed(1)) : 0.0;
    final qc = moistureDry > 14.0
        ? 'DITOLAK (>14%)'
        : (moistureDry > 12.0 ? 'JEMUR ULANG (12-14%)' : 'LOLOS (≤12%)');

    final code = 'MRT-${dateStr.replaceAll('-', '')}-${(batches.length + 1).toString().padLeft(2, '0')}';
    final newBatch = ProductionBatch(
      batchCode: code,
      prodDate: dateStr,
      expiryDate: expStr,
      session: session,
      variant: variant,
      jagungKg: jagungKg,
      dedakKg: dedakKg,
      tepungIkanKg: ikanKg,
      mineral10Kg: min10Kg,
      pigmixKg: pigmixKg,
      lignobondKg: lignoKg,
      totalInputKg: double.parse(totalIn.toStringAsFixed(2)),
      outputSak25: outputSak25,
      effectiveKg: effKg,
      yieldPct: yPct,
      moistureDoughPct: moistureDough,
      moistureDryPct: moistureDry,
      qcStatus: qc,
      formulaCompliant: true,
      operatorName: activeOperator,
      notes: notes,
    );

    batches = [newBatch, ...batches];
    baseOutputSak50 += outputSak25 / 2.0;
    baseFinishedSak25 += outputSak25;

    // Deduct local stock immediately
    stocks = stocks.map((s) {
      if (s.code == 'JAGUNG') return s.copyWith(currentKg: s.currentKg - jagungKg);
      if (s.code == 'BEKATUL') return s.copyWith(currentKg: s.currentKg - dedakKg * 0.92);
      if (s.code == 'TEPUNG_IKAN') return s.copyWith(currentKg: s.currentKg - ikanKg);
      if (s.code == 'MINERAL10') return s.copyWith(currentKg: s.currentKg - min10Kg);
      if (s.code == 'PIGMIX') return s.copyWith(currentKg: s.currentKg - pigmixKg);
      if (s.code == 'LIGNOBOND') return s.copyWith(currentKg: s.currentKg - lignoKg);
      return s;
    }).toList();

    final payload = <String, dynamic>{
      ...newBatch.toJson(),
      'weighed_kg': weighedKg,
      if (finesPct != null) 'fines_pct': finesPct,
      'qc_release_status': qcReleaseStatus,
    };

    await _sendOrQueue(
      method: 'POST',
      path: '/api/production',
      opType: 'production',
      payload: payload,
      label: 'Batch $code ($variant · ${effKg.toStringAsFixed(1)} kg)',
    );

    notifyListeners();
    return null;
  }

  Future<void> addStockReceipt({
    required String materialCode,
    required double weightKg,
    required String supplier,
    String qcGateStatus = 'LULUS',
    double? moisturePct,
    String lotCode = '',
    String notes = '',
  }) async {
    final normalizedGate = qcGateStatus.toUpperCase();
    // WO-06 Invariant: only LULUS increments active raw material stock
    if (normalizedGate == 'LULUS') {
      stocks = stocks.map((s) {
        if (s.code == materialCode) {
          return s.copyWith(currentKg: s.currentKg + weightKg);
        }
        return s;
      }).toList();
    }

    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

    await _sendOrQueue(
      method: 'POST',
      path: '/api/inventory/receipts',
      opType: 'receipt',
      payload: {
        'receipt_date': dateStr,
        'material_code': materialCode,
        'weight_kg': weightKg,
        'supplier': supplier,
        'qc_gate_status': normalizedGate,
        if (moisturePct != null) 'moisture_pct': moisturePct,
        if (lotCode.trim().isNotEmpty) 'lot_code': lotCode.trim(),
        'notes': notes,
        'created_by': activeOperator,
      },
      label: 'Gate D1 ($normalizedGate) $materialCode ${weightKg.toStringAsFixed(0)} kg',
    );
    notifyListeners();
  }

  Future<void> addPreprocessLog({
    required String processType,
    required String materialCode,
    required double wetWeightKg,
    required double dryWeightKg,
    double? moistureStartPct,
    double? moistureEndPct,
    String notes = '',
  }) async {
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final alarm = moistureEndPct != null && moistureEndPct > 14.0;
    final entry = <String, dynamic>{
      'log_date': dateStr,
      'process_type': processType,
      'material_code': materialCode,
      'wet_weight_kg': wetWeightKg,
      'dry_weight_kg': dryWeightKg,
      if (moistureStartPct != null) 'moisture_start_pct': moistureStartPct,
      if (moistureEndPct != null) 'moisture_end_pct': moistureEndPct,
      'alarm_flag': alarm ? 1 : 0,
      'operator_name': activeOperator,
      'notes': notes,
    };
    preprocessLogs = [entry, ...preprocessLogs];
    await _sendOrQueue(
      method: 'POST',
      path: '/api/preprocess',
      opType: 'preprocess',
      payload: entry,
      label: 'Pra-Olah $processType (${dryWeightKg.toStringAsFixed(0)} kg)',
    );
    notifyListeners();
  }

  Future<void> addLotoChecklist({
    required String shift,
    required String machineCode,
    required bool lotoVerified,
    required bool magnetCleaned,
    required bool screenIntact,
    required bool apdComplete,
    required bool singlePelletRuleOk,
    required bool emergencyStopTested,
    String notes = '',
  }) async {
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final allSafe = lotoVerified &&
        magnetCleaned &&
        screenIntact &&
        apdComplete &&
        singlePelletRuleOk &&
        emergencyStopTested;
    final entry = <String, dynamic>{
      'check_date': dateStr,
      'shift': shift,
      'machine_code': machineCode,
      'loto_verified': lotoVerified,
      'magnet_cleaned': magnetCleaned,
      'screen_intact': screenIntact,
      'apd_complete': apdComplete,
      'single_pellet_rule_ok': singlePelletRuleOk,
      'emergency_stop_tested': emergencyStopTested,
      'overall_status': allSafe ? 'AMAN' : 'PERLU_TINDAKAN',
      'checked_by': activeOperator,
      'notes': notes,
    };
    lotoChecklists = [entry, ...lotoChecklists];
    await _sendOrQueue(
      method: 'POST',
      path: '/api/safety-checklists',
      opType: 'loto',
      payload: entry,
      label: 'Checklist LOTO $shift ($machineCode · ${entry['overall_status']})',
    );
    notifyListeners();
  }

  Future<void> addTduSoakTest({
    required String pelletType,
    required double soakMinutes,
    String notes = '',
  }) async {
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final entry = <String, dynamic>{
      'test_date': dateStr,
      'pellet_type': pelletType,
      'soak_minutes': soakMinutes,
      'evaluator': activeOperator,
      'notes': notes,
    };
    tduSoakLogs = [entry, ...tduSoakLogs];
    await _sendOrQueue(
      method: 'POST',
      path: '/api/tdu-pellet/soak',
      payload: entry,
      label: 'TDU Rendam $pelletType (${soakMinutes.toStringAsFixed(1)} mnt)',
    );
    notifyListeners();
  }

  void addSale({
    required String customerName,
    required String type,
    required double sak25,
    required double sak50,
    required int amountRp,
    required String notes,
  }) {
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final isExpense = type == 'Ongkir' || type == 'Operasional';
    final isSample = type == 'Marketing';

    sales = [
      SalesEntry(
        date: dateStr,
        customerName: customerName,
        type: type,
        sak25: sak25,
        sak50: sak50,
        debit: (isExpense || isSample) ? 0 : amountRp,
        credit: isExpense ? amountRp : 0,
        status: isSample ? 'Sampel' : 'Lunas',
        notes: notes,
      ),
      ...sales,
    ];
    if (!isExpense) {
      baseFinishedSak25 = (baseFinishedSak25 - sak25 - sak50 * 2).clamp(0, 99999);
    }
    _sendOrQueue(
      method: 'POST',
      path: '/api/sales',
      payload: {
        'tx_date': dateStr,
        'customer_name': customerName,
        'tx_type': type,
        'sak_25kg': sak25,
        'sak_50kg': sak50,
        'total_amount': amountRp,
        'pic_name': activeOperator,
        'notes': notes,
      },
      label: 'Kas $type — $customerName',
    );
    notifyListeners();
  }

  void addOutage({
    required int minutes,
    required String startTime,
    required String endTime,
    required String machines,
    required String notes,
  }) {
    final now = DateTime.now();
    final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    outages = [
      PlnOutage(
        date: dateStr,
        startTime: startTime,
        endTime: endTime,
        durationMinutes: minutes,
        machines: machines,
        notes: notes,
      ),
      ...outages,
    ];
    _sendOrQueue(
      method: 'POST',
      path: '/api/pln-outages',
      payload: {
        'outage_date': dateStr,
        'start_time': startTime,
        'end_time': endTime,
        'duration_minutes': minutes,
        'affected_machines': machines,
        'reported_by': activeOperator,
        'notes': notes,
      },
      label: 'PLN Padam $minutes mnt ($machines)',
    );
    notifyListeners();
  }

  void cycleTaskStatus(int id) {
    const order = ['Belum', 'Proses', 'Selesai'];
    String nextStatus = 'Proses';
    tasks = tasks.map((t) {
      if (t.id == id) {
        nextStatus = order[(order.indexOf(t.status) + 1) % order.length];
        return t.copyWith(status: nextStatus);
      }
      return t;
    }).toList();
    _sendOrQueue(
      method: 'PATCH',
      path: '/api/tasks/$id',
      payload: {'status': nextStatus},
      label: 'Tugas 4W1H #$id → $nextStatus',
    );
    notifyListeners();
  }

  Future<void> updateProductionBatch(
    int index, {
    required String variant,
    required String session,
    required double jagungKg,
    required double dedakKg,
    required double ikanKg,
    required double min10Kg,
    required double pigmixKg,
    required double lignoKg,
    required double outputSak25,
    required double weighedKg,
    required double moistureDough,
    required double moistureDry,
    required String notes,
  }) async {
    if (index < 0 || index >= batches.length) return;
    final prev = batches[index];
    final totalIn = jagungKg + dedakKg + ikanKg + min10Kg + pigmixKg + lignoKg;
    final effKg = weighedKg > 0 ? weighedKg : outputSak25 * 25.0;
    final yPct = totalIn > 0 ? double.parse(((effKg / totalIn) * 100).toStringAsFixed(1)) : 0.0;
    final qc = moistureDry > 14.0
        ? 'DITOLAK (>14%)'
        : (moistureDry > 12.0 ? 'JEMUR ULANG (12-14%)' : 'LOLOS (≤12%)');

    final updated = ProductionBatch(
      id: prev.id,
      batchCode: prev.batchCode,
      prodDate: prev.prodDate,
      expiryDate: prev.expiryDate,
      session: session,
      variant: variant,
      jagungKg: jagungKg,
      dedakKg: dedakKg,
      tepungIkanKg: ikanKg,
      mineral10Kg: min10Kg,
      pigmixKg: pigmixKg,
      lignobondKg: lignoKg,
      totalInputKg: double.parse(totalIn.toStringAsFixed(2)),
      outputSak25: outputSak25,
      effectiveKg: effKg,
      yieldPct: yPct,
      moistureDoughPct: moistureDough,
      moistureDryPct: moistureDry,
      qcStatus: qc,
      formulaCompliant: true,
      operatorName: prev.operatorName,
      notes: notes,
    );

    final nextList = [...batches];
    nextList[index] = updated;
    batches = nextList;

    if (prev.id != null) {
      await _sendOrQueue(
        method: 'PATCH',
        path: '/api/production/${prev.id}',
        payload: {
          'prod_date': updated.prodDate,
          'session': session,
          'variant': variant,
          'jagung_kg': jagungKg,
          'dedak_kg': dedakKg,
          'tepung_ikan_kg': ikanKg,
          'mineral10_kg': min10Kg,
          'pigmix_kg': pigmixKg,
          'lignobond_kg': lignoKg,
          'output_sak25': outputSak25,
          'weighed_kg': weighedKg,
          'moisture_dough_pct': moistureDough,
          'moisture_dry_pct': moistureDry,
          'operator_name': updated.operatorName,
          'notes': notes,
        },
        label: 'Verifikasi & Edit Batch ${updated.batchCode}',
      );
    }
    notifyListeners();
  }

  Future<void> deleteProductionBatch(int index) async {
    if (index < 0 || index >= batches.length) return;
    final target = batches[index];
    final nextList = [...batches]..removeAt(index);
    batches = nextList;
    if (target.id != null) {
      await _sendOrQueue(
        method: 'DELETE',
        path: '/api/production/${target.id}',
        payload: const {},
        label: 'Hapus Batch ${target.batchCode}',
      );
    }
    notifyListeners();
  }

  void updateSale(
    int index, {
    required String customerName,
    required String type,
    required double sak25,
    required double sak50,
    required int amountRp,
    required String notes,
  }) {
    if (index < 0 || index >= sales.length) return;
    final prev = sales[index];
    final isExpense = type == 'Ongkir' || type == 'Operasional';
    final isSample = type == 'Marketing';
    final updated = SalesEntry(
      id: prev.id,
      date: prev.date,
      customerName: customerName,
      type: type,
      sak25: sak25,
      sak50: sak50,
      debit: (isExpense || isSample) ? 0 : amountRp,
      credit: isExpense ? amountRp : 0,
      status: isSample ? 'Sampel' : 'Lunas',
      notes: notes,
    );
    final nextList = [...sales];
    nextList[index] = updated;
    sales = nextList;
    if (prev.id != null) {
      _sendOrQueue(
        method: 'PATCH',
        path: '/api/sales/${prev.id}',
        payload: {
          'tx_date': updated.date,
          'customer_name': customerName,
          'tx_type': type,
          'sak_25kg': sak25,
          'sak_50kg': sak50,
          'total_amount': amountRp,
          'notes': notes,
        },
        label: 'Edit Kas — $customerName',
      );
    }
    notifyListeners();
  }

  void deleteSale(int index) {
    if (index < 0 || index >= sales.length) return;
    final target = sales[index];
    sales = [...sales]..removeAt(index);
    if (target.id != null) {
      _sendOrQueue(
        method: 'DELETE',
        path: '/api/sales/${target.id}',
        payload: const {},
        label: 'Hapus Kas — ${target.customerName}',
      );
    }
    notifyListeners();
  }

  void deleteOutage(int index) {
    if (index < 0 || index >= outages.length) return;
    final target = outages[index];
    outages = [...outages]..removeAt(index);
    if (target.id != null) {
      _sendOrQueue(
        method: 'DELETE',
        path: '/api/pln-outages/${target.id}',
        payload: const {},
        label: 'Hapus Log PLN ${target.date}',
      );
    }
    notifyListeners();
  }

  void deleteTask(int id) {
    tasks = tasks.where((t) => t.id != id).toList();
    _sendOrQueue(
      method: 'DELETE',
      path: '/api/tasks/$id',
      payload: const {},
      label: 'Hapus Tugas 4W1H #$id',
    );
    notifyListeners();
  }

  int get totalCashBalance => sales.fold(0, (sum, s) => sum + s.debit - s.credit);
  int get totalOutageMinutes => outages.fold(0, (sum, o) => sum + o.durationMinutes);
  double get totalOutageHours => double.parse((totalOutageMinutes / 60.0).toStringAsFixed(1));

  StockItem get limitingStock {
    return stocks.reduce((a, b) => a.maxFeedSak50 < b.maxFeedSak50 ? a : b);
  }

  String generateWhatsAppReport() {
    final latest = batches.isNotEmpty ? batches.first : null;
    final dateStr = latest?.prodDate ?? '2026-11-25';
    final jg = stocks.firstWhere((s) => s.code == 'JAGUNG').currentKg.round();
    final bk = stocks.firstWhere((s) => s.code == 'BEKATUL').currentKg.round();
    final ik = stocks.firstWhere((s) => s.code == 'TEPUNG_IKAN').currentKg.round();
    final lg = stocks.firstWhere((s) => s.code == 'LIGNOBOND').currentKg.round();

    return [
      '*LAPORAN SORE PABRIK PAKAN MARTEN — PT KPG (17:00 WIT)*',
      'Tanggal: $dateStr | Operator: $activeOperator',
      'Produksi terakhir: ${latest?.outputSak25 ?? 0} sak 25 kg (${latest?.effectiveKg ?? 0} kg) · Yield ${latest?.yieldPct ?? 98}%',
      'Kumulatif: ${baseOutputSak50.toStringAsFixed(1)} sak 50 kg (Target min 170 sak) | Stok pakan jadi: ${baseFinishedSak25.toStringAsFixed(1)} sak 25 kg',
      'Kadar air produk: ${latest?.moistureDryPct ?? 10.6}% (${latest?.qcStatus ?? "LOLOS"}) · Batch ${latest?.batchCode ?? "-"}',
      'Mesin & PLN: LET180B prioritas · PLN $plnPowerVa VA · Total padam tercatat: $totalOutageHours jam',
      'Stok bahan: Jagung $jg kg · Bekatul $bk kg · Tepung Ikan $ik kg · Lignobond $lg kg',
      'Kapasitas stok tersisa: ${limitingStock.maxFeedSak50} sak 50 kg (Pembatas: ${limitingStock.name})',
      'Saldo kas penjualan: Rp ${totalCashBalance.toString()}',
      'Catatan: ${latest?.notes.isNotEmpty == true ? latest!.notes : "Operasi berjalan aman sesuai SOP Air Panas."}',
      '— Dikirim dari Aplikasi Android MARTEN KPG (Wonorejo, Nabire)',
    ].join('\n');
  }
}
