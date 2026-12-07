import 'package:material_ui/material_ui.dart';

class MartenTheme {
  // Modern Glass + AdminLTE v4 Executive Palette
  static const Color forestDeep = Color(0xFF0E261E);
  static const Color forest = Color(0xFF143A2C);
  static const Color forestMid = Color(0xFF1F5440);
  static const Color forestSoft = Color(0xFFE2F2EC);
  static const Color amber = Color(0xFFD97706);
  static const Color amberSoft = Color(0xFFFEF3C7);
  static const Color canvas = Color(0xFFEEF3F1);
  static const Color canvasBottom = Color(0xFFF6F4EE);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color glassSurface = Color(0xDDFFFFFF);
  static const Color border = Color(0xFFD9E3DF);
  static const Color ink = Color(0xFF13221D);
  static const Color inkMuted = Color(0xFF5A6D65);
  static const Color ok = Color(0xFF15803D);
  static const Color okBg = Color(0xFFDCFCE7);
  static const Color warn = Color(0xFFB45309);
  static const Color warnBg = Color(0xFFFEF3C7);
  static const Color danger = Color(0xFFDC2626);
  static const Color dangerBg = Color(0xFFFEE2E2);
  static const Color info = Color(0xFF0369A1);
  static const Color infoBg = Color(0xFFE0F2FE);

  static BoxDecoration glassCardDecoration({Color? accentTop, double radius = 16}) {
    return BoxDecoration(
      color: glassSurface,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: Colors.white.withValues(alpha: 0.85), width: 1.2),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF0F2C22).withValues(alpha: 0.06),
          blurRadius: 18,
          offset: const Offset(0, 6),
        ),
        BoxShadow(
          color: const Color(0xFF0F2C22).withValues(alpha: 0.03),
          blurRadius: 4,
          offset: const Offset(0, 1),
        ),
      ],
    );
  }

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
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontSize: 16.5,
          fontWeight: FontWeight.w800,
          color: Colors.white,
          letterSpacing: -0.3,
        ),
      ),
      cardTheme: CardThemeData(
        color: glassSurface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: border, width: 1),
        ),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: surface,
        elevation: 8,
        shadowColor: const Color(0xFF0E261E).withValues(alpha: 0.16),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF8FAF9),
        contentPadding: const EdgeInsets.symmetric(horizontal: 13, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: forest, width: 1.8),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: 66,
        indicatorColor: forestSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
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
