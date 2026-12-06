import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/feed/components/navigation/nav_glyphs/home_nav_glyph.dart';
import 'package:snapan_market/features/feed/components/navigation/nav_glyphs/paper_plane_nav_glyph.dart';
import 'package:snapan_market/features/feed/components/navigation/nav_glyphs/heart_nav_glyph.dart';
import 'package:snapan_market/features/feed/components/navigation/nav_glyphs/user_nav_glyph.dart';

/// Enum representing the 4 main navigation tabs in the Center Bot Bar
enum HomeNavTab {
  home,
  messages,
  activity,
  profile;

  // Backward-compatible aliases
  static const HomeNavTab create = HomeNavTab.home;
  static const HomeNavTab post = HomeNavTab.home;

  String get label {
    switch (this) {
      case HomeNavTab.home:
        return 'Home';
      case HomeNavTab.messages:
        return 'Pesan';
      case HomeNavTab.activity:
        return 'Aktivitas';
      case HomeNavTab.profile:
        return 'Profil';
    }
  }
}

/// Center Bot Bar sliced from user layout sketch & pen.dev spec (`snaps-design.pen` node `HaFs1`)
///
/// Features:
/// - Single centered floating pill dock (`height: 62px, cornerRadius: 296`)
/// - Liquid frosted glass container (`Colors.white.withValues(alpha: 0.85)` + 20px blur)
/// - Diffuse 35px drop shadow from pen.dev (`#0000001f`, y=8)
/// - 4 symmetrical tabs (Home, Pesan, Aktivitas, Profil)
/// - Active selection capsule (`#EDEDED` fill, cornerRadius 100) with `#008BFF` azure icon & label
/// - Inactive tabs in `#1A1A1A` ink typography
class HomeBottomNavBar extends StatelessWidget {
  final HomeNavTab currentTab;
  final ValueChanged<HomeNavTab> onTabSelected;
  final VoidCallback? onSearchTap;
  final VoidCallback? onPostTap;
  final VoidCallback? onCreateTap;
  final bool hasUnreadMessages;
  final int unreadMessagesCount;
  final bool hasUnreadActivity;
  final String? userAvatar;

  const HomeBottomNavBar({
    super.key,
    required this.currentTab,
    required this.onTabSelected,
    this.onSearchTap,
    this.onPostTap,
    this.onCreateTap,
    this.hasUnreadMessages = false,
    this.unreadMessagesCount = 0,
    this.hasUnreadActivity = false,
    this.userAvatar,
  });

