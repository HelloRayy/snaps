import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

class SnapsGlassTabOption<T> {
  final T value;
  final String label;
  final int? badgeCount;

  const SnapsGlassTabOption({
    required this.value,
    required this.label,
    this.badgeCount,
  });
}

enum SnapsGlassTabsSize { sm, md, lg }

/// 1:1 Flutter port of Liquid Glass UI's `GlassTabs` (`glass-tabs.tsx`).
///
/// - Track: `rounded-full`, `bg-black/[0.05]` / `dark:bg-white/[0.08]`, `p-1` (4px)
/// - Resting lens: `bg-white` / `dark:bg-neutral-700` with subtle shadow
/// - Traveling/Dragging lens: translucent glass swell with specular rim light
/// - Supports both tap and horizontal drag across segments
class SnapsGlassTabs<T> extends StatefulWidget {
  final List<SnapsGlassTabOption<T>> options;
  final T value;
  final ValueChanged<T> onValueChange;
  final SnapsGlassTabsSize size;

  const SnapsGlassTabs({
    super.key,
    required this.options,
    required this.value,
    required this.onValueChange,
    this.size = SnapsGlassTabsSize.md,
  });

  @override
  State<SnapsGlassTabs<T>> createState() => _SnapsGlassTabsState<T>();
}

class _SnapsGlassTabsState<T> extends State<SnapsGlassTabs<T>> {
  bool _isDragging = false;
  double? _dragFraction;

  double get _itemHeight {
    switch (widget.size) {
      case SnapsGlassTabsSize.sm:
        return 28.0;
      case SnapsGlassTabsSize.md:
        return 32.0;
      case SnapsGlassTabsSize.lg:
        return 40.0;
    }
  }

  double get _fontSize {
    switch (widget.size) {
      case SnapsGlassTabsSize.sm:
        return 12.0;
      case SnapsGlassTabsSize.md:
        return 13.0;
      case SnapsGlassTabsSize.lg:
        return 14.0;
    }
  }

  EdgeInsets get _itemPadding {
    switch (widget.size) {
      case SnapsGlassTabsSize.sm:
        return const EdgeInsets.symmetric(horizontal: 12.0);
      case SnapsGlassTabsSize.md:
        return const EdgeInsets.symmetric(horizontal: 14.0);
      case SnapsGlassTabsSize.lg:
        return const EdgeInsets.symmetric(horizontal: 16.0);
    }
  }

  int get _selectedIndex {
    final idx = widget.options.indexWhere((o) => o.value == widget.value);
    return idx < 0 ? 0 : idx;
  }

  void _handleDragUpdate(DragUpdateDetails details, double totalWidth) {
    final count = widget.options.length;
    if (count <= 1 || totalWidth <= 0) return;
    final itemW = totalWidth / count;
    final raw = (details.localPosition.dx - itemW / 2) / (totalWidth - itemW);
    final clamped = raw.clamp(0.0, 1.0);
    setState(() {
      _isDragging = true;
      _dragFraction = clamped;
    });
    final hoveredIdx = (clamped * (count - 1)).round().clamp(0, count - 1);
    final target = widget.options[hoveredIdx].value;
    if (target != widget.value) {
      HapticFeedback.selectionClick();
      widget.onValueChange(target);
    }
  }

