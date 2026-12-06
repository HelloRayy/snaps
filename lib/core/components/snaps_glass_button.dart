import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

enum SnapsGlassMaterial { clear, tinted }

enum SnapsGlassSize { sm, md, lg, xl }

/// 1:1 Flutter port of Liquid Glass UI's `GlassButton`
/// (https://liquidglass.onemorethink.dev/docs/button).
///
/// Features:
/// - `clear` (refractive lens) & `tinted` (colored translucent glass) materials
/// - Press swell physics (`scale: 1.045` + center radial glow)
/// - Automatic async pending state when `onPressed` returns a `Future`
class SnapsGlassButton extends StatefulWidget {
  final Widget child;
  final FutureOr<void> Function()? onPressed;
  final SnapsGlassMaterial material;
  final SnapsGlassSize size;
  final Color? tintColor;
  final Color? foregroundColor;
  final Widget? icon;
  final bool iconAtEnd;
  final double tintOpacity;
  final bool expand;

  const SnapsGlassButton({
    super.key,
    required this.child,
    this.onPressed,
    this.material = SnapsGlassMaterial.clear,
    this.size = SnapsGlassSize.md,
    this.tintColor,
    this.foregroundColor,
    this.icon,
    this.iconAtEnd = false,
    this.tintOpacity = 0.25,
    this.expand = false,
  });

  @override
  State<SnapsGlassButton> createState() => _SnapsGlassButtonState();
}

class _SnapsGlassButtonState extends State<SnapsGlassButton> {
  bool _isPressed = false;
  bool _isPending = false;

  double get _height {
    switch (widget.size) {
      case SnapsGlassSize.sm:
        return 32.0;
      case SnapsGlassSize.md:
        return 40.0;
      case SnapsGlassSize.lg:
        return 48.0;
      case SnapsGlassSize.xl:
        return 56.0;
    }
  }

  EdgeInsets get _padding {
    switch (widget.size) {
      case SnapsGlassSize.sm:
        return const EdgeInsets.symmetric(horizontal: 12.0);
      case SnapsGlassSize.md:
        return const EdgeInsets.symmetric(horizontal: 16.0);
      case SnapsGlassSize.lg:
        return const EdgeInsets.symmetric(horizontal: 22.0);
      case SnapsGlassSize.xl:
        return const EdgeInsets.symmetric(horizontal: 28.0);
    }
  }

  double get _fontSize {
    switch (widget.size) {
      case SnapsGlassSize.sm:
        return 13.0;
      case SnapsGlassSize.md:
        return 14.0;
      case SnapsGlassSize.lg:
        return 15.0;
      case SnapsGlassSize.xl:
        return 16.5;
    }
  }

  Future<void> _handleTap() async {
    if (widget.onPressed == null || _isPending) return;
    HapticFeedback.lightImpact();
    final result = widget.onPressed!();
    if (result is Future) {
      if (mounted) setState(() => _isPending = true);
      try {
        await result;
      } finally {
        if (mounted) setState(() => _isPending = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isTinted = widget.material == SnapsGlassMaterial.tinted;
    final baseTint = widget.tintColor ?? AppColors.primary;
    final fgColor = widget.foregroundColor ??
        (isTinted ? Colors.white : (isDark ? Colors.white : const Color(0xFF0F172A)));
    final disabled = widget.onPressed == null;

    final content = Row(
      mainAxisSize: widget.expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (_isPending) ...[
          SizedBox(
            width: _fontSize,
            height: _fontSize,
            child: CircularProgressIndicator(
              strokeWidth: 2.0,
              valueColor: AlwaysStoppedAnimation<Color>(fgColor),
            ),
          ),
          const SizedBox(width: 8.0),
        ] else if (widget.icon != null && !widget.iconAtEnd) ...[
          IconTheme(
            data: IconThemeData(color: fgColor, size: _fontSize + 2.0),
            child: widget.icon!,
          ),
          const SizedBox(width: 8.0),
        ],
        DefaultTextStyle(
          style: TextStyle(
            fontFamily: 'Inter',
            fontSize: _fontSize,
            fontWeight: FontWeight.w600,
            color: fgColor,
            letterSpacing: -0.2,
          ),
          child: widget.child,
        ),
        if (!_isPending && widget.icon != null && widget.iconAtEnd) ...[
          const SizedBox(width: 8.0),
          IconTheme(
            data: IconThemeData(color: fgColor, size: _fontSize + 2.0),
            child: widget.icon!,
          ),
        ],
      ],
    );

    final surface = SizedBox(
      height: _height,
      child: Padding(
        padding: _padding,
        child: Center(child: content),
      ),
    );

    return Opacity(
      opacity: disabled ? 0.5 : 1.0,
      child: GestureDetector(
        onTapDown: disabled ? null : (_) => setState(() => _isPressed = true),
        onTapUp: disabled ? null : (_) => setState(() => _isPressed = false),
        onTapCancel: disabled ? null : () => setState(() => _isPressed = false),
        onTap: disabled ? null : _handleTap,
        behavior: HitTestBehavior.opaque,
        child: AnimatedScale(
          scale: _isPressed ? 1.045 : 1.0,
          duration: Duration(milliseconds: _isPressed ? 110 : 220),
          curve: _isPressed ? Curves.easeOutCubic : Curves.easeOutBack,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(999.0),
            child: LiquidGlassLens(
              style: LiquidGlassStyle(
                shape: const LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 999),
                specular: const LiquidGlassLight.specular(thickness: 3.5, angle: 39),
                glow: const LiquidGlassLight.glow(angle: 129),
                refractionIndex: 1.14,
                refractionWidth: 16.0,
                magnification: 1.04,
                blur: 10.0,
                color: isTinted
                    ? baseTint.withValues(alpha: 0.78)
                    : (isDark
                        ? Colors.white.withValues(alpha: 0.16)
                        : Colors.white.withValues(alpha: 0.35)),
              ),
              child: surface,
            ),
          ),
        ),
      ),
    );
  }
}
