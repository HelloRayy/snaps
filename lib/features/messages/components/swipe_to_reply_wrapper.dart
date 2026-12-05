import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// Pembungkus bubble pesan dengan gesture geser ke kanan (gaya WhatsApp) untuk membalas pesan.
class SwipeToReplyWrapper extends StatefulWidget {
  final Widget child;
  final VoidCallback onReply;

  const SwipeToReplyWrapper({
    super.key,
    required this.child,
    required this.onReply,
  });

  @override
  State<SwipeToReplyWrapper> createState() => _SwipeToReplyWrapperState();
}

class _SwipeToReplyWrapperState extends State<SwipeToReplyWrapper>
    with SingleTickerProviderStateMixin {
  static const double _triggerThreshold = 44.0;
  static const double _maxDragOffset = 64.0;

  double _dragOffset = 0.0;
  bool _hasTriggeredHaptic = false;

  void _onHorizontalDragUpdate(DragUpdateDetails details) {
    final nextOffset = (_dragOffset + details.delta.dx * 0.75).clamp(0.0, _maxDragOffset);
    if (nextOffset != _dragOffset) {
      setState(() => _dragOffset = nextOffset);
    }
    if (_dragOffset >= _triggerThreshold && !_hasTriggeredHaptic) {
      _hasTriggeredHaptic = true;
      HapticFeedback.mediumImpact();
    } else if (_dragOffset < _triggerThreshold && _hasTriggeredHaptic) {
      _hasTriggeredHaptic = false;
    }
  }

  void _onHorizontalDragEnd(DragEndDetails details) {
    final shouldReply = _dragOffset >= _triggerThreshold;
    setState(() {
      _dragOffset = 0.0;
      _hasTriggeredHaptic = false;
    });
    if (shouldReply) {
      widget.onReply();
    }
  }

  void _onHorizontalDragCancel() {
    setState(() {
      _dragOffset = 0.0;
      _hasTriggeredHaptic = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final progress = (_dragOffset / _triggerThreshold).clamp(0.0, 1.0);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return GestureDetector(
      behavior: HitTestBehavior.translucent,
      onHorizontalDragUpdate: _onHorizontalDragUpdate,
      onHorizontalDragEnd: _onHorizontalDragEnd,
      onHorizontalDragCancel: _onHorizontalDragCancel,
      child: Stack(
        alignment: Alignment.centerLeft,
        children: [
          if (_dragOffset > 2.0)
            Positioned(
              left: 4.0,
              child: Opacity(
                opacity: progress,
                child: Transform.scale(
                  scale: 0.65 + (0.35 * progress),
                  child: Container(
                    width: 30.0,
                    height: 30.0,
                    decoration: BoxDecoration(
                      color: progress >= 1.0
                          ? AppColors.primary
                          : (isDark ? AppColors.darkSurfaceElevated : const Color(0xFFE5E7EB)),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      LucideIcons.reply,
                      size: 15.0,
                      color: progress >= 1.0
                          ? Colors.white
                          : AppColors.adaptiveTextSecondary(context),
                    ),
                  ),
                ),
              ),
            ),
          AnimatedContainer(
            duration: _dragOffset == 0.0 ? const Duration(milliseconds: 180) : Duration.zero,
            curve: Curves.easeOutCubic,
            transform: Matrix4.translationValues(_dragOffset, 0.0, 0.0),
            child: widget.child,
          ),
        ],
      ),
    );
  }
}
