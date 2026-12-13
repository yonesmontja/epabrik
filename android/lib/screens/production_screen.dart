import 'package:material_ui/material_ui.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class ProductionScreen extends StatefulWidget {
  final MartenStore store;

  const ProductionScreen({super.key, required this.store});

  @override
  State<ProductionScreen> createState() => _ProductionScreenState();
}

class _ProductionScreenState extends State<ProductionScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (widget.store.pendingMixForProduction != null) {
        final mix = widget.store.pendingMixForProduction!;
        widget.store.pendingMixForProduction = null;
        _openBatchSheet(prefill: {
          'variant': mix.formula.name,
          'jagung': mix.items.firstWhere((i) => i.code == 'JAGUNG').kg,
          'dedak': mix.items.firstWhere((i) => i.code == 'DEDAK_CUSTOM').kg,
          'ikan': mix.items.firstWhere((i) => i.code == 'TEPUNG_IKAN').kg,
          'min10': mix.items.firstWhere((i) => i.code == 'MINERAL10').kg,
          'pigmix': mix.items.firstWhere((i) => i.code == 'PIGMIX').kg,
          'ligno': mix.items.firstWhere((i) => i.code == 'LIGNOBOND').kg,
          'sak25': mix.expectedSak25,
          'weighed': mix.expectedOutputKg,
        });
      }
    });
  }

  void _showLabelDialog(ProductionBatch b) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            const Icon(Icons.qr_code_2_rounded, color: MartenTheme.forest),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'Label Karung · ${b.batchCode}',
                style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFF6FAF8),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: MartenTheme.forest.withValues(alpha: 0.25), width: 1.5),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'PAKAN BABI MARTEN — PT KPG NABIRE',
                style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900, letterSpacing: 0.6, color: MartenTheme.forest),
              ),
              const Divider(height: 16),
              _LabelRow('Kode Batch', b.batchCode),
              _LabelRow('Varian Pakan', 'Pakan Babi ${b.variant}'),
              _LabelRow('Tanggal Produksi', '${b.prodDate} (${b.session})'),
              _LabelRow('Baik Digunakan Sblm', b.expiryDate),
              _LabelRow('Hasil & Yield', '${b.effectiveKg} kg (${b.outputSak25} sak) · ${b.yieldPct}%'),
              _LabelRow('Kadar Air QC', '${b.moistureDryPct}% — ${b.qcStatus}'),
              _LabelRow('Operator', b.operatorName),
            ],
          ),
        ),
        actions: [
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Tutup'),
          ),
        ],
      ),
    );
  }

  void _confirmDeleteBatch(int idx, ProductionBatch b) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('Hapus Batch Produksi?', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: Text(
          'Hapus data batch ${b.batchCode} (${b.prodDate} · ${b.effectiveKg} kg)? Aksi ini akan disinkronkan ke server.',
          style: const TextStyle(fontSize: 13),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: MartenTheme.danger),
            onPressed: () async {
              Navigator.pop(ctx);
              await widget.store.deleteProductionBatch(idx);
              if (!mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Batch ${b.batchCode} dihapus.'),
                  backgroundColor: MartenTheme.danger,
                ),
              );
            },
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
  }

  void _openBatchSheet({Map<String, dynamic>? prefill, int? editIndex, ProductionBatch? editBatch}) {
    final isEdit = editIndex != null && editBatch != null;
    const validVariants = ['Grower', 'Starter', 'Finisher', 'Lapangan'];
    const validSessions = ['Pagi', 'Siang', 'Malam'];

    String rawVariant = (editBatch?.variant ?? prefill?['variant'] ?? 'Grower').toString();
    String variant = validVariants.contains(rawVariant) ? rawVariant : 'Grower';
    String rawSession = (editBatch?.session ?? 'Pagi').toString();
    String session = validSessions.contains(rawSession) ? rawSession : 'Pagi';

    final jgCtrl = TextEditingController(text: '${editBatch?.jagungKg ?? prefill?['jagung'] ?? 40.0}');
    final dkCtrl = TextEditingController(text: '${editBatch?.dedakKg ?? prefill?['dedak'] ?? 10.38}');
    final ikCtrl = TextEditingController(text: '${editBatch?.tepungIkanKg ?? prefill?['ikan'] ?? 19.05}');
    final mnCtrl = TextEditingController(text: '${editBatch?.mineral10Kg ?? prefill?['min10'] ?? 0.71}');
    final pgCtrl = TextEditingController(text: '${editBatch?.pigmixKg ?? prefill?['pigmix'] ?? 0.35}');
    final lgCtrl = TextEditingController(text: '${editBatch?.lignobondKg ?? prefill?['ligno'] ?? 0.14}');
    final sakCtrl = TextEditingController(text: '${editBatch?.outputSak25 ?? prefill?['sak25'] ?? 2.8}');
    final wgtCtrl = TextEditingController(text: '${editBatch?.effectiveKg ?? prefill?['weighed'] ?? 70.0}');
    final mDoughCtrl = TextEditingController(text: '${editBatch?.moistureDoughPct ?? 28.0}');
    final mDryCtrl = TextEditingController(text: '${editBatch?.moistureDryPct ?? 10.8}');
    final finesCtrl = TextEditingController(text: '');
    String qcReleaseStatus = 'RELEASED';
    bool weightVarianceConfirmed = false;
    final noteCtrl = TextEditingController(
      text: editBatch?.notes ?? (prefill != null ? 'Dari Kalkulator Mixing (SOP Air Panas)' : ''),
    );

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final liveSak = double.tryParse(sakCtrl.text) ?? 0;
          final liveWgt = double.tryParse(wgtCtrl.text) ?? 0;
          final wv = MartenStore.evaluateWeightVariance(outputSak25: liveSak, weighedKg: liveWgt);

          return Padding(
            padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 20),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Icon(isEdit ? Icons.verified_user_rounded : Icons.factory_rounded, color: MartenTheme.forest),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          isEdit ? 'Verifikasi & Edit ${editBatch.batchCode}' : 'Input Log Produksi & QC Kadar Air',
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                        ),
                      ),
                      IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                    ],
                  ),
                  if (isEdit)
                    Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                      decoration: BoxDecoration(
                        color: MartenTheme.infoBg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Text(
                        'Mode Verifikasi Data (Dion / PJ): Koreksi input bahan, hasil timbang, atau kadar air — Yield & status QC dihitung ulang otomatis.',
                        style: TextStyle(fontSize: 11.5, color: MartenTheme.info, fontWeight: FontWeight.w600),
                      ),
                    ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: variant,
                          decoration: const InputDecoration(labelText: 'Varian'),
                          items: const [
                            DropdownMenuItem(value: 'Grower', child: Text('Grower')),
                            DropdownMenuItem(value: 'Starter', child: Text('Starter')),
                            DropdownMenuItem(value: 'Finisher', child: Text('Finisher')),
                            DropdownMenuItem(value: 'Lapangan', child: Text('Lapangan')),
                          ],
                          onChanged: (v) => setModalState(() => variant = v ?? 'Grower'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: session,
                          decoration: const InputDecoration(labelText: 'Sesi'),
                          items: const [
                            DropdownMenuItem(value: 'Pagi', child: Text('Pagi')),
                            DropdownMenuItem(value: 'Siang', child: Text('Siang')),
                            DropdownMenuItem(value: 'Malam', child: Text('Malam')),
                          ],
                          onChanged: (v) => setModalState(() => session = v ?? 'Pagi'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: jgCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Jagung kg'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: dkCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Dedak kg'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: ikCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'T. Ikan kg'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: mnCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Min-10 kg'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: pgCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Pigmix kg'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: lgCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Ligno kg'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: sakCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(labelText: 'Hasil Sak 25kg'),
                          onChanged: (_) => setModalState(() => weightVarianceConfirmed = false),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: wgtCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(labelText: 'Timbang (kg)'),
                          onChanged: (_) => setModalState(() => weightVarianceConfirmed = false),
                        ),
                      ),
                    ],
                  ),
                  if (wv.warning) ...[
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: MartenTheme.warnBg,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: MartenTheme.amber.withValues(alpha: 0.45)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '⚠ Weighed Guard (>3%): Timbangan ${liveWgt.toStringAsFixed(1)} kg berbeda ${wv.diffKg} kg (${wv.diffPct}%) dari nominal sak (${wv.nominalKg} kg).',
                            style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: MartenTheme.warn),
                          ),
                          CheckboxListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            controlAffinity: ListTileControlAffinity.leading,
                            value: weightVarianceConfirmed,
                            onChanged: (val) => setModalState(() => weightVarianceConfirmed = val ?? false),
                            title: const Text(
                              'Saya verifikasi berat & jumlah sak ini benar (bukan salah ketik)',
                              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: mDoughCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Air Adonan %'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: mDryCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Air Kering % (≤14)'))),
                    ],
                  ),
                  if (!isEdit) ...[
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: finesCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            decoration: const InputDecoration(labelText: 'Fines % (≤5%)'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            initialValue: qcReleaseStatus,
                            decoration: const InputDecoration(labelText: 'Rilis QC'),
                            items: const [
                              DropdownMenuItem(value: 'RELEASED', child: Text('RELEASED')),
                              DropdownMenuItem(value: 'HOLD', child: Text('HOLD (Karantina)')),
                              DropdownMenuItem(value: 'REWORK', child: Text('REWORK')),
                            ],
                            onChanged: (v) => setModalState(() => qcReleaseStatus = v ?? 'RELEASED'),
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 10),
                  TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan Lapangan / Verifikasi')),
                  const SizedBox(height: 14),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: MartenTheme.forest,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                    ),
                    onPressed: (wv.warning && !weightVarianceConfirmed)
                        ? null
                        : () async {
                            final messenger = ScaffoldMessenger.of(context);
                            if (isEdit) {
                              await widget.store.updateProductionBatch(
                                editIndex,
                                variant: variant,
                                session: session,
                                jagungKg: double.tryParse(jgCtrl.text) ?? 0,
                                dedakKg: double.tryParse(dkCtrl.text) ?? 0,
                                ikanKg: double.tryParse(ikCtrl.text) ?? 0,
                                min10Kg: double.tryParse(mnCtrl.text) ?? 0,
                                pigmixKg: double.tryParse(pgCtrl.text) ?? 0,
                                lignoKg: double.tryParse(lgCtrl.text) ?? 0,
                                outputSak25: double.tryParse(sakCtrl.text) ?? 0,
                                weighedKg: double.tryParse(wgtCtrl.text) ?? 0,
                                moistureDough: double.tryParse(mDoughCtrl.text) ?? 28,
                                moistureDry: double.tryParse(mDryCtrl.text) ?? 10.8,
                                notes: noteCtrl.text,
                              );
                              if (ctx.mounted) Navigator.pop(ctx);
                              messenger.showSnackBar(
                                SnackBar(
                                  content: Text('Verifikasi & perubahan ${editBatch.batchCode} disimpan!'),
                                  backgroundColor: MartenTheme.ok,
                                ),
                              );
                            } else {
                              final err = await widget.store.addProductionBatch(
                                variant: variant,
                                session: session,
                                jagungKg: double.tryParse(jgCtrl.text) ?? 0,
                                dedakKg: double.tryParse(dkCtrl.text) ?? 0,
                                ikanKg: double.tryParse(ikCtrl.text) ?? 0,
                                min10Kg: double.tryParse(mnCtrl.text) ?? 0,
                                pigmixKg: double.tryParse(pgCtrl.text) ?? 0,
                                lignoKg: double.tryParse(lgCtrl.text) ?? 0,
                                outputSak25: double.tryParse(sakCtrl.text) ?? 0,
                                weighedKg: double.tryParse(wgtCtrl.text) ?? 0,
                                moistureDough: double.tryParse(mDoughCtrl.text) ?? 28,
                                moistureDry: double.tryParse(mDryCtrl.text) ?? 10.8,
                                finesPct: double.tryParse(finesCtrl.text),
                                qcReleaseStatus: qcReleaseStatus,
                                notes: noteCtrl.text,
                              );
                              if (ctx.mounted) Navigator.pop(ctx);
                              messenger.showSnackBar(
                                SnackBar(
                                  content: Text(err ?? 'Batch produksi & QC tersimpan! Stok bahan otomatis berkurang.'),
                                  backgroundColor: err != null ? MartenTheme.danger : MartenTheme.forest,
                                ),
                              );
                            }
                          },
                    child: Text(isEdit ? 'Simpan Verifikasi & Perubahan' : 'Simpan Batch Produksi'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  void _openPreprocessSheet() {
    String processType = 'Pengeringan Jagung';
    final wetCtrl = TextEditingController(text: '200');
    final dryCtrl = TextEditingController(text: '182');
    final mStartCtrl = TextEditingController(text: '18.5');
    final mEndCtrl = TextEditingController(text: '12.5');
    final noteCtrl = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final mEnd = double.tryParse(mEndCtrl.text);
          final highMoistureAlarm = mEnd != null && mEnd > 14.0;
          return Padding(
            padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Icon(Icons.wb_sunny_rounded, color: MartenTheme.amber),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text('Catat Pra-Olah Bahan (WO-07)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: processType,
                  decoration: const InputDecoration(labelText: 'Jenis Pra-Olah'),
                  items: const [
                    DropdownMenuItem(value: 'Pengeringan Jagung', child: Text('Pengeringan Jagung (Target ≤14%)')),
                    DropdownMenuItem(value: 'Fermentasi EM4', child: Text('Fermentasi EM4 (Dedak/Limbah)')),
                  ],
                  onChanged: (v) => setModalState(() => processType = v ?? 'Pengeringan Jagung'),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: wetCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Berat Basah (kg)'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: dryCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Berat Kering (kg)'))),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: mStartCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Air Awal (%)'))),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: mEndCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Air Akhir (%)'),
                        onChanged: (_) => setModalState(() {}),
                      ),
                    ),
                  ],
                ),
                if (highMoistureAlarm) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(color: MartenTheme.dangerBg, borderRadius: BorderRadius.circular(10)),
                    child: const Text(
                      '⚠ ALARM KADAR AIR >14%! Risiko jamur/aflatoksin — wajib jemur ulang sebelum masuk giling.',
                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: MartenTheme.danger),
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan (mis. Green House 4 jam)')),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber, padding: const EdgeInsets.symmetric(vertical: 13)),
                  onPressed: () async {
                    await widget.store.addPreprocessLog(
                      processType: processType,
                      materialCode: processType == 'Pengeringan Jagung' ? 'JAGUNG' : 'BEKATUL',
                      wetWeightKg: double.tryParse(wetCtrl.text) ?? 0,
                      dryWeightKg: double.tryParse(dryCtrl.text) ?? 0,
                      moistureStartPct: double.tryParse(mStartCtrl.text),
                      moistureEndPct: double.tryParse(mEndCtrl.text),
                      notes: noteCtrl.text,
                    );
                    if (!ctx.mounted) return;
                    Navigator.pop(ctx);
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text('Log $processType tersimpan (offline-ready).'),
                        backgroundColor: MartenTheme.forest,
                      ),
                    );
                  },
                  child: const Text('Simpan Log Pra-Olah'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          FloatingActionButton.small(
            heroTag: 'fab_preprocess',
            backgroundColor: MartenTheme.amber,
            foregroundColor: Colors.white,
            tooltip: 'Catat Pra-Olah Pengeringan / EM4',
            onPressed: _openPreprocessSheet,
            child: const Icon(Icons.wb_sunny_rounded),
          ),
          if (widget.store.canInputProduction) ...[
            const SizedBox(height: 10),
            FloatingActionButton.extended(
              heroTag: 'fab_add_batch',
              backgroundColor: MartenTheme.forest,
              foregroundColor: Colors.white,
              onPressed: () => _openBatchSheet(),
              icon: const Icon(Icons.add),
              label: const Text('Catat Batch'),
            ),
          ],
        ],
      ),
      body: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 86),
        itemCount: widget.store.batches.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (context, idx) {
          final b = widget.store.batches[idx];
          final qcDanger = b.qcStatus.contains('DITOLAK');
          final qcWarn = b.qcStatus.contains('JEMUR');
          final accentColor = qcDanger ? MartenTheme.danger : (qcWarn ? MartenTheme.amber : MartenTheme.ok);
          return Container(
            decoration: MartenTheme.glassCardDecoration(),
            clipBehavior: Clip.antiAlias,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(height: 3, color: accentColor),
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 6, 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              b.batchCode,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontWeight: FontWeight.w800,
                                fontSize: 13.5,
                                color: MartenTheme.forest,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: qcDanger ? MartenTheme.dangerBg : (qcWarn ? MartenTheme.warnBg : MartenTheme.okBg),
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Text(
                              b.qcStatus,
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: accentColor,
                              ),
                            ),
                          ),
                          PopupMenuButton<String>(
                            tooltip: 'Aksi Baris',
                            icon: const Icon(Icons.more_vert_rounded, size: 20, color: MartenTheme.inkMuted),
                            onSelected: (action) {
                              if (action == 'edit') {
                                _openBatchSheet(editIndex: idx, editBatch: b);
                              } else if (action == 'label') {
                                _showLabelDialog(b);
                              } else if (action == 'delete') {
                                _confirmDeleteBatch(idx, b);
                              }
                            },
                            itemBuilder: (_) => [
                              if (widget.store.canVerifyProduction)
                                const PopupMenuItem(
                                  value: 'edit',
                                  child: Row(
                                    children: [
                                      Icon(Icons.edit_note_rounded, size: 18, color: MartenTheme.forest),
                                      SizedBox(width: 10),
                                      Text('Edit & Verifikasi Batch', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                    ],
                                  ),
                                ),
                              const PopupMenuItem(
                                value: 'label',
                                child: Row(
                                  children: [
                                    Icon(Icons.qr_code_2_rounded, size: 18, color: MartenTheme.info),
                                    SizedBox(width: 10),
                                    Text('Lihat Label Karung', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                  ],
                                ),
                              ),
                              if (widget.store.canVerifyProduction) ...const [
                                PopupMenuDivider(),
                                PopupMenuItem(
                                  value: 'delete',
                                  child: Row(
                                    children: [
                                      Icon(Icons.delete_outline_rounded, size: 18, color: MartenTheme.danger),
                                      SizedBox(width: 10),
                                      Text('Hapus Batch', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: MartenTheme.danger)),
                                    ],
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ],
                      ),
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${b.prodDate} · ${b.session} · ${b.variant} · Exp ${b.expiryDate}',
                              style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('Input: ${b.totalInputKg} kg', style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5)),
                                Text(
                                  'Hasil: ${b.effectiveKg} kg (${b.outputSak25} sak)',
                                  style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w700, fontSize: 12.5),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Yield: ${b.yieldPct}%',
                                  style: TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 12,
                                    color: b.yieldPct >= 98 ? MartenTheme.ok : MartenTheme.warn,
                                  ),
                                ),
                                Text(
                                  'Kadar Air: ${b.moistureDryPct}% (Adonan ${b.moistureDoughPct}%)',
                                  style: const TextStyle(fontSize: 12),
                                ),
                              ],
                            ),
                            if (b.notes.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(b.notes, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _LabelRow extends StatelessWidget {
  final String label;
  final String value;

  const _LabelRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 118,
            child: Text(label, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: MartenTheme.ink),
            ),
          ),
        ],
      ),
    );
  }
}
