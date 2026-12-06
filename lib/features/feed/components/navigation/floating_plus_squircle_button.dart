import 'dart:ui';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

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
          child: Container(
            width: 60.0,
            height: 44.0,
            padding: const EdgeInsets.all(1.0),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16.0),
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Colors.white.withValues(alpha: 0.72),
                  Colors.white.withValues(alpha: 0.14),
                  primaryBase.withValues(alpha: 0.65),
                ],
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x403D38F5),
                  blurRadius: 16.0,
                  offset: Offset(0, 6),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(15.0),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 16.0, sigmaY: 16.0),
                child: Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(15.0),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        primaryTop.withValues(alpha: 0.84),
                        primaryBase.withValues(alpha: 0.70),
                      ],
                    ),
                  ),
                  child: const Center(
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
      ),
    );
  }
}
