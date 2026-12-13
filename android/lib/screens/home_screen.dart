import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class HomeScreen extends StatelessWidget {
  final MartenStore store;
  final void Function(String tabId) onNavigateTab;

  const HomeScreen({
    super.key,
    required this.store,
    required this.onNavigateTab,
  });

  void _showWaReportSheet(BuildContext context) {
    final report = store.generateWhatsAppReport();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(20, 18, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.chat_rounded, color: MartenTheme.forest),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Laporan Sore 17:00 WIT (WhatsApp)',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.pop(ctx),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(14),
              constraints: const BoxConstraints(maxHeight: 300),
              decoration: BoxDecoration(
                color: const Color(0xFFF2F7F3),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFCCE0D2)),
              ),
              child: SingleChildScrollView(
                child: SelectableText(
                  report,
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 12, height: 1.45),
                ),
              ),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: MartenTheme.forest,
                padding: const EdgeInsets.symmetric(vertical: 13),
              ),
              onPressed: () {
                Clipboard.setData(ClipboardData(text: report));
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Laporan Sore 17:00 WIT tersalin — siap tempel di WhatsApp!'),
                    backgroundColor: MartenTheme.forest,
                  ),
                );
              },
              icon: const Icon(Icons.copy_rounded),
              label: const Text('Salin Laporan untuk WhatsApp'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final targetPct = (store.baseOutputSak50 / 170.0).clamp(0.0, 1.0);
    final limiting = store.limitingStock;
    final tasksDone = store.tasks.where((t) => t.status == 'Selesai').length;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Hero Header Card (AdminLTE v4 + Glass Gradient)
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [MartenTheme.forestDeep, MartenTheme.forest, Color(0xFF215A45)],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
            boxShadow: [
              BoxShadow(
                color: MartenTheme.forestDeep.withValues(alpha: 0.24),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: Image.asset(
                      'assets/images/marten_logo.jpg',
                      width: 48,
                      height: 48,
                      fit: BoxFit.cover,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Pabrik Pakan MARTEN',
                          style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w800),
                        ),
                        Text(
                          'PT Kampung Papua Global · Wonorejo, Nabire',
                          style: TextStyle(color: Colors.white.withValues(alpha: 0.78), fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'Target Serah Terima (Min 170 sak @50kg)',
                      style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 12),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '${store.baseOutputSak50.toStringAsFixed(1)} / 170 sak (${(targetPct * 100).round()}%)',
                    style: const TextStyle(color: Color(0xFFFFD799), fontWeight: FontWeight.w800, fontSize: 12.5),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: targetPct,
                  minHeight: 8,
                  backgroundColor: Colors.white.withValues(alpha: 0.2),
                  color: const Color(0xFFF59E0B),
                ),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
                ),
                child: Row(
                  children: [
                    Icon(
                      store.isSynced ? Icons.cloud_done_rounded : Icons.offline_bolt_rounded,
                      size: 15,
                      color: const Color(0xFFFFD799),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        '${store.syncStatus} · ${store.activeOperator}',
                        style: TextStyle(color: Colors.white.withValues(alpha: 0.88), fontSize: 11.5),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (store.pendingQueue.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(
              color: MartenTheme.warnBg,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: MartenTheme.amber.withValues(alpha: 0.45)),
            ),
            child: Row(
              children: [
                const Icon(Icons.outbox_rounded, color: MartenTheme.warn, size: 22),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${store.pendingQueue.length} Antrean Offline Belum Terkirim',
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: MartenTheme.warn),
                      ),
                      const Text(
                        'Data aman di perangkat · Sinkron idempoten otomatis saat server terjangkau.',
                        style: TextStyle(fontSize: 11, color: MartenTheme.inkMuted),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: MartenTheme.amber,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    minimumSize: Size.zero,
                  ),
                  onPressed: () async {
                    final messenger = ScaffoldMessenger.of(context);
                    final ok = await store.syncWithServer();
                    messenger.showSnackBar(
                      SnackBar(
                        content: Text(
                          ok
                              ? 'Antrean offline berhasil dikirim ke server!'
                              : 'Server belum terjangkau — ${store.pendingQueue.length} antrean tetap tersimpan aman.',
                        ),
                        backgroundColor: ok ? MartenTheme.ok : MartenTheme.amber,
                      ),
                    );
                  },
                  child: const Text('Kirim', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),

        // 2x2 KPI Grid
        Row(
          children: [
            Expanded(
              child: _KpiTile(
                label: 'Yield Valid',
                value: '${store.validYieldPct.toStringAsFixed(1)}%',
                sub: 'Alarm < 98%',
                icon: Icons.verified_rounded,
                accent: MartenTheme.ok,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _KpiTile(
                label: 'Stok Pakan Jadi',
                value: '${store.baseFinishedSak25.toStringAsFixed(1)} sak',
                sub: '@25 kg (${(store.baseFinishedSak25 / 2).toStringAsFixed(1)} sak 50kg)',
                icon: Icons.inventory_2_rounded,
                accent: MartenTheme.amber,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: _KpiTile(
                label: 'Kapasitas Stok',
                value: '${limiting.maxFeedSak50} sak',
                sub: 'Pembatas: ${limiting.name}',
                icon: Icons.grain_rounded,
                accent: MartenTheme.forest,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: store.canSeeCashFinancials
                  ? _KpiTile(
                      label: 'Saldo Kas Jual',
                      value: formatRupiah(store.totalCashBalance),
                      sub: '4W1H: $tasksDone/${store.tasks.length} selesai',
                      icon: Icons.account_balance_wallet_rounded,
                      accent: MartenTheme.ok,
                    )
                  : _KpiTile(
                      label: 'Tugas 4W1H',
                      value: '$tasksDone / ${store.tasks.length}',
                      sub: 'Checklist operasional selesai',
                      icon: Icons.task_alt_rounded,
                      accent: MartenTheme.info,
                    ),
            ),
          ],
        ),
        const SizedBox(height: 16),

        // Quick Floor Actions
        const Text(
          'Aksi Cepat Lapangan',
          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 10),
        if (store.canGenerateWaReport || store.canActivateEmergencyStop) ...[
          Row(
            children: [
              if (store.canGenerateWaReport)
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: MartenTheme.amber,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                    ),
                    onPressed: () => _showWaReportSheet(context),
                    icon: const Icon(Icons.chat_rounded, size: 18),
                    label: const Text('Laporan WA 17:00', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                  ),
                ),
              if (store.canGenerateWaReport && store.canActivateEmergencyStop) const SizedBox(width: 10),
              if (store.canActivateEmergencyStop)
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: store.emergencyStop ? MartenTheme.ok : MartenTheme.danger,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                    ),
                    onPressed: () {
                      if (store.emergencyStop && !store.canReleaseEmergencyStop) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Cabut STOP K3 hanya dapat dilakukan oleh PJ Pabrik, Manajer Proyek, Direktur, atau Admin.'),
                            backgroundColor: MartenTheme.danger,
                          ),
                        );
                        return;
                      }
                      store.toggleEmergencyStop();
                    },
                    icon: const Icon(Icons.warning_amber_rounded, size: 18),
                    label: Text(
                      store.emergencyStop ? 'Cabut STOP K3' : 'STOP K3',
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
        ],
        Row(
          children: [
            if (store.canAccessMixing)
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: MartenTheme.forest,
                    side: const BorderSide(color: MartenTheme.border),
                    backgroundColor: MartenTheme.surface,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: () => onNavigateTab('mixing'),
                  icon: const Icon(Icons.calculate_rounded, size: 18),
                  label: const Text('Mixing & SOP', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              )
            else
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: MartenTheme.forest,
                    side: const BorderSide(color: MartenTheme.border),
                    backgroundColor: MartenTheme.surface,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: () => onNavigateTab('stock'),
                  icon: const Icon(Icons.inventory_2_rounded, size: 18),
                  label: const Text('Cek Stok Gudang', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            const SizedBox(width: 10),
            if (store.canAccessProduction && store.canInputProduction)
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: MartenTheme.forest,
                    side: const BorderSide(color: MartenTheme.border),
                    backgroundColor: MartenTheme.surface,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: () => onNavigateTab('production'),
                  icon: const Icon(Icons.add_task_rounded, size: 18),
                  label: const Text('Input Batch', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              )
            else
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: MartenTheme.forest,
                    side: const BorderSide(color: MartenTheme.border),
                    backgroundColor: MartenTheme.surface,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  onPressed: () => onNavigateTab('operations'),
                  icon: const Icon(Icons.tune_rounded, size: 18),
                  label: Text(
                    store.canAccessSales ? 'Penjualan & 4W1H' : 'Tugas 4W1H',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),

        // Stock Coverage Summary Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Cakupan Stok Bahan Baku (Lead Time 25+7 Hr)',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                ...store.stocks.map((item) {
                  final ratio = (item.coverageDays / 180.0).clamp(0.04, 1.0);
                  final color = item.status == 'Kritis'
                      ? MartenTheme.danger
                      : (item.status == 'Pesan Ulang' ? MartenTheme.amber : MartenTheme.forest);
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                item.name,
                                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '${item.currentKg.round()} kg · ${item.coverageDays} hr',
                              style: const TextStyle(fontFamily: 'monospace', fontSize: 12, color: MartenTheme.inkMuted),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(99),
                          child: LinearProgressIndicator(
                            value: ratio,
                            minHeight: 7,
                            backgroundColor: const Color(0xFFE9E4D8),
                            color: color,
                          ),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _KpiTile extends StatelessWidget {
  final String label;
  final String value;
  final String sub;
  final IconData icon;
  final Color accent;

  const _KpiTile({
    required this.label,
    required this.value,
    required this.sub,
    required this.icon,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: MartenTheme.glassCardDecoration(),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(height: 3, color: accent),
          Padding(
            padding: const EdgeInsets.all(13),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        label,
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: MartenTheme.inkMuted),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.all(5),
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(icon, size: 15, color: accent),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  value,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: MartenTheme.ink),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  sub,
                  style: const TextStyle(fontSize: 11, color: MartenTheme.inkMuted),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
