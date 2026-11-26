import 'package:material_ui/material_ui.dart';

class MartenTheme {
  static const Color forest = Color(0xFF173B2D);
  static const Color forestMid = Color(0xFF235742);
  static const Color forestSoft = Color(0xFFE7F0EB);
  static const Color amber = Color(0xFFC67A19);
  static const Color amberSoft = Color(0xFFFDF3E2);
  static const Color canvas = Color(0xFFF5F2EB);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color border = Color(0xFFE5DFD3);
  static const Color ink = Color(0xFF1A241F);
  static const Color inkMuted = Color(0xFF64736C);
  static const Color ok = Color(0xFF1F6F4A);
  static const Color okBg = Color(0xFFE6F4EC);
  static const Color warn = Color(0xFFB4690E);
  static const Color warnBg = Color(0xFFFEF4E1);
  static const Color danger = Color(0xFFB43627);
  static const Color dangerBg = Color(0xFFFDECE9);

  static ThemeData build() {
    final scheme = ColorScheme.fromSeed(
      seedColor: forest,
      primary: forest,
      secondary: amber,
      surface: surface,
      error: danger,
      brightness: Brightness.light,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: canvas,
      appBarTheme: const AppBarTheme(
        backgroundColor: forest,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontSize: 17,
          fontWeight: FontWeight.w800,
          color: Colors.white,
          letterSpacing: -0.2,
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: Color(0xFFCFC6B5)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: Color(0xFFCFC6B5)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: forest, width: 1.8),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: forestSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? forest : inkMuted,
          );
        }),
      ),
    );
  }
}

String formatRupiah(num value) {
  final negative = value < 0;
  final rounded = value.abs().round().toString();
  final buf = StringBuffer();
  for (int i = 0; i < rounded.length; i++) {
    final revIdx = rounded.length - i;
    buf.write(rounded[i]);
    if (revIdx > 1 && revIdx % 3 == 1) buf.write('.');
  }
  return '${negative ? "-" : ""}Rp ${buf.toString()}';
}
