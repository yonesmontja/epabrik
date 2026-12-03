import 'package:material_ui/material_ui.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class OperationsScreen extends StatefulWidget {
  final MartenStore store;

  const OperationsScreen({super.key, required this.store});

  @override
  State<OperationsScreen> createState() => _OperationsScreenState();
}

class _OperationsScreenState extends State<OperationsScreen> {
  late TextEditingController _urlCtrl;
  late TextEditingController _opCtrl;

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.store.serverUrl);
    _opCtrl = TextEditingController(text: widget.store.activeOperator);
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    _opCtrl.dispose();
    super.dispose();
  }

  void _openAddSaleSheet() {
    final custCtrl = TextEditingController();
    final sak25Ctrl = TextEditingController(text: '1');
    final amtCtrl = TextEditingController(text: '270000');
    final noteCtrl = TextEditingController();
    String type = 'Order';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Catat Penjualan / Sampel / Biaya Kas', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: type,
                decoration: const InputDecoration(labelText: 'Jenis Transaksi'),
                items: const [
                  DropdownMenuItem(value: 'Order', child: Text('Order Pelanggan (Masuk Kas)')),
                  DropdownMenuItem(value: 'Order Distributor', child: Text('Order Distributor')),
                  DropdownMenuItem(value: 'Marketing', child: Text('Sampel Marketing (Rp 0)')),
                  DropdownMenuItem(value: 'Ongkir', child: Text('Biaya Ongkir (Keluar)')),
                  DropdownMenuItem(value: 'Operasional', child: Text('Biaya Operasional / BBM (Keluar)')),
                ],
                onChanged: (v) => setModalState(() => type = v ?? 'Order'),
              ),
              const SizedBox(height: 10),
              TextField(controller: custCtrl, decoration: const InputDecoration(labelText: 'Pelanggan / Keterangan')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: sak25Ctrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Sak 25 kg'))),
                  const SizedBox(width: 10),
                  Expanded(child: TextField(controller: amtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Nominal (Rp)'))),
                ],
              ),
              const SizedBox(height: 10),
              TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan')),
              const SizedBox(height: 14),
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest, padding: const EdgeInsets.symmetric(vertical: 13)),
                onPressed: () {
                  if (custCtrl.text.trim().isEmpty) return;
                  widget.store.addSale(
                    customerName: custCtrl.text.trim(),
                    type: type,
                    sak25: double.tryParse(sak25Ctrl.text) ?? 0,
                    sak50: 0,
                    amountRp: int.tryParse(amtCtrl.text) ?? 0,
                    notes: noteCtrl.text.trim(),
                  );
                  Navigator.pop(ctx);
                },
                child: const Text('Simpan Transaksi Kas'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openAddOutageSheet() {
    final minCtrl = TextEditingController(text: '60');
    final machCtrl = TextEditingController(text: 'LET180B');
    final noteCtrl = TextEditingController();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Catat Pemadaman PLN / MCB Trip', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            TextField(controller: minCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Durasi Padam (menit)')),
            const SizedBox(height: 10),
            TextField(controller: machCtrl, decoration: const InputDecoration(labelText: 'Mesin Terhenti')),
            const SizedBox(height: 10),
            TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan')),
            const SizedBox(height: 14),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber, padding: const EdgeInsets.symmetric(vertical: 13)),
              onPressed: () {
                final m = int.tryParse(minCtrl.text) ?? 0;
                if (m <= 0) return;
                widget.store.addOutage(
                  minutes: m,
                  startTime: '11:00',
                  endTime: '12:00',
                  machines: machCtrl.text,
                  notes: noteCtrl.text,
                );
                Navigator.pop(ctx);
              },
              child: const Text('Simpan Log PLN'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          Container(
            color: MartenTheme.surface,
            child: const TabBar(
              labelColor: MartenTheme.forest,
              indicatorColor: MartenTheme.forest,
              tabs: [
                Tab(text: 'Penjualan'),
                Tab(text: 'Mesin & PLN'),
                Tab(text: '4W1H & Sync'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                // Tab 1: Sales & Cash Ledger
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Saldo Kas Penjualan', style: TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
                                Text(
                                  formatRupiah(store.totalCashBalance),
                                  style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: MartenTheme.ok),
                                ),
                              ],
                            ),
                            FilledButton.icon(
                              style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                              onPressed: _openAddSaleSheet,
                              icon: const Icon(Icons.add, size: 16),
                              label: const Text('Catat'),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    ...store.sales.map(
                      (s) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            title: Text(s.customerName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                            subtitle: Text('${s.date} · ${s.type} · ${s.notes}', style: const TextStyle(fontSize: 11.5)),
                            trailing: Text(
                              s.debit > 0
                                  ? '+${formatRupiah(s.debit)}'
                                  : (s.credit > 0 ? '-${formatRupiah(s.credit)}' : 'Sampel'),
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontWeight: FontWeight.w800,
                                fontSize: 12.5,
                                color: s.debit > 0
                                    ? MartenTheme.ok
                                    : (s.credit > 0 ? MartenTheme.danger : MartenTheme.inkMuted),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),

                // Tab 2: Machines & PLN
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'PLN ${store.plnPowerVa} VA · Padam ${store.totalOutageHours} jam',
                                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                                ),
                                FilledButton.icon(
                                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber),
                                  onPressed: _openAddOutageSheet,
                                  icon: const Icon(Icons.bolt, size: 16),
                                  label: const Text('Padam'),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              store.totalOutageHours >= 9
                                  ? 'Evaluasi Genset 11 kVA (Padam ≥ 9 jam/bln)'
                                  : 'JANGAN BELI GENSET SEKARANG (< 9 jam/bln); fokus PLN 23 kVA 3-fasa.',
                              style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Card(
                      child: Padding(
                        padding: EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Katalog Mesin Agrowindo / Maksindo (mesin_pakan)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                            SizedBox(height: 4),
                            Text('Vendor: Maksindo Cakung — Mas Edi (0812-3314-4166)', style: TextStyle(fontSize: 11.5, color: MartenTheme.inkMuted)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    ...store.machineCatalog.map(
                      (m) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            title: Text('${m['code']} · ${m['name']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            subtitle: Text(m['spec'] ?? '', style: const TextStyle(fontSize: 11.5)),
                            trailing: Text(
                              m['price'] ?? '',
                              style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w800, fontSize: 12, color: MartenTheme.amber),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    ...store.outages.map(
                      (o) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            leading: const Icon(Icons.flash_off_rounded, color: MartenTheme.amber),
                            title: Text('${o.date} (${o.durationMinutes} menit)', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                            subtitle: Text('${o.machines} — ${o.notes}', style: const TextStyle(fontSize: 12)),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),

                // Tab 3: 4W1H Tasks, GDrive Connector & Server Sync Settings
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Konektor Google Drive & Sinkronisasi Server', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                            const SizedBox(height: 4),
                            Text(store.syncStatus, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
                            const SizedBox(height: 4),
                            Text(
                              'Folder GDrive: 03_Pabrik_Pakan (${store.gdriveFolderId.substring(0, 12)}…)',
                              style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: MartenTheme.forest),
                            ),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _urlCtrl,
                              decoration: const InputDecoration(labelText: 'Alamat Server API (LAN / Cloud)'),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _opCtrl,
                              decoration: const InputDecoration(labelText: 'Nama Operator Aktif'),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: FilledButton.icon(
                                    style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                                    onPressed: () async {
                                      final messenger = ScaffoldMessenger.of(context);
                                      await store.updateSettings(newUrl: _urlCtrl.text, newOperator: _opCtrl.text);
                                      final ok = await store.syncWithServer();
                                      messenger.showSnackBar(
                                        SnackBar(
                                          content: Text(ok ? 'Sinkronisasi server berhasil!' : 'Mode Offline aktif — data tetap aman di perangkat.'),
                                          backgroundColor: ok ? MartenTheme.ok : MartenTheme.amber,
                                        ),
                                      );
                                    },
                                    icon: const Icon(Icons.sync_rounded, size: 16),
                                    label: const Text('Sync Server', style: TextStyle(fontSize: 12.5)),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: FilledButton.icon(
                                    style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber),
                                    onPressed: () async {
                                      final messenger = ScaffoldMessenger.of(context);
                                      await store.updateSettings(newUrl: _urlCtrl.text, newOperator: _opCtrl.text);
                                      final msg = await store.triggerGoogleSheetsSyncViaServer();
                                      messenger.showSnackBar(
                                        SnackBar(content: Text(msg), backgroundColor: MartenTheme.forest),
                                      );
                                    },
                                    icon: const Icon(Icons.cloud_download_rounded, size: 16),
                                    label: const Text('Sync GSheets', style: TextStyle(fontSize: 12.5)),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text('Checklist Tugas 4W1H (Ketuk status untuk ubah)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                    const SizedBox(height: 8),
                    ...store.tasks.map((t) {
                      final done = t.status == 'Selesai';
                      final proc = t.status == 'Proses';
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            onTap: () => store.cycleTaskStatus(t.id),
                            title: Text('#${t.taskNo} ${t.whatTask}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            subtitle: Text('${t.phase} · PJ: ${t.whoPj} / ${t.whoExecutor} · Target: ${t.whenEnd}', style: const TextStyle(fontSize: 11.5)),
                            trailing: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                              decoration: BoxDecoration(
                                color: done ? MartenTheme.okBg : (proc ? MartenTheme.warnBg : const Color(0xFFEDE9E0)),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Text(
                                t.status,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: done ? MartenTheme.ok : (proc ? MartenTheme.warn : MartenTheme.inkMuted),
                                ),
                              ),
                            ),
                          ),
                        ),
                      );
                    }),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
