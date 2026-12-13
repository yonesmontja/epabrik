import 'dart:async';
import 'package:material_ui/material_ui.dart';
import '../services/formula_engine.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class MixingScreen extends StatefulWidget {
  final MartenStore store;
  final VoidCallback onSendToProduction;

  const MixingScreen({
    super.key,
    required this.store,
    required this.onSendToProduction,
  });

  @override
  State<MixingScreen> createState() => _MixingScreenState();
}

class _MixingScreenState extends State<MixingScreen> {
  String _scenario = 'B';
  String _variant = 'Grower';
  String _mode = 'ingredient';
  String _anchorCode = 'JAGUNG';
  bool _useSopLignobond = true;
  final TextEditingController _kgCtrl = TextEditingController(text: '40');

  // Interactive 6-step SOP & 15-min Conditioning Timer
  final Set<int> _doneSteps = {};
  int _timerSeconds = 15 * 60;
  Timer? _timer;
  bool _timerRunning = false;

  static const _sopSteps = [
    ('1. Mixer Kering (5–10 mnt)', 'Campur jagung, dedak, tepung ikan, Mineral-10, Pigmix & Lignobond bubuk kering di mixer AGR-MVT100.'),
    ('2. Air Panas 85–95°C', 'Siapkan air mendidih 15–18% bobot bahan (7,5–9 L per 50 kg). JANGAN larutkan Lignobond di air.'),
    ('3. Aduk Basah Cepat', 'Tuang bahan kering ke bak; siram air panas bertahap sambil aduk cepat pakai sekop agar gelatinisasi merata.'),
    ('4. Cek Moisture Adonan', 'Target Seed Moisture Meter 26%–30% (hangat & kalis, bukan 42%).'),
    ('5. Pemeraman 15–20 Menit', 'Tutup rapat adonan memakai terpal/plastik agar pati jagung matang & Lignobond aktif maksimal.'),
    ('6. Cetak & Jemur Green House', 'Cetak pelet, jemur hingga kadar air 10%–11% (batas jual ≤14%), dinginkan sebelum dikemas.'),
  ];

  @override
  void dispose() {
    _timer?.cancel();
    _kgCtrl.dispose();
    super.dispose();
  }

