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

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.store.serverUrl);
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    super.dispose();
  }

  void _openSaleSheet({int? editIndex, SalesEntry? editSale}) {
    final isEdit = editIndex != null && editSale != null;
    final allowExpenses = widget.store.canSeeCashExpenses;
    final validTypes = allowExpenses
        ? const ['Order', 'Order Distributor', 'Marketing', 'Ongkir', 'Operasional']
        : const ['Order', 'Order Distributor', 'Marketing'];
    String type = (editSale != null && validTypes.contains(editSale.type)) ? editSale.type : 'Order';
    final custCtrl = TextEditingController(text: editSale?.customerName ?? '');
    final sak25Ctrl = TextEditingController(text: '${editSale?.sak25 ?? 1}');
    final amtVal = editSale != null ? (editSale.debit > 0 ? editSale.debit : editSale.credit) : 270000;
    final amtCtrl = TextEditingController(text: '$amtVal');
    final noteCtrl = TextEditingController(text: editSale?.notes ?? '');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(isEdit ? Icons.edit_note_rounded : Icons.point_of_sale_rounded, color: MartenTheme.forest),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isEdit
                          ? 'Edit Transaksi Penjualan'
                          : (allowExpenses ? 'Catat Penjualan / Sampel / Biaya Kas' : 'Catat Order / Sampel Pelanggan'),
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                    ),
                  ),
                  IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                ],
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: type,
                decoration: const InputDecoration(labelText: 'Jenis Transaksi'),
                items: [
                  const DropdownMenuItem(value: 'Order', child: Text('Order Pelanggan (Masuk Kas)')),
                  const DropdownMenuItem(value: 'Order Distributor', child: Text('Order Distributor')),
                  const DropdownMenuItem(value: 'Marketing', child: Text('Sampel Marketing (Rp 0)')),
                  if (allowExpenses) ...const [
                    DropdownMenuItem(value: 'Ongkir', child: Text('Biaya Ongkir (Keluar)')),
                    DropdownMenuItem(value: 'Operasional', child: Text('Biaya Operasional / BBM (Keluar)')),
                  ],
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
                  if (isEdit) {
                    widget.store.updateSale(
                      editIndex,
                      customerName: custCtrl.text.trim(),
                      type: type,
                      sak25: double.tryParse(sak25Ctrl.text) ?? 0,
                      sak50: editSale.sak50,
                      amountRp: int.tryParse(amtCtrl.text) ?? 0,
                      notes: noteCtrl.text.trim(),
                    );
                  } else {
                    widget.store.addSale(
                      customerName: custCtrl.text.trim(),
                      type: type,
                      sak25: double.tryParse(sak25Ctrl.text) ?? 0,
                      sak50: 0,
                      amountRp: int.tryParse(amtCtrl.text) ?? 0,
                      notes: noteCtrl.text.trim(),
                    );
                  }
                  Navigator.pop(ctx);
                },
                child: Text(isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi Kas'),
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
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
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

  void _openLotoSheet() {
    String shift = 'Shift 1';
    String machineCode = 'AGR-LET180B';
    bool lotoVerified = true;
    bool magnetCleaned = true;
    bool screenIntact = true;
    bool apdComplete = true;
    bool singlePelletRuleOk = true;
    bool emergencyStopTested = true;
    final noteCtrl = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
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
                    const Icon(Icons.health_and_safety_rounded, color: MartenTheme.forest),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text('Checklist LOTO & Safety Shift (WO-10)', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: shift,
                        decoration: const InputDecoration(labelText: 'Shift'),
                        items: const [
                          DropdownMenuItem(value: 'Shift 1', child: Text('Shift 1 (Pagi)')),
                          DropdownMenuItem(value: 'Shift 2', child: Text('Shift 2 (Siang)')),
                        ],
                        onChanged: (v) => setModalState(() => shift = v ?? 'Shift 1'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: machineCode,
                        decoration: const InputDecoration(labelText: 'Mesin'),
                        items: const [
                          DropdownMenuItem(value: 'AGR-LET180B', child: Text('LET180B')),
                          DropdownMenuItem(value: 'AGR-LET160B', child: Text('LET160B')),
                          DropdownMenuItem(value: 'AGR-MVT100', child: Text('MVT100')),
                        ],
                        onChanged: (v) => setModalState(() => machineCode = v ?? 'AGR-LET180B'),
                      ),
                    ),
                  ],
                ),
                SwitchListTile(dense: true, title: const Text('LOTO Terverifikasi'), value: lotoVerified, onChanged: (v) => setModalState(() => lotoVerified = v)),
                SwitchListTile(dense: true, title: const Text('Magnet & Hopper Bersih'), value: magnetCleaned, onChanged: (v) => setModalState(() => magnetCleaned = v)),
                SwitchListTile(dense: true, title: const Text('Saringan & Die Utuh'), value: screenIntact, onChanged: (v) => setModalState(() => screenIntact = v)),
                SwitchListTile(dense: true, title: const Text('APD Operator Lengkap'), value: apdComplete, onChanged: (v) => setModalState(() => apdComplete = v)),
                SwitchListTile(dense: true, title: const Text('Aturan 1 Mesin Pelet (PLN 7,7 kVA)'), value: singlePelletRuleOk, onChanged: (v) => setModalState(() => singlePelletRuleOk = v)),
                SwitchListTile(dense: true, title: const Text('Tombol Emergency Stop Diuji'), value: emergencyStopTested, onChanged: (v) => setModalState(() => emergencyStopTested = v)),
                TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan K3 Shift')),
                const SizedBox(height: 12),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest, padding: const EdgeInsets.symmetric(vertical: 13)),
                  onPressed: () async {
                    await widget.store.addLotoChecklist(
                      shift: shift,
                      machineCode: machineCode,
                      lotoVerified: lotoVerified,
                      magnetCleaned: magnetCleaned,
                      screenIntact: screenIntact,
                      apdComplete: apdComplete,
                      singlePelletRuleOk: singlePelletRuleOk,
                      emergencyStopTested: emergencyStopTested,
                      notes: noteCtrl.text,
                    );
                    if (!ctx.mounted) return;
                    Navigator.pop(ctx);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Checklist LOTO Shift tersimpan (offline-ready).'), backgroundColor: MartenTheme.forest),
                    );
                  },
                  child: const Text('Simpan Checklist LOTO'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openTduSoakSheet() {
    String pelletType = 'Tepung Ikan + Lignobond';
    final minCtrl = TextEditingController(text: '14.5');
    final noteCtrl = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final mins = double.tryParse(minCtrl.text) ?? 0;
          final failed = mins > 0 && mins < 5.0;
          return Padding(
            padding: EdgeInsets.fromLTRB(18, 16, 18, MediaQuery.of(ctx).viewInsets.bottom + 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Icon(Icons.science_rounded, color: MartenTheme.forest),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text('Uji Rendam TDU Pelet (P0)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: pelletType,
                  decoration: const InputDecoration(labelText: 'Tipe Pelet'),
                  items: const [
                    DropdownMenuItem(value: 'Tepung Ikan + Lignobond', child: Text('Tepung Ikan + Lignobond')),
                    DropdownMenuItem(value: 'Pelet Tanpa Perekat', child: Text('Pelet Tanpa Perekat')),
                    DropdownMenuItem(value: 'Pelet Komersial Pabrikan', child: Text('Pelet Komersial Pabrikan')),
                  ],
                  onChanged: (v) => setModalState(() => pelletType = v ?? 'Tepung Ikan + Lignobond'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: minCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'Waktu Hancur di Air (menit)'),
                  onChanged: (_) => setModalState(() {}),
                ),
                if (failed) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(color: MartenTheme.dangerBg, borderRadius: BorderRadius.circular(10)),
                    child: const Text(
                      '⚠ GAGAL (<5 menit): Uji ditandai GAGAL dan dikecualikan dari rata-rata stabilitas air.',
                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: MartenTheme.danger),
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Catatan Pengamatan')),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest, padding: const EdgeInsets.symmetric(vertical: 13)),
                  onPressed: () async {
                    final val = double.tryParse(minCtrl.text) ?? 0;
                    if (val <= 0) return;
                    await widget.store.addTduSoakTest(
                      pelletType: pelletType,
                      soakMinutes: val,
                      notes: noteCtrl.text,
                    );
                    if (!ctx.mounted) return;
                    Navigator.pop(ctx);
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Uji Rendam TDU ($val mnt) dicatat!'), backgroundColor: MartenTheme.forest),
                    );
                  },
                  child: const Text('Simpan Uji Rendam TDU'),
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
    final store = widget.store;
    final subtabs = store.allowedOpsSubtabs;
    final visibleSales = store.sales
        .asMap()
        .entries
        .where(
          (e) =>
              store.canSeeCashExpenses ||
              (e.value.credit == 0 && e.value.type != 'Ongkir' && e.value.type != 'Operasional'),
        )
        .toList();

    return DefaultTabController(
      key: ValueKey(subtabs.join(',')),
      length: subtabs.length,
      child: Column(
        children: [
          Container(
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.85),
              border: const Border(bottom: BorderSide(color: MartenTheme.border)),
            ),
            child: TabBar(
              isScrollable: true,
              tabAlignment: TabAlignment.start,
              labelColor: MartenTheme.forest,
              indicatorColor: MartenTheme.forest,
              tabs: [
                if (subtabs.contains('sales')) const Tab(text: 'Penjualan'),
                if (subtabs.contains('pln')) const Tab(text: 'Mesin & PLN'),
                if (subtabs.contains('tasks')) const Tab(text: '4W1H & Sync'),
                if (subtabs.contains('stes')) const Tab(text: 'Dokumen STES'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                if (subtabs.contains('sales'))
                  // Tab 1: Sales & Cash Ledger
                  ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Container(
                        decoration: MartenTheme.glassCardDecoration(),
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  store.canSeeCashExpenses ? 'Saldo Kas Penjualan' : 'Order & Sampel Pelanggan',
                                  style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                                ),
                                Text(
                                  store.canSeeCashExpenses
                                      ? formatRupiah(store.totalCashBalance)
                                      : '${visibleSales.length} transaksi aktif',
                                  style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: MartenTheme.ok),
                                ),
                              ],
                            ),
                            if (store.canRecordSales)
                              FilledButton.icon(
                                style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                                onPressed: () => _openSaleSheet(),
                                icon: const Icon(Icons.add, size: 16),
                                label: const Text('Catat'),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                      ...visibleSales.map(
                        (entry) {
                          final idx = entry.key;
                          final s = entry.value;
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Container(
                              decoration: MartenTheme.glassCardDecoration(),
                              child: ListTile(
                                contentPadding: const EdgeInsets.fromLTRB(14, 4, 4, 4),
                                title: Text(s.customerName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                                subtitle: Text('${s.date} · ${s.type} · ${s.notes}', style: const TextStyle(fontSize: 11.5)),
                                trailing: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      s.debit > 0
                                          ? '+${formatRupiah(s.debit)}'
                                          : (s.credit > 0 ? '-${formatRupiah(s.credit)}' : 'Sampel'),
                                      style: TextStyle(
                                        fontFamily: 'monospace',
                                        fontWeight: FontWeight.w800,
                                        fontSize: 12,
                                        color: s.debit > 0
                                            ? MartenTheme.ok
                                            : (s.credit > 0 ? MartenTheme.danger : MartenTheme.inkMuted),
                                      ),
                                    ),
                                    if (store.canRecordSales)
                                      PopupMenuButton<String>(
                                        icon: const Icon(Icons.more_vert_rounded, size: 19, color: MartenTheme.inkMuted),
                                        onSelected: (action) {
                                          if (action == 'edit') {
                                            _openSaleSheet(editIndex: idx, editSale: s);
                                          } else if (action == 'delete') {
                                            widget.store.deleteSale(idx);
                                          }
                                        },
                                        itemBuilder: (_) => [
                                          const PopupMenuItem(
                                            value: 'edit',
                                            child: Row(
                                              children: [
                                                Icon(Icons.edit_note_rounded, size: 18, color: MartenTheme.forest),
                                                SizedBox(width: 8),
                                                Text('Edit Transaksi', style: TextStyle(fontSize: 13)),
                                              ],
                                            ),
                                          ),
                                          if (store.canSeeCashExpenses) ...const [
                                            PopupMenuDivider(),
                                            PopupMenuItem(
                                              value: 'delete',
                                              child: Row(
                                                children: [
                                                  Icon(Icons.delete_outline_rounded, size: 18, color: MartenTheme.danger),
                                                  SizedBox(width: 8),
                                                  Text('Hapus', style: TextStyle(fontSize: 13, color: MartenTheme.danger)),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ],
                                      )
                                    else
                                      const SizedBox(width: 10),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ],
                  ),

                if (subtabs.contains('pln'))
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
                    Container(
                      decoration: MartenTheme.glassCardDecoration(),
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Inspeksi Cepat K3 & Uji Pelet (Offline-First)',
                            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'LOTO Shift tercatat: ${store.lotoChecklists.length} · Uji Rendam TDU: ${store.tduSoakLogs.length}',
                            style: const TextStyle(fontSize: 11.5, color: MartenTheme.inkMuted),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: FilledButton.icon(
                                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                                  onPressed: _openLotoSheet,
                                  icon: const Icon(Icons.health_and_safety_rounded, size: 16),
                                  label: const Text('LOTO Shift', style: TextStyle(fontSize: 12)),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: OutlinedButton.icon(
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: MartenTheme.forest,
                                    side: const BorderSide(color: MartenTheme.border),
                                  ),
                                  onPressed: _openTduSoakSheet,
                                  icon: const Icon(Icons.science_rounded, size: 16),
                                  label: const Text('TDU Rendam', style: TextStyle(fontSize: 12)),
                                ),
                              ),
                            ],
                          ),
                        ],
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
                    ...store.outages.asMap().entries.map(
                      (entry) {
                        final idx = entry.key;
                        final o = entry.value;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Container(
                            decoration: MartenTheme.glassCardDecoration(),
                            child: ListTile(
                              contentPadding: const EdgeInsets.fromLTRB(14, 4, 4, 4),
                              leading: const Icon(Icons.flash_off_rounded, color: MartenTheme.amber),
                              title: Text('${o.date} (${o.durationMinutes} menit)', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                              subtitle: Text('${o.machines} — ${o.notes}', style: const TextStyle(fontSize: 12)),
                              trailing: PopupMenuButton<String>(
                                icon: const Icon(Icons.more_vert_rounded, size: 19, color: MartenTheme.inkMuted),
                                onSelected: (action) {
                                  if (action == 'delete') widget.store.deleteOutage(idx);
                                },
                                itemBuilder: (_) => const [
                                  PopupMenuItem(
                                    value: 'delete',
                                    child: Row(
                                      children: [
                                        Icon(Icons.delete_outline_rounded, size: 18, color: MartenTheme.danger),
                                        SizedBox(width: 8),
                                        Text('Hapus Log Padam', style: TextStyle(fontSize: 13, color: MartenTheme.danger)),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),

                if (subtabs.contains('tasks'))
                  // Tab 3: 4W1H Tasks, GDrive Connector & Server Sync Settings
                  ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Container(
                      decoration: MartenTheme.glassCardDecoration(),
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Konektor Server Cloud & Antrean Offline-First', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                          const SizedBox(height: 4),
                          Text(store.syncStatus, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
                          const SizedBox(height: 6),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                            decoration: BoxDecoration(
                              color: store.pendingQueue.isEmpty ? MartenTheme.okBg : MartenTheme.warnBg,
                              borderRadius: BorderRadius.circular(9),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  store.pendingQueue.isEmpty ? Icons.cloud_done_rounded : Icons.outbox_rounded,
                                  size: 16,
                                  color: store.pendingQueue.isEmpty ? MartenTheme.ok : MartenTheme.warn,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    store.pendingQueue.isEmpty
                                        ? 'Antrean Offline bersih — semua transaksi lokal tersinkron.'
                                        : 'Antrean Offline: ${store.pendingQueue.length} transaksi menunggu terkirim ke server.',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: store.pendingQueue.isEmpty ? MartenTheme.ok : MartenTheme.warn,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (store.pendingQueue.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            ...store.pendingQueue.take(3).map(
                                  (op) => Padding(
                                    padding: const EdgeInsets.only(bottom: 3),
                                    child: Text(
                                      '• [${op.method}] ${op.label}',
                                      style: const TextStyle(fontSize: 11, fontFamily: 'monospace', color: MartenTheme.inkMuted),
                                    ),
                                  ),
                                ),
                          ],
                          const SizedBox(height: 6),
                          Text(
                            'Folder GDrive: 03_Pabrik_Pakan (${store.gdriveFolderId.substring(0, 12)}…)',
                            style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: MartenTheme.forest),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _urlCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Alamat Server API (Cloud / LAN)',
                              hintText: 'https://kpg.saprapor.com',
                            ),
                          ),
                          const SizedBox(height: 6),
                          Align(
                            alignment: Alignment.centerLeft,
                            child: ActionChip(
                              avatar: const Icon(Icons.public_rounded, size: 15, color: MartenTheme.forest),
                              label: const Text('Gunakan Server Publik kpg.saprapor.com', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600)),
                              onPressed: () => setState(() => _urlCtrl.text = 'https://kpg.saprapor.com'),
                            ),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: MartenTheme.forest.withValues(alpha: 0.06),
                              borderRadius: BorderRadius.circular(11),
                              border: Border.all(color: MartenTheme.forest.withValues(alpha: 0.18)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.person_pin_rounded, size: 20, color: MartenTheme.forest),
                                const SizedBox(width: 9),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'Akun Aktif: ${store.activeOperator} (@${store.authUsername})',
                                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: MartenTheme.ink),
                                      ),
                                      if (store.activeTitle.isNotEmpty)
                                        Text(
                                          store.activeTitle,
                                          style: const TextStyle(fontSize: 11, color: MartenTheme.inkMuted),
                                        ),
                                    ],
                                  ),
                                ),
                                TextButton.icon(
                                  onPressed: () => store.logout(),
                                  icon: const Icon(Icons.swap_horiz_rounded, size: 16, color: MartenTheme.danger),
                                  label: const Text(
                                    'Ganti Akun',
                                    style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: MartenTheme.danger),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: FilledButton.icon(
                                  style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                                  onPressed: () async {
                                    final messenger = ScaffoldMessenger.of(context);
                                    await store.updateSettings(newUrl: _urlCtrl.text);
                                    final ok = await store.syncWithServer();
                                    messenger.showSnackBar(
                                      SnackBar(
                                        content: Text(
                                          ok
                                              ? 'Sinkronisasi server & kirim antrean offline berhasil!'
                                              : 'Mode Offline aktif — ${store.pendingQueue.length} data tetap aman di antrean.',
                                        ),
                                        backgroundColor: ok ? MartenTheme.ok : MartenTheme.amber,
                                      ),
                                    );
                                  },
                                  icon: const Icon(Icons.sync_rounded, size: 16),
                                  label: Text(
                                    store.pendingQueue.isEmpty ? 'Sync Server' : 'Kirim (${store.pendingQueue.length})',
                                    style: const TextStyle(fontSize: 12.5),
                                  ),
                                ),
                              ),
                              if (store.canTriggerSheetsSync) ...[
                                const SizedBox(width: 8),
                                Expanded(
                                  child: FilledButton.icon(
                                    style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber),
                                    onPressed: () async {
                                      final messenger = ScaffoldMessenger.of(context);
                                      await store.updateSettings(newUrl: _urlCtrl.text);
                                      final msg = await store.triggerGoogleSheetsSyncViaServer();
                                      messenger.showSnackBar(
                                        SnackBar(content: Text(msg), backgroundColor: MartenTheme.forest),
                                      );
                                    },
                                    icon: const Icon(Icons.cloud_download_rounded, size: 16),
                                    label: const Text('Sync 3 Sheets', style: TextStyle(fontSize: 12.5)),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text('Checklist Tugas 4W1H (Ketuk status atau ⋮)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                    const SizedBox(height: 8),
                    ...store.tasks.map((t) {
                      final done = t.status == 'Selesai';
                      final proc = t.status == 'Proses';
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Container(
                          decoration: MartenTheme.glassCardDecoration(),
                          child: ListTile(
                            contentPadding: const EdgeInsets.fromLTRB(14, 4, 4, 4),
                            onTap: () => store.cycleTaskStatus(t.id),
                            title: Text('#${t.taskNo} ${t.whatTask}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            subtitle: Text('${t.phase} · PJ: ${t.whoPj} / ${t.whoExecutor} · Target: ${t.whenEnd}', style: const TextStyle(fontSize: 11.5)),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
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
                                PopupMenuButton<String>(
                                  icon: const Icon(Icons.more_vert_rounded, size: 19, color: MartenTheme.inkMuted),
                                  onSelected: (action) {
                                    if (action == 'cycle') store.cycleTaskStatus(t.id);
                                    if (action == 'delete') store.deleteTask(t.id);
                                  },
                                  itemBuilder: (_) => [
                                    const PopupMenuItem(
                                      value: 'cycle',
                                      child: Row(
                                        children: [
                                          Icon(Icons.check_circle_outline_rounded, size: 18, color: MartenTheme.forest),
                                          SizedBox(width: 8),
                                          Text('Ubah Status', style: TextStyle(fontSize: 13)),
                                        ],
                                      ),
                                    ),
                                    if (store.canVerifyProduction) ...const [
                                      PopupMenuDivider(),
                                      PopupMenuItem(
                                        value: 'delete',
                                        child: Row(
                                          children: [
                                            Icon(Icons.delete_outline_rounded, size: 18, color: MartenTheme.danger),
                                            SizedBox(width: 8),
                                            Text('Hapus Tugas', style: TextStyle(fontSize: 13, color: MartenTheme.danger)),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                  ],
                ),

                if (subtabs.contains('stes'))
                  // Tab 4: Dokumen STES (Blueprint Disertasi SE & Useful Knowledge Joel Mokyr)
                  ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Card(
                        color: MartenTheme.forest,
                        child: Padding(
                          padding: const EdgeInsets.all(15),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'LIVING DOCUMENT STES · v1.9.0',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.0,
                                color: Color(0xFFFFD799),
                              ),
                            ),
                            const SizedBox(height: 5),
                            const Text(
                              'Sains, Teknologi, Entrepreneurship & Sosial — MARTEN PT KPG',
                              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.white),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Tersinkronisasi live: ${store.batches.length} batch sampel lokal (${store.baseOutputSak50.toStringAsFixed(1)} sak @50kg total · yield ${store.validYieldPct.toStringAsFixed(1)}%), kas ${formatRupiah(store.totalCashBalance)}, katalog ${store.machineCatalog.length} mesin, PLN ${store.plnPowerVa} VA (${store.totalOutageHours} jam padam).',
                              style: const TextStyle(fontSize: 12, color: Color(0xFFE0ECE5), height: 1.45),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'DOKUMEN 1: Blueprint Software Engineering (Disertasi)',
                              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: MartenTheme.forest),
                            ),
                            SizedBox(height: 6),
                            Text(
                              '• Metodologi: Design Science Research (Hevner et al., 2004) & evaluasi ISO/IEC 25010.\n'
                              '• Arsitektur C4: React 18 SPA + Flutter 3.50 Offline-First + Node.js 22 Express + SQLite WAL (16 tabel) + Konektor GDrive/GSheets 4-tier.\n'
                              '• Engine Formulasi Deterministik: Sistem 2 persamaan linier 2 variabel (kesetimbangan massa & target ME 3.100 kkal/kg) untuk Starter, Grower, dan Finisher.\n'
                              '• Keamanan K3: State Machine HTTP 423 Locked saat Emergency Stop aktif + verifikasi operator bersertifikat.\n'
                              '• Diagram vektor lengkap (6 diagram SVG) & ekspor Markdown/PDF tersedia di portal Web menu Dokumen STES.',
                              style: TextStyle(fontSize: 12, height: 1.5, color: MartenTheme.ink),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'DOKUMEN 2: STES & Useful Knowledge (Joel Mokyr — Nobel Ekonomi 2025)',
                              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: MartenTheme.amber),
                            ),
                            SizedBox(height: 6),
                            Text(
                              'Mengoperasionalkan kerangka Useful Knowledge Joel Mokyr (Penerima Nobel Ekonomi 2025): pertumbuhan ekonomi berkelanjutan terhindar dari diminishing returns ketika Ω-knowledge (sains nutrisi NRC 2012, termodinamika gelatinisasi pati 70°C, kelistrikan 3-fasa) berko-evolusi dengan λ-knowledge (SOP Mixing Air Panas 600 ml/kg, pelleting 4-roller LET180B, manajemen stok lead-time kapal 25 hari, pemberdayaan SDM lokal Papua & sertifikasi K3, serta unit economics GPM ~41,8%).',
                              style: TextStyle(fontSize: 12, height: 1.5, color: MartenTheme.ink),
                            ),
                            SizedBox(height: 8),
                            Text(
                              '4 Pilar STES MARTEN PT KPG:\n'
                              '1. Sains (Ω): Nutrisi babi NRC 2012, CP/ME/Lys SID, stabilitas kadar air <14%.\n'
                              '2. Teknologi (λ): Alur S0–S6, Hammer Mill HMR90, Mixer MVT100, Pellet LET180B/160B, upgrade PLN 7,7 → 23 kVA.\n'
                              '3. Entrepreneurship: HPP bahan Rp 5.818/kg vs harga jual Rp 10.000/kg, skema agen & PR berjenjang.\n'
                              '4. Sosial: Pelatihan operator bersertifikat (Gabriel, Pit), magang aman (Jerry), & ketahanan pakan ternak Nabire, Papua Tengah.',
                              style: TextStyle(fontSize: 12, height: 1.5, color: MartenTheme.inkMuted),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'Rujukan Utama Useful Knowledge (Mokyr, 2025)',
                              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                            ),
                            SizedBox(height: 6),
                            Text(
                              '[1] Mokyr Working Paper (down.aefweb.net/WorkingPapers/w672.pdf)\n'
                              '[2] Nobel Prize Economic Sciences 2025 Popular Info (nobelprize.org)\n'
                              '[3] Official Nobel Prize Announcement 2025 (x.com/NobelPrize)\n'
                              '[4] Fordham Institute: Useful Knowledge & Truth-Seeking\n'
                              '[5] Lecture Video: Useful Knowledge Framework (YouTube)',
                              style: TextStyle(fontSize: 11.5, height: 1.5, color: MartenTheme.inkMuted),
                            ),
                          ],
                        ),
                      ),
                    ),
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

