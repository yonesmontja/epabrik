import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'services/marten_store.dart';
import 'screens/login_screen.dart';
import 'screens/home_screen.dart';
import 'screens/mixing_screen.dart';
import 'screens/production_screen.dart';
import 'screens/stock_screen.dart';
import 'screens/operations_screen.dart';
import 'theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MartenKpgApp());
}

class MartenKpgApp extends StatefulWidget {
  final MartenStore? initialStore;

  const MartenKpgApp({super.key, this.initialStore});

  @override
  State<MartenKpgApp> createState() => _MartenKpgAppState();
}

class _MartenKpgAppState extends State<MartenKpgApp> {
  late final MartenStore _store;
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    _store = widget.initialStore ?? MartenStore();
    _store.initPreferences();
  }

  static const Map<String, String> _tabTitles = {
    'home': 'MARTEN KPG · Beranda',
    'mixing': 'Mixing & SOP Air Panas',
    'production': 'Log Produksi & QC',
    'stock': 'Gudang & Bahan Baku',
    'operations': 'Operasi & Tugas 4W1H',
  };

  void _openAccountSettingsSheet(BuildContext sheetParentContext) {
    bool showPinForm = false;
    bool savingPin = false;
    String? pinFeedback;
    bool pinSuccess = false;
    final currCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();

    showModalBottomSheet(
      context: sheetParentContext,
      isScrollControlled: true,
      backgroundColor: MartenTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final initials = _store.activeOperator.trim().isNotEmpty
              ? _store.activeOperator
                  .trim()
                  .split(RegExp(r'\s+'))
                  .take(2)
                  .map((w) => w.isNotEmpty ? w[0].toUpperCase() : '')
                  .join()
              : 'U';

          return Padding(
            padding: EdgeInsets.fromLTRB(
              18,
              14,
              18,
              MediaQuery.of(ctx).viewInsets.bottom + 24,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: 14),
                      decoration: BoxDecoration(
                        color: MartenTheme.border,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      const Icon(Icons.manage_accounts_rounded, color: MartenTheme.forest),
                      const SizedBox(width: 8),
                      const Expanded(
                        child: Text(
                          'Pengaturan Akun & Profil',
                          style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: MartenTheme.ink),
                        ),
                      ),
                      IconButton(
                        onPressed: () => Navigator.pop(ctx),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),

                  // Profile Card
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [MartenTheme.forestDeep, MartenTheme.forest],
                      ),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 46,
                          height: 46,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: Colors.white.withValues(alpha: 0.3)),
                          ),
                          child: Text(
                            initials,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w900,
                              fontSize: 17,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _store.activeOperator,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '@${_store.authUsername} · ${_store.activeRole.isNotEmpty ? _store.activeRole : 'staf'}',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.8),
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              if (_store.activeTitle.isNotEmpty) ...[
                                const SizedBox(height: 2),
                                Text(
                                  _store.activeTitle,
                                  style: const TextStyle(
                                    color: Color(0xFFFFD799),
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),

                  // Detail badges
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF6F8F7),
                      borderRadius: BorderRadius.circular(13),
                      border: Border.all(color: MartenTheme.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (_store.activeAuthority.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Row(
                              children: [
                                const Icon(Icons.verified_user_outlined, size: 15, color: MartenTheme.forest),
                                const SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    'Wewenang: ${_store.activeAuthority}',
                                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        Row(
                          children: [
                            Icon(
                              _store.activeCertified ? Icons.workspace_premium_rounded : Icons.engineering_outlined,
                              size: 15,
                              color: _store.activeCertified ? MartenTheme.ok : MartenTheme.inkMuted,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                _store.activeCertified
                                    ? 'Operator Mesin Bersertifikat K3'
                                    : 'Status Sertifikasi: Non-Operator / Manajemen',
                                style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Row(
                          children: [
                            const Icon(Icons.dns_outlined, size: 15, color: MartenTheme.inkMuted),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                'Server: ${_store.serverUrl}',
                                style: const TextStyle(fontSize: 11.5, fontFamily: 'monospace', color: MartenTheme.inkMuted),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 12),

                  // Toggle Change PIN section
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: () => setModalState(() {
                      showPinForm = !showPinForm;
                      pinFeedback = null;
                    }),
                    icon: const Icon(Icons.key_rounded, size: 18, color: MartenTheme.forest),
                    label: Text(
                      showPinForm ? 'Tutup Form Ganti PIN / Key' : 'Ganti PIN / Key Akun',
                      style: const TextStyle(fontWeight: FontWeight.w700, color: MartenTheme.forest),
                    ),
                  ),

                  if (showPinForm) ...[
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(13),
                        border: Border.all(color: MartenTheme.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          TextField(
                            controller: currCtrl,
                            obscureText: true,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'PIN Lama'),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            controller: newCtrl,
                            obscureText: true,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'PIN Baru (4–8 digit angka)'),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            controller: confirmCtrl,
                            obscureText: true,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Konfirmasi PIN Baru'),
                          ),
                          if (pinFeedback != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              pinFeedback!,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: pinSuccess ? MartenTheme.ok : MartenTheme.danger,
                              ),
                            ),
                          ],
                          const SizedBox(height: 10),
                          FilledButton(
                            style: FilledButton.styleFrom(backgroundColor: MartenTheme.forest),
                            onPressed: savingPin
                                ? null
                                : () async {
                                    if (newCtrl.text.trim() != confirmCtrl.text.trim()) {
                                      setModalState(() {
                                        pinSuccess = false;
                                        pinFeedback = 'Konfirmasi PIN baru tidak cocok.';
                                      });
                                      return;
                                    }
                                    setModalState(() {
                                      savingPin = true;
                                      pinFeedback = null;
                                    });
                                    final err = await _store.changePin(
                                      currentPin: currCtrl.text,
                                      newPin: newCtrl.text,
                                    );
                                    setModalState(() {
                                      savingPin = false;
                                      if (err == null) {
                                        pinSuccess = true;
                                        pinFeedback = 'PIN berhasil diperbarui!';
                                        currCtrl.clear();
                                        newCtrl.clear();
                                        confirmCtrl.clear();
                                      } else {
                                        pinSuccess = false;
                                        pinFeedback = err;
                                      }
                                    });
                                  },
                            child: Text(savingPin ? 'Menyimpan...' : 'Simpan PIN Baru'),
                          ),
                        ],
                      ),
                    ),
                  ],

                  const SizedBox(height: 10),

                  // Logout / Switch Account Button
                  FilledButton.icon(
                    key: const ValueKey('account_logout_button'),
                    style: FilledButton.styleFrom(
                      backgroundColor: MartenTheme.danger,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: () async {
                      Navigator.pop(ctx);
                      await _store.logout();
                      if (mounted) {
                        setState(() => _selectedIndex = 0);
                      }
                    },
                    icon: const Icon(Icons.logout_rounded, size: 18),
                    label: const Text(
                      'Ganti Akun / Keluar (Logout)',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'MARTEN KPG — Manajemen Pabrik Pakan',
      debugShowCheckedModeBanner: false,
      theme: MartenTheme.build(),
      home: AnimatedBuilder(
        animation: _store,
        builder: (context, _) {
          if (!_store.prefsLoaded) {
            return const Scaffold(
              backgroundColor: MartenTheme.forestDeep,
              body: Center(
                child: CircularProgressIndicator(color: Colors.white),
              ),
            );
          }

          if (!_store.isLoggedIn) {
            return LoginScreen(store: _store);
          }

          final tabIds = _store.allowedTabIds;
          final safeIndex = _selectedIndex.clamp(0, tabIds.length - 1);

          void navigateToTabId(String tabId) {
            final idx = tabIds.indexOf(tabId);
            if (idx >= 0) {
              setState(() => _selectedIndex = idx);
            }
          }

          Widget buildScreenForTab(String id) {
            switch (id) {
              case 'mixing':
                return MixingScreen(
                  store: _store,
                  onSendToProduction: () => navigateToTabId('production'),
                );
              case 'production':
                return ProductionScreen(store: _store);
              case 'stock':
                return StockScreen(store: _store);
              case 'operations':
                return OperationsScreen(store: _store);
              case 'home':
              default:
                return HomeScreen(
                  store: _store,
                  onNavigateTab: navigateToTabId,
                );
            }
          }

          NavigationDestination buildDestinationForTab(String id) {
            switch (id) {
              case 'mixing':
                return const NavigationDestination(
                  icon: Icon(Icons.science_outlined),
                  selectedIcon: Icon(Icons.science_rounded),
                  label: 'Mixing',
                );
              case 'production':
                return const NavigationDestination(
                  icon: Icon(Icons.factory_outlined),
                  selectedIcon: Icon(Icons.factory_rounded),
                  label: 'Produksi',
                );
              case 'stock':
                return const NavigationDestination(
                  icon: Icon(Icons.inventory_2_outlined),
                  selectedIcon: Icon(Icons.inventory_2_rounded),
                  label: 'Stok',
                );
              case 'operations':
                return const NavigationDestination(
                  icon: Icon(Icons.tune_outlined),
                  selectedIcon: Icon(Icons.tune_rounded),
                  label: 'Operasi',
                );
              case 'home':
              default:
                return const NavigationDestination(
                  icon: Icon(Icons.dashboard_outlined),
                  selectedIcon: Icon(Icons.dashboard_rounded),
                  label: 'Beranda',
                );
            }
          }

          final activeTabId = tabIds[safeIndex];
          final activeTitle = _tabTitles[activeTabId] ?? 'MARTEN KPG';

          return Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFFE7F2EE),
                  Color(0xFFF3F6F4),
                  Color(0xFFFBF5EA),
                ],
                stops: [0.0, 0.55, 1.0],
              ),
            ),
            child: Scaffold(
              backgroundColor: Colors.transparent,
              appBar: PreferredSize(
                preferredSize: const Size.fromHeight(60),
                child: Container(
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [MartenTheme.forestDeep, MartenTheme.forest, MartenTheme.forestMid],
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: MartenTheme.forestDeep.withValues(alpha: 0.22),
                        blurRadius: 14,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: AppBar(
                    title: Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          margin: const EdgeInsets.only(right: 8),
                          decoration: BoxDecoration(
                            color: _store.isSynced ? const Color(0xFF4ADE80) : const Color(0xFFFBBF24),
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: (_store.isSynced ? const Color(0xFF4ADE80) : const Color(0xFFFBBF24))
                                    .withValues(alpha: 0.65),
                                blurRadius: 6,
                              ),
                            ],
                          ),
                        ),
                        Expanded(
                          child: Text(
                            activeTitle,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    actions: [
                      Padding(
                        padding: const EdgeInsets.only(right: 4),
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            key: const ValueKey('appbar_user_pill'),
                            borderRadius: BorderRadius.circular(99),
                            onTap: () => _openAccountSettingsSheet(context),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(99),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.24)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.person_rounded, color: Colors.white, size: 14),
                                  const SizedBox(width: 5),
                                  Text(
                                    _store.activeOperator,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(width: 2),
                                  const Icon(Icons.keyboard_arrow_down_rounded, color: Colors.white70, size: 15),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Sinkronisasi Server',
                        onPressed: () async {
                          final ok = await _store.syncWithServer();
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(ok ? 'Data tersinkron dengan server MARTEN!' : 'Mode Offline aktif'),
                              backgroundColor: ok ? MartenTheme.ok : MartenTheme.amber,
                            ),
                          );
                        },
                        icon: Icon(_store.isSynced ? Icons.cloud_done_rounded : Icons.sync_rounded),
                      ),
                    ],
                  ),
                ),
              ),
              body: Column(
                children: [
                  if (_store.emergencyStop)
                    Container(
                      width: double.infinity,
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          colors: [Color(0xFFB91C1C), Color(0xFFDC2626)],
                        ),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      child: const Row(
                        children: [
                          Icon(Icons.warning_amber_rounded, color: Colors.white, size: 18),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'STOP PRODUKSI K3 AKTIF — Input produksi dikunci sampai area dinyatakan aman!',
                              style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ],
                      ),
                    ),
                  Expanded(child: buildScreenForTab(activeTabId)),
                ],
              ),
              bottomNavigationBar: ClipRRect(
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                  child: Container(
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.84),
                      border: Border(
                        top: BorderSide(color: MartenTheme.border.withValues(alpha: 0.9), width: 1),
                      ),
                    ),
                    child: NavigationBar(
                      selectedIndex: safeIndex,
                      onDestinationSelected: (i) => setState(() => _selectedIndex = i),
                      destinations: tabIds.map(buildDestinationForTab).toList(),
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

