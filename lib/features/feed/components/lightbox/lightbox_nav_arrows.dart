import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';

/// Floating left & right chevron navigation buttons for Media Lightbox.
class LightboxNavArrows extends StatelessWidget {
  final int currentIndex;
  final int totalImages;
  final VoidCallback onPrevious;
  final VoidCallback onNext;

  const LightboxNavArrows({
    super.key,
    required this.currentIndex,
    required this.totalImages,
    required this.onPrevious,
    required this.onNext,
  });

  @override
  Widget build(BuildContext context) {
    if (totalImages <= 1) return const SizedBox.shrink();

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Stack(
      children: [
        if (currentIndex > 0)
          Positioned(
            left: 16.0,
            top: 0,
            bottom: 0,
            child: Center(
              child: _buildArrowButton(
                icon: Icons.chevron_left_rounded,
                onTap: onPrevious,
                isDark: isDark,
              ),
            ),
          ),
        if (currentIndex < totalImages - 1)
          Positioned(
            right: 16.0,
            top: 0,
            bottom: 0,
            child: Center(
              child: _buildArrowButton(
                icon: LucideIcons.chevronRight,
                onTap: onNext,
                isDark: isDark,
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildArrowButton({
    required IconData icon,
    required VoidCallback onTap,
    required bool isDark,
  }) {
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: isDark
            ? ClipRRect(
                borderRadius: BorderRadius.circular(20.0),
                child: LiquidGlassLens(
                  style: const LiquidGlassStyle(
                    shape: LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 24),
                    specular: LiquidGlassLight.specular(thickness: 2.5, angle: 39),
                    glow: LiquidGlassLight.glow(angle: 129),
                    refractionIndex: 1.12,
                    refractionWidth: 12.0,
                    blur: 8.0,
                  ),
                  child: Container(
                    width: 40.0,
                    height: 40.0,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.14),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.18),
                        width: 1.0,
                      ),
                    ),
                    child: Icon(
                      icon,
                      size: 24.0,
                      color: Colors.white,
                    ),
                  ),
                ),
              )
            : Container(
                width: 40.0,
                height: 40.0,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.95),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: const Color(0xFFE2E8F0),
                    width: 1.0,
                  ),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x14000000),
                      blurRadius: 8.0,
                      offset: Offset(0, 2),
                    ),
                  ],
                ),
                child: Icon(
                  icon,
                  size: 24.0,
                  color: const Color(0xFF1E293B),
                ),
              ),
      ),
    );
  }
}
