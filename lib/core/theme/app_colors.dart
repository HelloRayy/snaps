import 'package:flutter/material.dart';

class AppColors {
  // Brand Signature: Electric Indigo (#3D38F5) matching src/index.css (WCAG AA 6.86:1 contrast)
  static const Color primary = Color(0xFF3D38F5);
  static const Color primaryDark = Color(0xFF312BD9);
  static const Color primaryPastel = Color(0xFFEEF0FF);
  static const Color pastelPrimary = primaryPastel;
  static const Color primaryBorder = Color(0xFFD8DBFE);
  static const Color primaryRing = Color(0x263D38F5);

  // Gradient Palette (Electric Indigo Spectrum)
  static const Color gradientTop = Color(0xFF534EF7); // Light Indigo Specular
  static const Color gradientMid = Color(0xFF3D38F5); // Brand Primary
  static const Color gradientBottom = Color(0xFF312BD9); // Deep Indigo Base

  // Backward-compatible Aliases
  static const Color gradientIndigo = gradientTop;
  static const Color gradientLavender = gradientMid;
  static const Color gradientSky = gradientBottom;

  // Neutral Canvas & Ink (Standardized Zinc Scale matching taste/snaps)
  static const Color canvas = Colors.white;
  static const Color white = Colors.white;
  static const Color ink = Color(0xFF09090B);
  static const Color slateInk = Color(0xFF334155);
  static const Color muted = Color(0xFF71717A);
  static const Color mutedGray = muted;
  static const Color lightMuted = Color(0xFFA1A1AA);
  static const Color border = Color(0xFFE4E4E7);
  static const Color separator = Color(0xFFF4F4F5);
  static const Color divider = Color(0xFFF4F4F5);
  static const Color selectionBg = Color(0xFFEDEDED);
  static const Color inputBg = Color(0xFFF4F4F5);

  // Status & Highlights
  static const Color success = Color(0xFF10B981);
  static const Color warning = Color(0xFFF59E0B);
  static const Color error = Color(0xFFEF4444);
  static const Color linkBlue = Color(0xFF008BFF);

  // Threads Design Tokens (THREAD-INSPO.md)
  static const Color inkBlack = Color(0xFF000000);
  static const Color paperWhite = Color(0xFFFAFAFA);
  static const Color mistGray = Color(0xFFEFEFEF);
  static const Color cloudGray = Color(0xFFD5D5D5);
  static const Color ashGray = Color(0xFF969696);
  static const Color graphite = Color(0xFF424242);
  static const Color metaBlue = Color(0xFF1D64EC);
  static const Color verifiedBlue = Color(0xFF1D64EC);

  // Gradients
  static const LinearGradient authGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      gradientTop,
      gradientMid,
      gradientBottom,
    ],
  );

  static const LinearGradient headerGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [
      primary,
      gradientMid,
      gradientBottom,
    ],
  );

  // ===========================================================================
  // TELEGRAM SOFT DARK × SNAPS BRAND TOKENS (WCAG AA VERIFIED)
  // ===========================================================================

  /// Canvas / Root soft dark background (--background-color)
  static const Color darkCanvas = Color(0xFF181818);

  /// Card & panel default surface (--surface-color)
  static const Color darkSurface = Color(0xFF212121);

  /// Elevated containers, hover states, modal sheets (--light-filled-secondary)
  static const Color darkSurfaceElevated = Color(0xFF2B2B2B);

  /// Floating popover menus and tooltips
  static const Color darkSurfaceEmphasized = Color(0xFF333333);

  /// Search & text input background on dark surface
  static const Color darkInputBg = Color(0xFF181818);

  /// State hover / highlight touch feedback
  static const Color darkSurfaceHighlight = Color(0x14FFFFFF); // 8% white

  /// State pressed / active touch feedback
  static const Color darkSurfacePressed = Color(0x26FFFFFF); // 15% white

  /// Primary high-contrast text on dark surface (17.76:1 on #181818, 16.10:1 on #212121)
  static const Color darkTextPrimary = Color(0xFFFFFFFF);

  /// Secondary muted text (7.64:1 on #181818, 6.93:1 on #212121)
  static const Color darkTextSecondary = Color(0xFFAAAAAA);

  /// Muted metadata, timestamps & placeholders (5.38:1 on #181818, 4.94:1 on #212121 - WCAG AA)
  static const Color darkTextMuted = Color(0xFF8E8E93);

  /// Disabled text & input hints (WCAG AA compliant on #181818 & #212121)
  static const Color darkTextDisabled = Color(0xFF8E8E93);

  /// Input & card borders (--input-search-border-color)
  static const Color darkBorder = Color(0xFF2F2F2F);

  /// Global hairline separator (--border-color)
  static const Color darkDivider = Color(0xFF0F0F0F);

  /// Dark mode brand accents (Snaps Azure on Telegram Dark)
  /// Use darkPrimary / darkPrimaryLight for icons, links & text on dark surfaces (5.19:1 / 6.21:1)
  static const Color darkPrimary = Color(0xFF008BFF);
  static const Color darkPrimaryLight = Color(0xFF269DFF);

  /// Use darkPrimaryButton / darkPrimaryDark for solid buttons with white text (4.59:1 / 4.90:1 WCAG AA)
  static const Color darkPrimaryButton = Color(0xFF0074E0);
  static const Color darkPrimaryDark = Color(0xFF0070D6);
  static const Color darkPrimaryPastel = Color(0xFF172738);

  /// Dark mode semantic status tokens (WCAG AA verified)
  static const Color darkSuccess = Color(0xFF5CC85E);
  static const Color darkError = Color(0xFFFF595A);
  static const Color darkErrorButton = Color(0xFFD9383A);

  /// Context-Aware Adaptive Color Helpers
  static Color adaptiveCanvas(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkCanvas : canvas;

  static Color adaptiveSurface(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkSurface : Colors.white;

  static Color adaptiveSurfaceElevated(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkSurfaceElevated : Colors.white;

  static Color adaptiveInputBg(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkInputBg : inputBg;

  static Color adaptiveHover(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkSurfaceElevated : separator;

  static Color adaptiveText(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkTextPrimary : ink;

  static Color adaptiveMuted(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkTextSecondary : muted;

  static Color adaptivePrimary(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkPrimary : primary;

  static Color adaptivePrimaryButton(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkPrimaryButton : primary;

  static Color adaptiveError(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkError : error;

  static Color adaptiveSuccess(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkSuccess : success;

  static Color adaptiveBorder(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkBorder : border;

  static Color adaptiveDivider(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark ? darkDivider : separator;
}
