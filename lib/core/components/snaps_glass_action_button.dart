import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

enum _ActionPhase { idle, pending, success, error }

/// Liquid Glass async action button inspired by `GlassActionButton`.
///
/// Flow:
/// - Idle: label + trailing icon pill
/// - Pending: label morphs to `pendingLabel` + inline spinner
/// - Success: label morphs to `successLabel` + checkmark + subtle swell
/// - Error: label morphs to `errorLabel` until next press
class SnapsGlassActionButton extends StatefulWidget {
  final String label;
  final String pendingLabel;
  final String successLabel;
  final String errorLabel;
  final Future<void> Function() onAction;
  final VoidCallback? onSuccess;
  final ValueChanged<Object>? onError;
  final Duration? resetAfter;
  final Color? tintColor;
  final IconData icon;
  final double height;

  const SnapsGlassActionButton({
    super.key,
    required this.label,
    required this.onAction,
    this.pendingLabel = 'Memproses',
    this.successLabel = 'Berhasil',
    this.errorLabel = 'Gagal, coba lagi',
    this.onSuccess,
    this.onError,
    this.resetAfter,
    this.tintColor,
    this.icon = LucideIcons.arrowRight,
    this.height = 46.0,
  });

  @override
  State<SnapsGlassActionButton> createState() => _SnapsGlassActionButtonState();
}

class _SnapsGlassActionButtonState extends State<SnapsGlassActionButton> {
  _ActionPhase _phase = _ActionPhase.idle;
  bool _isPressed = false;
  Timer? _resetTimer;

  @override
  void dispose() {
    _resetTimer?.cancel();
    super.dispose();
  }

  Future<void> _handleTap() async {
    if (_phase == _ActionPhase.pending) return;
    _resetTimer?.cancel();
    HapticFeedback.lightImpact();
    setState(() => _phase = _ActionPhase.pending);

    try {
      await widget.onAction();
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      setState(() => _phase = _ActionPhase.success);
      widget.onSuccess?.call();

      if (widget.resetAfter != null) {
        _resetTimer = Timer(widget.resetAfter!, () {
          if (mounted) setState(() => _phase = _ActionPhase.idle);
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _phase = _ActionPhase.error);
      widget.onError?.call(e);
    }
  }

  String get _currentLabel {
    switch (_phase) {
      case _ActionPhase.idle:
        return widget.label;
      case _ActionPhase.pending:
        return widget.pendingLabel;
      case _ActionPhase.success:
        return widget.successLabel;
      case _ActionPhase.error:
        return widget.errorLabel;
    }
  }

  @override
  Widget build(BuildContext context) {
    final baseTint = _phase == _ActionPhase.error
        ? const Color(0xFFEF4444)
        : (_phase == _ActionPhase.success
            ? const Color(0xFF10B981)
            : (widget.tintColor ?? AppColors.primary));

    return GestureDetector(
      onTapDown: (_) => setState(() => _isPressed = true),
      onTapUp: (_) => setState(() => _isPressed = false),
      onTapCancel: () => setState(() => _isPressed = false),
      onTap: _handleTap,
      behavior: HitTestBehavior.opaque,
      child: AnimatedScale(
        scale: _isPressed ? 1.04 : 1.0,
        duration: Duration(milliseconds: _isPressed ? 100 : 200),
        curve: _isPressed ? Curves.easeOutCubic : Curves.easeOutBack,
        child: Container(
          padding: const EdgeInsets.all(1.0),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999.0),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Colors.white.withValues(alpha: 0.72),
                Colors.white.withValues(alpha: 0.14),
                Colors.white.withValues(alpha: 0.42),
              ],
            ),
            boxShadow: const [
              BoxShadow(
                color: Color(0x14000000),
                blurRadius: 8.0,
                offset: Offset(0, 2),
              ),
            ],
          ),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 220),
            height: widget.height - 2.0,
            padding: const EdgeInsets.symmetric(horizontal: 20.0),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(999.0),
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  baseTint.withValues(alpha: 0.94),
                  baseTint.withValues(alpha: 0.86),
                ],
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 180),
                  child: Text(
                    _currentLabel,
                    key: ValueKey(_currentLabel),
                    style: const TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 14.5,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                      letterSpacing: -0.2,
                    ),
                  ),
                ),
                const SizedBox(width: 8.0),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 180),
                  child: _phase == _ActionPhase.pending
                      ? const SizedBox(
                          key: ValueKey('spinner'),
                          width: 15.0,
                          height: 15.0,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.0,
                            valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                          ),
                        )
                      : Icon(
                          _phase == _ActionPhase.success
                              ? LucideIcons.check
                              : (_phase == _ActionPhase.error
                                  ? LucideIcons.rotateCcw
                                  : widget.icon),
                          key: ValueKey(_phase),
                          size: 16.0,
                          color: Colors.white,
                        ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
