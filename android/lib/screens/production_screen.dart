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
        _openAddBatchSheet(prefill: {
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

  void _openAddBatchSheet({Map<String, dynamic>? prefill}) {
    String variant = (prefill?['variant'] ?? 'Grower').toString();
    String session = 'Pagi';
    final jgCtrl = TextEditingController(text: '${prefill?['jagung'] ?? 40.0}');
    final dkCtrl = TextEditingController(text: '${prefill?['dedak'] ?? 10.38}');
    final ikCtrl = TextEditingController(text: '${prefill?['ikan'] ?? 19.05}');
    final mnCtrl = TextEditingController(text: '${prefill?['min10'] ?? 0.71}');
    final pgCtrl = TextEditingController(text: '${prefill?['pigmix'] ?? 0.35}');
    final lgCtrl = TextEditingController(text: '${prefill?['ligno'] ?? 0.14}');
    final sakCtrl = TextEditingController(text: '${prefill?['sak25'] ?? 2.8}');
    final wgtCtrl = TextEditingController(text: '${prefill?['weighed'] ?? 70.0}');
    final mDoughCtrl = TextEditingController(text: '28.0');
    final mDryCtrl = TextEditingController(text: '10.8');
    final noteCtrl = TextEditingController(text: prefill != null ? 'Dari Kalkulator Mixing (SOP Air Panas)' : '');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Input Log Produksi & QC Kadar Air',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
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
                    Expanded(child: TextField(controller: sakCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Hasil Sak 25kg'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: wgtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Timbang (kg)'))),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: mDoughCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Air Adonan %'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: mDryCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Air Kering % (≤14)'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan Lapangan')),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: MartenTheme.forest,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                  ),
                  onPressed: () async {
                    final messenger = ScaffoldMessenger.of(context);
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
                      notes: noteCtrl.text,
                    );
                    if (ctx.mounted) Navigator.pop(ctx);
                    messenger.showSnackBar(
                      SnackBar(
                        content: Text(err ?? 'Batch produksi & QC tersimpan! Stok bahan otomatis berkurang.'),
                        backgroundColor: err != null ? MartenTheme.danger : MartenTheme.forest,
                      ),
                    );
                  },
                  child: const Text('Simpan Batch Produksi'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: MartenTheme.forest,
        foregroundColor: Colors.white,
        onPressed: () => _openAddBatchSheet(),
        icon: const Icon(Icons.add),
        label: const Text('Catat Batch'),
      ),
      body: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 86),
        itemCount: widget.store.batches.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (context, idx) {
          final b = widget.store.batches[idx];
          final qcDanger = b.qcStatus.contains('DITOLAK');
          final qcWarn = b.qcStatus.contains('JEMUR');
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        b.batchCode,
                        style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w800, fontSize: 13.5),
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
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: qcDanger ? MartenTheme.danger : (qcWarn ? MartenTheme.warn : MartenTheme.ok),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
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
                      Text('Yield: ${b.yieldPct}%', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: b.yieldPct >= 98 ? MartenTheme.ok : MartenTheme.warn)),
                      Text('Kadar Air: ${b.moistureDryPct}% (Adonan ${b.moistureDoughPct}%)', style: const TextStyle(fontSize: 12)),
                    ],
                  ),
                  if (b.notes.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(b.notes, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
