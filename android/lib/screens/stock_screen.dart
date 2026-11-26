import 'package:material_ui/material_ui.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class StockScreen extends StatelessWidget {
  final MartenStore store;

  const StockScreen({super.key, required this.store});

  void _openReceiptSheet(BuildContext context) {
    String selectedCode = 'JAGUNG';
    final kgCtrl = TextEditingController(text: '1000');
    final supCtrl = TextEditingController(text: 'Albert / Labene (Jagung)');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Catat Penerimaan Bahan Baku Masuk',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: selectedCode,
                decoration: const InputDecoration(labelText: 'Bahan Baku'),
                items: store.stocks
                    .map((s) => DropdownMenuItem(value: s.code, child: Text(s.name)))
                    .toList(),
                onChanged: (v) => setModalState(() => selectedCode = v ?? 'JAGUNG'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: kgCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Berat Masuk (kg)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: supCtrl,
                decoration: const InputDecoration(labelText: 'Pemasok / Kapal'),
              ),
              const SizedBox(height: 14),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: MartenTheme.forest,
                  padding: const EdgeInsets.symmetric(vertical: 13),
                ),
                onPressed: () async {
                  final kg = double.tryParse(kgCtrl.text) ?? 0;
                  if (kg <= 0) return;
                  await store.addStockReceipt(
                    materialCode: selectedCode,
                    weightKg: kg,
                    supplier: supCtrl.text,
                  );
                  if (!ctx.mounted) return;
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text('Penerimaan ${kg.round()} kg $selectedCode ditambahkan ke stok.'),
                      backgroundColor: MartenTheme.forest,
                    ),
                  );
                },
                child: const Text('Simpan Barang Masuk'),
              ),
            ],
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
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: MartenTheme.forest,
        foregroundColor: Colors.white,
        onPressed: () => _openReceiptSheet(context),
        icon: const Icon(Icons.add_box_rounded),
        label: const Text('Terima Bahan'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 86),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: MartenTheme.amberSoft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: MartenTheme.amber.withValues(alpha: 0.35)),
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
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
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
                                color: isCrit ? MartenTheme.danger : (isWarn ? MartenTheme.warn : MartenTheme.ok),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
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
                        'Titik pesan ulang: ${item.reorderPointKg} kg · Maks pakan: ${item.maxFeedSak50} sak @50kg · ${formatRupiah(item.pricePerKg)}/kg',
                        style: const TextStyle(fontSize: 11.5, color: MartenTheme.inkMuted),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
