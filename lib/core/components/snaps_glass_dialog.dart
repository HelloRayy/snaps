import 'dart:ui';
import 'package:flutter/material.dart';

/// Compact centered Liquid Glass dialog container with subtle specular rim
/// and minimal ambient shadow.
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
        child: Container(
          width: width,
          padding: const EdgeInsets.all(1.0),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(borderRadius),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: isDark
                  ? [
                      Colors.white.withValues(alpha: 0.28),
                      Colors.white.withValues(alpha: 0.06),
                      Colors.white.withValues(alpha: 0.16),
                    ]
                  : [
                      Colors.white.withValues(alpha: 0.90),
                      Colors.white.withValues(alpha: 0.35),
                      Colors.white.withValues(alpha: 0.60),
                    ],
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: isDark ? 0.30 : 0.10),
                blurRadius: 16.0,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(borderRadius - 1.0),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: const [0.0, 0.28, 0.88, 1.0],
                    colors: isDark
                        ? [
                            Colors.white.withValues(alpha: 0.14),
                            const Color(0xFF1E1E1E).withValues(alpha: 0.56),
                            const Color(0xFF1E1E1E).withValues(alpha: 0.62),
                            Colors.black.withValues(alpha: 0.28),
                          ]
                        : [
                            Colors.white.withValues(alpha: 0.85),
                            Colors.white.withValues(alpha: 0.58),
                            Colors.white.withValues(alpha: 0.52),
                            Colors.black.withValues(alpha: 0.05),
                          ],
                  ),
                  borderRadius: BorderRadius.circular(borderRadius - 1.0),
                ),
                child: child,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