  void _handleDragEnd() {
    setState(() {
      _isDragging = false;
      _dragFraction = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final count = widget.options.length;
    final trackBg = isDark
        ? Colors.white.withValues(alpha: 0.08)
        : Colors.black.withValues(alpha: 0.05);
    final activeTextColor = Colors.white;
    final inactiveTextColor = isDark ? const Color(0xFFA3A3A3) : const Color(0xFF64748B);

    return Container(
      padding: const EdgeInsets.all(4.0),
      decoration: BoxDecoration(
        color: trackBg,
        borderRadius: BorderRadius.circular(999.0),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.12)
              : Colors.black.withValues(alpha: 0.06),
          width: 0.8,
        ),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final hasBoundedWidth = constraints.hasBoundedWidth && constraints.maxWidth.isFinite;
          final itemWidth = hasBoundedWidth ? constraints.maxWidth / count : null;

          // Build intrinsic-width row when unbounded, or equal-width when bounded
          final row = Row(
            mainAxisSize: hasBoundedWidth ? MainAxisSize.max : MainAxisSize.min,
            children: [
              for (int i = 0; i < count; i++)
                _buildTabItem(
                  option: widget.options[i],
                  isSelected: i == _selectedIndex,
                  isDark: isDark,
                  activeTextColor: activeTextColor,
                  inactiveTextColor: inactiveTextColor,
                  expand: hasBoundedWidth,
                ),
            ],
          );

          if (!hasBoundedWidth || itemWidth == null) {
            return Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (int i = 0; i < count; i++)
                  GestureDetector(
                    onTap: () {
                      if (widget.options[i].value != widget.value) {
                        HapticFeedback.selectionClick();
                        widget.onValueChange(widget.options[i].value);
                      }
                    },
                    behavior: HitTestBehavior.opaque,
                    child: AnimatedScale(
                      scale: i == _selectedIndex ? 1.02 : 1.0,
                      duration: const Duration(milliseconds: 200),
                      curve: Curves.easeOutBack,
                      child: Container(
                        padding: i == _selectedIndex ? const EdgeInsets.all(1.0) : EdgeInsets.zero,
                        decoration: i == _selectedIndex
                            ? BoxDecoration(
                                borderRadius: BorderRadius.circular(999.0),
                                gradient: LinearGradient(
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                  stops: const [0.0, 0.35, 0.65, 1.0],
                                  colors: [
                                    Colors.white.withValues(alpha: 0.78),
                                    Colors.white.withValues(alpha: 0.14),
                                    Colors.white.withValues(alpha: 0.10),
                                    Colors.white.withValues(alpha: 0.48),
                                  ],
                                ),
                                boxShadow: const [
                                  BoxShadow(
                                    color: Color(0x0F000000),
                                    blurRadius: 4.0,
                                    offset: Offset(0, 1),
                                  ),
                                ],
                              )
                            : null,
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(999.0),
                          child: i == _selectedIndex
                              ? LiquidGlassLens(
                                  style: LiquidGlassStyle(
                                    shape: const LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 999),
                                    specular: const LiquidGlassLight.specular(thickness: 3.5, angle: 39),
                                    glow: const LiquidGlassLight.glow(angle: 129),
                                    refractionIndex: 1.12,
                                    refractionWidth: 14.0,
                                    magnification: 1.04,
                                    blur: 10.0,
                                    color: AppColors.primary.withValues(alpha: 0.86),
                                  ),
                                  child: Container(
                                    height: _itemHeight - 2.0,
                                    padding: _itemPadding,
                                    child: _buildLabelContent(
                                      widget.options[i],
                                      activeTextColor,
                                    ),
                                  ),
                                )
                              : Container(
                                  height: _itemHeight,
                                  padding: _itemPadding,
                                  child: _buildLabelContent(
                                    widget.options[i],
                                    inactiveTextColor,
                                  ),
                                ),
                        ),
                      ),
                    ),
                  ),
              ],
            );
          }

          final targetLeft = _dragFraction != null
              ? _dragFraction! * (constraints.maxWidth - itemWidth)
              : _selectedIndex * itemWidth;

          return GestureDetector(
            behavior: HitTestBehavior.translucent,
            onHorizontalDragUpdate: (d) => _handleDragUpdate(d, constraints.maxWidth),
            onHorizontalDragEnd: (_) => _handleDragEnd(),
            onHorizontalDragCancel: _handleDragEnd,
            child: Stack(
              children: [
                // Sliding Liquid Glass Lens (Blue tinted + specular corner rim light)
                AnimatedPositioned(
                  duration: Duration(milliseconds: _isDragging ? 0 : 240),
                  curve: const Cubic(0.2, 0.9, 0.3, 1.0),
                  left: targetLeft,
                  top: 0,
                  bottom: 0,
                  width: itemWidth,
                  child: AnimatedScale(
                    scale: _isDragging ? 1.045 : 1.0,
                    duration: const Duration(milliseconds: 140),
                    curve: Curves.easeOutBack,
                    child: Container(
                      padding: const EdgeInsets.all(1.0),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999.0),
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          stops: const [0.0, 0.35, 0.65, 1.0],
                          colors: [
                            Colors.white.withValues(alpha: 0.78),
                            Colors.white.withValues(alpha: 0.14),
                            Colors.white.withValues(alpha: 0.10),
                            Colors.white.withValues(alpha: 0.48),
                          ],
                        ),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0F000000),
                            blurRadius: 4.0,
                            offset: Offset(0, 1),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(999.0),
                        child: LiquidGlassLens(
                          style: LiquidGlassStyle(
                            shape: const LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 999),
                            specular: const LiquidGlassLight.specular(thickness: 3.5, angle: 39),
                            glow: const LiquidGlassLight.glow(angle: 129),
                            refractionIndex: 1.12,
                            refractionWidth: 14.0,
                            magnification: 1.04,
                            blur: 10.0,
                            color: AppColors.primary.withValues(alpha: _isDragging ? 0.72 : 0.88),
                          ),
                          child: const SizedBox.expand(),
                        ),
                      ),
                    ),
                  ),
                ),
                row,
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildTabItem({
    required SnapsGlassTabOption<T> option,
    required bool isSelected,
    required bool isDark,
    required Color activeTextColor,
    required Color inactiveTextColor,
    required bool expand,
  }) {
    final child = GestureDetector(
      onTap: () {
        if (option.value != widget.value) {
          HapticFeedback.selectionClick();
          widget.onValueChange(option.value);
        }
      },
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        height: _itemHeight,
        child: Padding(
          padding: expand ? const EdgeInsets.symmetric(horizontal: 6.0) : _itemPadding,
          child: Center(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: _buildLabelContent(
                option,
                isSelected ? activeTextColor : inactiveTextColor,
              ),
            ),
          ),
        ),
      ),
    );
    return expand ? Expanded(child: child) : child;
  }

  Widget _buildLabelContent(SnapsGlassTabOption<T> option, Color textColor) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          option.label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontFamily: 'SF Pro',
            fontSize: _fontSize,
            fontWeight: FontWeight.w600,
            color: textColor,
            letterSpacing: -0.2,
          ),
        ),
        if (option.badgeCount != null && option.badgeCount! > 0) ...[
          const SizedBox(width: 6.0),
          Container(
            constraints: const BoxConstraints(minWidth: 18.0, minHeight: 18.0),
            height: 18.0,
            padding: option.badgeCount! > 9
                ? const EdgeInsets.symmetric(horizontal: 4.0)
                : EdgeInsets.zero,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: const Color(0xFF008BFF),
              borderRadius: BorderRadius.circular(9.0),
            ),
            child: Text(
              option.badgeCount! > 99 ? '99+' : '${option.badgeCount}',
              style: const TextStyle(
                fontFamily: 'SF Pro',
                color: Colors.white,
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                height: 1.0,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
