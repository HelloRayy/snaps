import 'package:flutter/material.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';

/// Compact centered Liquid Glass dialog powered purely by `LiquidGlassLens`.
class SnapsGlassDialog extends StatelessWidget {
  final Widget child;
  final double width;
  final double borderRadius;

  const SnapsGlassDialog({
    super.key,
    required this.child,
    this.width = 260.0,
    this.borderRadius = 20.0,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Center(
      child: Material(
        color: Colors.transparent,
        child: SizedBox(
          width: width,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(borderRadius),
            child: LiquidGlassLens(
              style: LiquidGlassStyle(
                shape: LiquidGlassShape.continuousRoundedRectangle(
                  cornerRadius: borderRadius,
                ),
                specular: const LiquidGlassLight.specular(thickness: 4.0, angle: 39),
                glow: const LiquidGlassLight.glow(angle: 129),
                refractionIndex: 1.12,
                refractionWidth: 18.0,
                magnification: 1.03,
                blur: 14.0,
                color: isDark
                    ? const Color(0xFF1E1E1E).withValues(alpha: 0.62)
                    : Colors.white.withValues(alpha: 0.68),
              ),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}
