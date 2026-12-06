import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';

/// Floating Plus Rectangle Button
/// Sliced from the user's layout sketch:
/// - Ergonomic wide rectangle shape (`width: 60.0`, `height: 44.0`, `borderRadius: 16.0`)
/// - Positioned floating at the bottom right above the Center Bot Bar
/// - Azure blue gradient (`#269DFF` to `#008BFF`) from pen.dev spec
/// - Native CupertinoIcons.plus (size 26) with tactile micro-press feedback
class FloatingPlusSquircleButton extends StatefulWidget {
  final VoidCallback onTap;

  const FloatingPlusSquircleButton({super.key, required this.onTap});

  @override
  State<FloatingPlusSquircleButton> createState() => _FloatingPlusSquircleButtonState();
}

class _FloatingPlusSquircleButtonState extends State<FloatingPlusSquircleButton> {
  bool _isPressed = false;

  @override
  Widget build(BuildContext context) {
    const primaryTop = Color(0xFF269DFF); // Light Azure
    const primaryBase = Color(0xFF008BFF); // pen.dev Primary Accent

    return Semantics(
      label: 'Buat Postingan Baru',
      button: true,
      child: GestureDetector(
        onTapDown: (_) {
          setState(() => _isPressed = true);
        },
        onTapUp: (_) => setState(() => _isPressed = false),
        onTapCancel: () => setState(() => _isPressed = false),
        onTap: () {
          widget.onTap();
        },
        behavior: HitTestBehavior.opaque,
        child: AnimatedScale(
          scale: _isPressed ? 0.94 : 1.0,
          duration: const Duration(milliseconds: 80),
          curve: Curves.easeOutCubic,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16.0),
            child: LiquidGlassLens(
              style: LiquidGlassStyle(
                shape: const LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 16),
                specular: const LiquidGlassLight.specular(thickness: 3.5, angle: 39),
                glow: const LiquidGlassLight.glow(angle: 129),
                refractionIndex: 1.15,
                refractionWidth: 16.0,
                magnification: 1.05,
                blur: 8.0,
                color: primaryBase.withValues(alpha: 0.72),
              ),
              child: const SizedBox(
                width: 60.0,
                height: 44.0,
                child: Center(
                  child: Icon(
                    CupertinoIcons.plus,
                    color: Colors.white,
                    size: 26.0,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
