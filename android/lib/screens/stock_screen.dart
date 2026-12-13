import 'package:material_ui/material_ui.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class StockScreen extends StatelessWidget {
  final MartenStore store;

  const StockScreen({super.key, required this.store});

  void _openReceiptSheet(BuildContext context, {String? initialCode}) {
    String selectedCode = initialCode ?? 'JAGUNG';
    String qcGateStatus = 'LULUS';
    final kgCtrl = TextEditingController(text: '1000');
    final supCtrl = TextEditingController(text: 'Albert / Labene (Jagung)');
    final moistCtrl = TextEditingController(text: '12.5');
    final lotCtrl = TextEditingController(text: '');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Icon(Icons.inventory_2_rounded, color: MartenTheme.forest),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Penerimaan Bahan & Gate D1 QC',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: selectedCode,
                  decoration: const InputDecoration(labelText: 'Bahan Baku'),
                  items: store.stocks
                      .map((s) => DropdownMenuItem(value: s.code, child: Text(s.name)))
                      .toList(),
                  onChanged: (v) => setModalState(() => selectedCode = v ?? 'JAGUNG'),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: kgCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Berat Masuk (kg)'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: moistCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Kadar Air (%)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: qcGateStatus,
                  decoration: const InputDecoration(labelText: 'Keputusan Gate D1 (WO-06)'),
                  items: const [
                    DropdownMenuItem(value: 'LULUS', child: Text('LULUS (Tambah Stok Aktif)')),
                    DropdownMenuItem(value: 'KARANTINA', child: Text('KARANTINA (Tahan Uji)')),
                    DropdownMenuItem(value: 'TOLAK_RETUR', child: Text('TOLAK / RETUR (Auto-NCR)')),
                  ],
                  onChanged: (v) => setModalState(() => qcGateStatus = v ?? 'LULUS'),
                ),
                if (qcGateStatus != 'LULUS') ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(
                      color: qcGateStatus == 'TOLAK_RETUR' ? MartenTheme.dangerBg : MartenTheme.warnBg,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      qcGateStatus == 'TOLAK_RETUR'
                          ? 'Status TOLAK_RETUR: TIDAK menambah stok aktif & otomatis membuat draf NCR di server.'
                          : 'Status KARANTINA: TIDAK menambah stok aktif sebelum rilis QC Gate D1.',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: qcGateStatus == 'TOLAK_RETUR' ? MartenTheme.danger : MartenTheme.warn,
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                TextField(
                  controller: supCtrl,
                  decoration: const InputDecoration(labelText: 'Pemasok / Kapal'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: lotCtrl,
                  decoration: const InputDecoration(labelText: 'Kode Lot Pemasok (Opsional)'),
                ),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: qcGateStatus == 'TOLAK_RETUR' ? MartenTheme.danger : MartenTheme.forest,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                  ),
                  onPressed: () async {
                    final kg = double.tryParse(kgCtrl.text) ?? 0;
                    if (kg <= 0) return;
                    await store.addStockReceipt(
                      materialCode: selectedCode,
                      weightKg: kg,
                      supplier: supCtrl.text,
                      qcGateStatus: qcGateStatus,
                      moisturePct: double.tryParse(moistCtrl.text),
                      lotCode: lotCtrl.text,
                    );
                    if (!ctx.mounted) return;
                    Navigator.pop(ctx);
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          qcGateStatus == 'LULUS'
                              ? 'Gate D1 LULUS: ${kg.round()} kg $selectedCode ditambahkan ke stok.'
                              : 'Gate D1 $qcGateStatus dicatat (stok aktif tidak ditambah).',
                        ),
                        backgroundColor: qcGateStatus == 'LULUS' ? MartenTheme.forest : MartenTheme.amber,
                      ),
                    );
                  },
                  child: const Text('Simpan Inspeksi Gate D1'),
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
    final limiting = store.limitingStock;
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: store.canReceiveStock
          ? FloatingActionButton.extended(
              backgroundColor: MartenTheme.forest,
              foregroundColor: Colors.white,
              onPressed: () => _openReceiptSheet(context),
              icon: const Icon(Icons.add_box_rounded),
              label: const Text('Terima Bahan'),
            )
          : null,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 86),
        children: [
          Container(
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFFFEF3C7), Color(0xFFFFFBEB)],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: MartenTheme.amber.withValues(alpha: 0.35)),
              boxShadow: [
                BoxShadow(
                  color: MartenTheme.amber.withValues(alpha: 0.08),
                  blurRadius: 14,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'KAPASITAS PRODUKSI DARI STOK SAAT INI',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: MartenTheme.warn),
                ),
                const SizedBox(height: 4),
                Text(
                  'Maks ${limiting.maxFeedSak50} sak @50kg · Bahan Pembatas: ${limiting.name}',
                  style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: MartenTheme.ink),
                ),
                const SizedBox(height: 2),
                Text(
                  'Stok pakan jadi siap jual: ${store.baseFinishedSak25.toStringAsFixed(1)} sak @25kg (${(store.baseFinishedSak25 / 2).toStringAsFixed(1)} sak @50kg)',
                  style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          ...store.stocks.map((item) {
            final isCrit = item.status == 'Kritis';
            final isWarn = item.status == 'Pesan Ulang';
            final accent = isCrit ? MartenTheme.danger : (isWarn ? MartenTheme.amber : MartenTheme.ok);
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Container(
                decoration: MartenTheme.glassCardDecoration(),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(height: 3, color: accent),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(14, 10, 6, 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(item.name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(
                                  color: isCrit ? MartenTheme.dangerBg : (isWarn ? MartenTheme.warnBg : MartenTheme.okBg),
                                  borderRadius: BorderRadius.circular(99),
                                ),
                                child: Text(
                                  item.status,
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: accent,
                                  ),
                                ),
                              ),
                              if (store.canReceiveStock)
                                PopupMenuButton<String>(
                                  tooltip: 'Aksi Stok Bahan',
                                  icon: const Icon(Icons.more_vert_rounded, size: 20, color: MartenTheme.inkMuted),
                                  onSelected: (action) {
                                    if (action == 'receive') {
                                      _openReceiptSheet(context, initialCode: item.code);
                                    }
                                  },
                                  itemBuilder: (_) => const [
                                    PopupMenuItem(
                                      value: 'receive',
                                      child: Row(
                                        children: [
                                          Icon(Icons.add_box_rounded, size: 18, color: MartenTheme.forest),
                                          SizedBox(width: 10),
                                          Text('Catat Penerimaan Masuk', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                        ],
                                      ),
                                    ),
                                  ],
                                )
                              else
                                const SizedBox(width: 8),
                            ],
                          ),
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 4),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      '${item.currentKg.round()} kg (${(item.currentKg / 50).toStringAsFixed(1)} sak)',
                                      style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w800, fontSize: 14),
                                    ),
                                    Text(
                                      'Cakupan: ${item.coverageDays} hari',
                                      style: const TextStyle(fontFamily: 'monospace', fontSize: 12.5, fontWeight: FontWeight.w700, color: MartenTheme.forest),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  store.canSeeHppGpm && item.pricePerKg > 0
                                      ? 'Titik pesan ulang: ${item.reorderPointKg} kg · Maks pakan: ${item.maxFeedSak50} sak @50kg · ${formatRupiah(item.pricePerKg)}/kg'
                                      : 'Titik pesan ulang: ${item.reorderPointKg} kg · Maks pakan: ${item.maxFeedSak50} sak @50kg',
                                  style: const TextStyle(fontSize: 11.5, color: MartenTheme.inkMuted),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
