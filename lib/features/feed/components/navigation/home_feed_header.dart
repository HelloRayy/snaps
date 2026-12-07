import 'dart:ui';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:snapan_market/core/components/snaps_logo.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// Top App Bar Header for Home Feed
/// Sliced from pen.dev `Toobar - Top - Chats` adapted for Home Screen
class HomeFeedHeader extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final VoidCallback? onMenuTap;
  final VoidCallback? onTitleTap;
  final VoidCallback? onSearchTap;
  final VoidCallback? onBackTap;
  final bool isDark;
  final bool isScrolled;

  const HomeFeedHeader({
    super.key,
    this.title = 'Snaps.',
    this.onMenuTap,
    this.onTitleTap,
    this.onSearchTap,
    this.onBackTap,
    this.isDark = false,
    this.isScrolled = false,
  });

  @override
  Size get preferredSize => const Size.fromHeight(52.0);

  @override
  Widget build(BuildContext context) {
    final effectiveDark = isDark || Theme.of(context).brightness == Brightness.dark;
    final Color bgColor = AppColors.adaptiveSurface(context);
    final Color iconColor = effectiveDark ? AppColors.darkTextPrimary : const Color(0xFF1A1A1A);
    final Color textColor = effectiveDark ? AppColors.darkTextPrimary : const Color(0xFF111827);
    final Color borderColor = AppColors.adaptiveDivider(context);

    final headerContent = SafeArea(
        bottom: false,
        child: Container(
          height: 52.0,
          padding: const EdgeInsets.symmetric(horizontal: 14.0),
          child: Stack(
            alignment: Alignment.center,
            children: [
              // 1. LEADING ICON (Menu / Kembali) - Liquid Glass Pill
              Positioned(
                left: 0,
                child: _LiquidGlassHeaderButton(
                  tooltip: onBackTap != null ? 'Kembali' : 'Menu Navigasi',
                  onTap: onBackTap ?? onMenuTap,
                  isDark: effectiveDark,
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 200),
                    child: Icon(
                      onBackTap != null ? CupertinoIcons.chevron_back : CupertinoIcons.bars,
                      key: ValueKey(onBackTap != null),
                      size: 20.0,
                      color: iconColor,
                    ),
                  ),
                ),
              ),

              // 2. CENTER LOGO (Snaps Official Vector Logo) OR TITLE
              // Horizontal padding prevents any collision with the 40dp glass buttons
              Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 52.0),
                  child: GestureDetector(
                    onTap: onTitleTap,
                    behavior: HitTestBehavior.opaque,
                    child: title == 'Snaps.'
                        ? SnapsLogo(
                            height: 34.0,
                            color: effectiveDark ? const Color(0xFFF8FAFC) : null,
                          )
                        : Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontFamily: 'SFPro',
                              fontSize: 16.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: -0.3,
                              color: textColor,
                            ),
                          ),
                  ),
                ),
              ),

              // 3. TRAILING ICON (Cari) - Liquid Glass Pill
              Positioned(
                right: 0,
                child: _LiquidGlassHeaderButton(
                  tooltip: 'Cari Produk & Diskusi',
                  onTap: onSearchTap,
                  isDark: effectiveDark,
                  child: Icon(
                    CupertinoIcons.search,
                    size: 20.0,
                    color: iconColor,
                  ),
                ),
              ),
            ],
          ),
        ),
      );

    if (!isScrolled) {
      return Container(
        color: bgColor,
        child: headerContent,
      );
    }

    return Container(
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: borderColor,
            width: 0.5,
          ),
        ),
      ),
      child: LiquidGlassLens(
        style: LiquidGlassStyle(
          shape: LiquidGlassShape.rectangle(),
          specular: const LiquidGlassLight.specular(thickness: 0.0, angle: 39),
          glow: const LiquidGlassLight.glow(angle: 129),
          refractionIndex: 1.08,
          refractionWidth: 12.0,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: bgColor.withValues(alpha: 0.72),
          ),
          child: headerContent,
        ),
      ),
    );
  }
}

class _LiquidGlassHeaderButton extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;
  final String tooltip;
  final bool isDark;

  const _LiquidGlassHeaderButton({
    required this.child,
    required this.onTap,
    required this.tooltip,
    required this.isDark,
  });

  @override
  State<_LiquidGlassHeaderButton> createState() => _LiquidGlassHeaderButtonState();
}

class _LiquidGlassHeaderButtonState extends State<_LiquidGlassHeaderButton> {
  bool _isPressed = false;

  @override
  Widget build(BuildContext context) {
    final fillColor = widget.isDark
        ? Colors.white.withValues(alpha: _isPressed ? 0.16 : 0.10)
        : const Color(0xFFF3F4F6).withValues(alpha: _isPressed ? 0.95 : 0.85);
    final borderColor = widget.isDark
        ? Colors.white.withValues(alpha: 0.18)
        : Colors.black.withValues(alpha: 0.12);
    final shadowColor = widget.isDark
        ? Colors.black.withValues(alpha: 0.28)
        : Colors.black.withValues(alpha: 0.08);

    return Tooltip(
      message: widget.tooltip,
      child: GestureDetector(
        onTapDown: (_) => setState(() => _isPressed = true),
        onTapUp: (_) => setState(() => _isPressed = false),
        onTapCancel: () => setState(() => _isPressed = false),
        onTap: widget.onTap == null
            ? null
            : () {
                HapticFeedback.lightImpact();
                widget.onTap!();
              },
        behavior: HitTestBehavior.opaque,
        child: SizedBox(
          width: 44.0,
          height: 44.0,
          child: Center(
            child: AnimatedScale(
              scale: _isPressed ? 0.93 : 1.0,
              duration: const Duration(milliseconds: 120),
              curve: Curves.easeOutCubic,
              child: ClipOval(
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 12.0, sigmaY: 12.0),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 120),
                    width: 38.0,
                    height: 38.0,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: fillColor,
                      border: Border.all(color: borderColor, width: 0.8),
                      boxShadow: [
                        BoxShadow(
                          color: shadowColor,
                          blurRadius: 5.0,
                          offset: const Offset(0, 1.5),
                        ),
                      ],
                    ),
                    child: Center(child: widget.child),
                  ),
                ),
              ),
            ),
          ),
        ),
      );

    if (!isScrolled) {
      return Container(
        color: bgColor,
        child: headerContent,
      );
    }

    return Container(
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: borderColor,
            width: 0.5,
          ),
        ),
      ),
      child: LiquidGlassLens(
        style: LiquidGlassStyle(
          shape: LiquidGlassShape.rectangle(),
          specular: const LiquidGlassLight.specular(thickness: 0.0, angle: 39),
          glow: const LiquidGlassLight.glow(angle: 129),
          refractionIndex: 1.08,
          refractionWidth: 12.0,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: bgColor.withValues(alpha: 0.72),
          ),
          child: headerContent,
        ),
      ),
    );
  }
}