  @override
  Widget build(BuildContext context) {
    // Auto-detect virtual keyboard to prevent bottom nav from floating over inputs
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    if (bottomInset > 0) {
      return const SizedBox.shrink();
    }

    final bottomPadding = MediaQuery.paddingOf(context).bottom;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeColor = isDark ? Colors.white : AppColors.primary;
    final inactiveColor = isDark ? const Color(0x99FFFFFF) : const Color(0xFF64748B);

    return Padding(
      padding: EdgeInsets.only(
        left: 20.0,
        right: 20.0,
        bottom: bottomPadding > 0 ? bottomPadding + 8.0 : 18.0,
      ),
      child: Center(
        heightFactor: 1.0,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 360.0),
          child: Container(
            height: 62.0,
            padding: const EdgeInsets.all(1.0),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(31.0),
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: isDark
                    ? [
                        Colors.white.withValues(alpha: 0.32),
                        Colors.white.withValues(alpha: 0.06),
                        Colors.white.withValues(alpha: 0.16),
                      ]
                    : [
                        Colors.white.withValues(alpha: 0.90),
                        Colors.white.withValues(alpha: 0.35),
                        const Color(0xFFCBD5E1).withValues(alpha: 0.55),
                      ],
              ),
              boxShadow: [
                BoxShadow(
                  color: isDark
                      ? Colors.black.withValues(alpha: 0.42)
                      : Colors.black.withValues(alpha: 0.10),
                  blurRadius: 24.0,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(30.0),
              child: LiquidGlassLens(
                style: const LiquidGlassStyle(
                  refractionIndex: 1.15,
                  refractionWidth: 16.0,
                  magnification: 1.04,
                  blur: 14.0,
                ),
                child: Container(
                height: 60.0,
                padding: const EdgeInsets.symmetric(horizontal: 4.0, vertical: 3.0),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: isDark
                        ? [
                            Colors.white.withValues(alpha: 0.14),
                            Colors.white.withValues(alpha: 0.04),
                          ]
                        : [
                            Colors.white.withValues(alpha: 0.36),
                            Colors.white.withValues(alpha: 0.14),
                          ],
                  ),
                  borderRadius: BorderRadius.circular(30.0),
                ),
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      final double tabWidth = constraints.maxWidth / 4.0;
                      return GestureDetector(
                        behavior: HitTestBehavior.translucent,
                        onHorizontalDragUpdate: (details) {
                          final dx = details.localPosition.dx.clamp(0.0, constraints.maxWidth - 1);
                          final idx = (dx / tabWidth).floor().clamp(0, 3);
                          final targetTab = HomeNavTab.values[idx];
                          if (targetTab != currentTab) {
                            HapticFeedback.selectionClick();
                            onTabSelected(targetTab);
                          }
                        },
                        child: Stack(
                          children: [
                            // Sliding Glass Lens Capsule (GlassTabs style)
                            AnimatedPositioned(
                              duration: const Duration(milliseconds: 240),
                              curve: const Cubic(0.2, 0.9, 0.3, 1.0),
                              left: currentTab.index * tabWidth + 3.0,
                              top: 3.0,
                              width: tabWidth - 6.0,
                              height: 50.0,
                              child: Container(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.topCenter,
                                    end: Alignment.bottomCenter,
                                    colors: isDark
                                        ? [
                                            Colors.white.withValues(alpha: 0.24),
                                            Colors.white.withValues(alpha: 0.10),
                                          ]
                                        : [
                                            Colors.white.withValues(alpha: 0.85),
                                            Colors.white.withValues(alpha: 0.48),
                                          ],
                                  ),
                                  borderRadius: BorderRadius.circular(25.0),
                                  border: Border.all(
                                    color: isDark
                                        ? Colors.white.withValues(alpha: 0.28)
                                        : Colors.white.withValues(alpha: 0.92),
                                    width: 0.8,
                                  ),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.08),
                                      blurRadius: 10.0,
                                      offset: const Offset(0, 2),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                            children: [
                              // Tab 1: Home
                              _DockTabItem(
                                isActive: currentTab == HomeNavTab.home,
                                label: 'Home',
                                glyph: HomeNavGlyph(
                                  isActive: currentTab == HomeNavTab.home,
                                  activeColor: activeColor,
                                  inactiveColor: inactiveColor,
                                ),
                                onTap: () => onTabSelected(HomeNavTab.home),
                              ),

                              // Tab 2: Pesan (Chats)
                              _DockTabItem(
                                isActive: currentTab == HomeNavTab.messages,
                                label: 'Pesan',
                                glyph: PaperPlaneNavGlyph(
                                  isActive: currentTab == HomeNavTab.messages,
                                  hasBadge: hasUnreadMessages,
                                  badgeCount: unreadMessagesCount,
                                  activeColor: activeColor,
                                  inactiveColor: inactiveColor,
                                ),
                                onTap: () => onTabSelected(HomeNavTab.messages),
                              ),

                              // Tab 3: Aktivitas
                              _DockTabItem(
                                isActive: currentTab == HomeNavTab.activity,
                                label: 'Aktivitas',
                                glyph: HeartNavGlyph(
                                  isActive: currentTab == HomeNavTab.activity,
                                  hasBadge: hasUnreadActivity,
                                  activeColor: activeColor,
                                  inactiveColor: inactiveColor,
                                ),
                                onTap: () => onTabSelected(HomeNavTab.activity),
                              ),

                              // Tab 4: Profil
                              _DockTabItem(
                                isActive: currentTab == HomeNavTab.profile,
                                label: 'Profil',
                                glyph: UserNavGlyph(
                                  isActive: currentTab == HomeNavTab.profile,
                                  userAvatar: userAvatar,
                                  activeColor: activeColor,
                                  inactiveColor: inactiveColor,
                                ),
                                onTap: () => onTabSelected(HomeNavTab.profile),
                              ),
                            ],
                          ),
                        ],
                        ),
                      );
                    },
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

/// Dock Tab Item with Selection Capsule (#EDEDED fill, cornerRadius 100)
class _DockTabItem extends StatefulWidget {
  final bool isActive;
  final String label;
  final Widget glyph;
  final VoidCallback onTap;

  const _DockTabItem({
    required this.isActive,
    required this.label,
    required this.glyph,
    required this.onTap,
  });

  @override
  State<_DockTabItem> createState() => _DockTabItemState();
}

class _DockTabItemState extends State<_DockTabItem> {
  bool _isPressed = false;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeColor = isDark ? Colors.white : AppColors.primary;
    final inactiveColor = isDark ? const Color(0x99FFFFFF) : const Color(0xFF64748B);

    return Expanded(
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
          scale: _isPressed ? 0.92 : 1.0,
          duration: const Duration(milliseconds: 100),
          curve: Curves.easeOutCubic,
          child: Container(
            height: 56.0,
            padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 4.0),
            color: Colors.transparent,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                // Icon / Glyph with spring pop micro-motion
                AnimatedScale(
                  scale: widget.isActive ? 1.08 : 1.0,
                  duration: const Duration(milliseconds: 220),
                  curve: Curves.easeOutBack,
                  child: SizedBox(
                    width: 24.0,
                    height: 24.0,
                    child: Center(child: widget.glyph),
                  ),
                ),

                const SizedBox(height: 2.0),

                // Label Text with smooth color transition
                AnimatedDefaultTextStyle(
                  duration: const Duration(milliseconds: 200),
                  curve: Curves.easeOutCubic,
                  style: TextStyle(
                    fontSize: 10.0,
                    fontWeight: widget.isActive ? FontWeight.w700 : FontWeight.w500,
                    color: widget.isActive ? activeColor : inactiveColor,
                    letterSpacing: -0.2,
                    height: 1.2,
                  ),
                  child: Text(
                    widget.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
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
