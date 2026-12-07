import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'services/marten_store.dart';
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

  static const _titles = [
    'MARTEN KPG · Beranda',
    'Mixing & SOP Air Panas',
    'Log Produksi & QC',
    'Gudang & Bahan Baku',
    'Penjualan, PLN & 4W1H',
  ];

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'MARTEN KPG — Manajemen Pabrik Pakan',
      debugShowCheckedModeBanner: false,
      theme: MartenTheme.build(),
      home: AnimatedBuilder(
        animation: _store,
        builder: (context, _) {
          final screens = [
            HomeScreen(
              store: _store,
              onNavigateTab: (i) => setState(() => _selectedIndex = i),
            ),
            MixingScreen(
              store: _store,
              onSendToProduction: () => setState(() => _selectedIndex = 2),
            ),
            ProductionScreen(store: _store),
            StockScreen(store: _store),
            OperationsScreen(store: _store),
          ];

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
                            _titles[_selectedIndex],
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    actions: [
                      Container(
                        margin: const EdgeInsets.only(right: 4),
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(99),
                          border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
                        ),
                        child: Text(
                          _store.activeOperator,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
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
                  Expanded(child: screens[_selectedIndex]),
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
                      selectedIndex: _selectedIndex,
                      onDestinationSelected: (i) => setState(() => _selectedIndex = i),
                      destinations: const [
                        NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard_rounded), label: 'Beranda'),
                        NavigationDestination(icon: Icon(Icons.science_outlined), selectedIcon: Icon(Icons.science_rounded), label: 'Mixing'),
                        NavigationDestination(icon: Icon(Icons.factory_outlined), selectedIcon: Icon(Icons.factory_rounded), label: 'Produksi'),
                        NavigationDestination(icon: Icon(Icons.inventory_2_outlined), selectedIcon: Icon(Icons.inventory_2_rounded), label: 'Stok'),
                        NavigationDestination(icon: Icon(Icons.tune_outlined), selectedIcon: Icon(Icons.tune_rounded), label: 'Operasi'),
                      ],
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