  void _toggleTimer() {
    if (_timerRunning) {
      _timer?.cancel();
      setState(() => _timerRunning = false);
      return;
    }
    setState(() => _timerRunning = true);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_timerSeconds <= 1) {
        t.cancel();
        setState(() {
          _timerSeconds = 0;
          _timerRunning = false;
        });
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Pemeraman selesai! Adonan siap masuk mesin pelet.'),
              backgroundColor: MartenTheme.ok,
            ),
          );
        }
      } else {
        setState(() => _timerSeconds -= 1);
      }
    });
  }

  void _resetTimer(int minutes) {
    _timer?.cancel();
    setState(() {
      _timerRunning = false;
      _timerSeconds = minutes * 60;
    });
  }

  @override
  Widget build(BuildContext context) {
    final formulas = MartenFormulaEngine.solveAll(scenario: _scenario);
    final activeFormula = formulas[_variant] ?? formulas['Grower']!;
    final inputVal = double.tryParse(_kgCtrl.text.replaceAll(',', '.')) ?? 40.0;
    final mix = MartenFormulaEngine.calculateMix(
      formula: activeFormula,
      inputKg: inputVal,
      mode: _mode,
      anchorCode: _anchorCode,
      useHotWaterSopLignobond: _useSopLignobond,
    );

    final mins = (_timerSeconds ~/ 60).toString().padLeft(2, '0');
    final secs = (_timerSeconds % 60).toString().padLeft(2, '0');

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Calculator Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Kalkulator Mixing & Solver ME v9.1',
                  style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 4),
                Text(
                  widget.store.canSeeHppGpm
                      ? 'CP ${activeFormula.cpPct}% · ME ${activeFormula.meKcal} kkal/kg · HPP ${formatRupiah(activeFormula.hppBahanKg)}/kg · GPM ${activeFormula.gpmPct}%'
                      : 'CP ${activeFormula.cpPct}% · ME ${activeFormula.meKcal} kkal/kg · Target Nutrisi NRC 2012',
                  style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _variant,
                        decoration: const InputDecoration(labelText: 'Varian'),
                        items: const [
                          DropdownMenuItem(value: 'Starter', child: Text('Starter (F-101)')),
                          DropdownMenuItem(value: 'Grower', child: Text('Grower (F-102)')),
                          DropdownMenuItem(value: 'Finisher', child: Text('Finisher (F-103)')),
                          DropdownMenuItem(value: 'Lapangan', child: Text('Lapangan')),
                        ],
                        onChanged: (v) => setState(() => _variant = v ?? 'Grower'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _scenario,
                        decoration: const InputDecoration(labelText: 'Skenario'),
                        items: const [
                          DropdownMenuItem(value: 'B', child: Text('B (Tanpa Minyak)')),
                          DropdownMenuItem(value: 'A', child: Text('A (+Minyak 2,6%)')),
                        ],
                        onChanged: (v) => setState(() => _scenario = v ?? 'B'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _mode,
                        decoration: const InputDecoration(labelText: 'Mode Hitung'),
                        items: const [
                          DropdownMenuItem(value: 'ingredient', child: Text('1 Bahan Acuan')),
                          DropdownMenuItem(value: 'total', child: Text('Total Batch (kg)')),
                        ],
                        onChanged: (v) => setState(() => _mode = v ?? 'ingredient'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _kgCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: InputDecoration(
                          labelText: _mode == 'ingredient' ? 'Berat Bahan (kg)' : 'Target Batch (kg)',
                        ),
                        onChanged: (_) => setState(() {}),
                      ),
                    ),
                  ],
                ),
                if (_mode == 'ingredient') ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _anchorCode,
                    decoration: const InputDecoration(labelText: 'Bahan Acuan Diketahui'),
                    items: const [
                      DropdownMenuItem(value: 'JAGUNG', child: Text('Jagung Kuning')),
                      DropdownMenuItem(value: 'DEDAK_CUSTOM', child: Text('Dedak Custom (92:8)')),
                      DropdownMenuItem(value: 'TEPUNG_IKAN', child: Text('Tepung Ikan Banyuwangi')),
                    ],
                    onChanged: (v) => setState(() => _anchorCode = v ?? 'JAGUNG'),
                  ),
                ],
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Dosis Lignobond SOP Air Panas (0,20%)', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                  subtitle: const Text('100 g per 50 kg pakan, dicampur kering di mixer', style: TextStyle(fontSize: 11.5)),
                  value: _useSopLignobond,
                  activeThumbColor: MartenTheme.forest,
                  onChanged: (v) => setState(() => _useSopLignobond = v),
                ),
                const Divider(),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    Chip(
                      label: Text('Total: ${mix.totalBatchKg} kg', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                      backgroundColor: MartenTheme.forestSoft,
                    ),
                    Chip(
                      label: Text(
                        mix.fitsMixer ? 'Mixer 100kg: OK' : 'Bagi ${((mix.totalBatchKg) / 100).ceil()} adukan',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                          color: mix.fitsMixer ? MartenTheme.ok : MartenTheme.danger,
                        ),
                      ),
                      backgroundColor: mix.fitsMixer ? MartenTheme.okBg : MartenTheme.dangerBg,
                    ),
                    Chip(
                      label: Text('Est: ${mix.expectedSak25} sak 25kg', style: const TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                ...mix.items.map(
                  (item) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 5),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(item.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                              if (item.code == 'DEDAK_CUSTOM')
                                Text(
                                  'Bekatul ${mix.bekatulKg} kg + Sekam ${mix.sekamKg} kg',
                                  style: const TextStyle(fontSize: 11, color: MartenTheme.inkMuted),
                                ),
                            ],
                          ),
                        ),
                        Text(
                          item.kg < 1 ? '${item.kg.toStringAsFixed(2)} kg (${item.grams} g)' : '${item.kg.toStringAsFixed(2)} kg',
                          style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.w800, fontSize: 13),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: MartenTheme.amberSoft,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.local_fire_department_rounded, color: MartenTheme.amber),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Air Panas 85–95°C: ${mix.hotWaterMinL} – ${mix.hotWaterMaxL} Liter · Target Moisture Adonan: 26–30% · Kering: 10–11%',
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: MartenTheme.ink),
                        ),
                      ),
                    ],
                  ),
                ),
                if (widget.store.canInputProduction) ...[
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: MartenTheme.forest,
                        padding: const EdgeInsets.symmetric(vertical: 13),
                      ),
                      onPressed: () {
                        widget.store.pendingMixForProduction = mix;
                        widget.onSendToProduction();
                      },
                      icon: const Icon(Icons.arrow_forward_rounded),
                      label: const Text('Gunakan Takaran ke Log Produksi'),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // Live 15-20 Minute Conditioning Timer
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: MartenTheme.forest,
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'TIMER PEMERAMAN (CONDITIONING TAHAP 5)',
                style: TextStyle(color: Color(0xFFFFD799), fontSize: 11, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '$mins:$secs',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 34,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                  Wrap(
                    spacing: 6,
                    children: [
                      FilledButton(
                        style: FilledButton.styleFrom(backgroundColor: MartenTheme.amber),
                        onPressed: _toggleTimer,
                        child: Text(_timerRunning ? 'Jeda' : 'Mulai'),
                      ),
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white54),
                        ),
                        onPressed: () => _resetTimer(15),
                        child: const Text('15m'),
                      ),
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white54),
                        ),
                        onPressed: () => _resetTimer(20),
                        child: const Text('20m'),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 6-Step Interactive SOP Checklist
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Checklist SOP Pengadukan Basah & Lignobond',
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                ...List.generate(_sopSteps.length, (i) {
                  final step = _sopSteps[i];
                  final checked = _doneSteps.contains(i);
                  return CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    activeColor: MartenTheme.ok,
                    value: checked,
                    onChanged: (v) => setState(() {
                      if (v == true) {
                        _doneSteps.add(i);
                      } else {
                        _doneSteps.remove(i);
                      }
                    }),
                    title: Text(step.$1, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                    subtitle: Text(step.$2, style: const TextStyle(fontSize: 12, color: MartenTheme.inkMuted)),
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
