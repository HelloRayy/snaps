import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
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
  final bool isCompact;
  final VoidCallback? onExpandTap;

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
    this.isCompact = false,
    this.onExpandTap,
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

    final bgCanvas = AppColors.adaptiveCanvas(context);

    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.bottomCenter,
          end: Alignment.topCenter,
          stops: const [0.0, 0.28, 0.65],
          colors: [
            bgCanvas.withValues(alpha: 0.94),
            bgCanvas.withValues(alpha: 0.55),
            bgCanvas.withValues(alpha: 0.0),
          ],
        ),
      ),
      padding: EdgeInsets.only(
        left: 16.0,
        right: 16.0,
        top: 16.0,
        bottom: bottomPadding > 0 ? bottomPadding + 8.0 : 14.0,
      ),
      child: Center(
        heightFactor: 1.0,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 410.0),
          child: LayoutBuilder(
            builder: (context, outerConstraints) {
              final double dockWidth = isCompact
                  ? 50.0
                  : outerConstraints.maxWidth.clamp(240.0, 380.0);

              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  _SplitUploadFab(
                    isCompact: isCompact,
                    onTap: onPostTap ?? onCreateTap,
                  ),
                  const SizedBox(height: 12.0),
                  Center(
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 280),
                      curve: Curves.easeInOutCubic,
                      width: dockWidth,
                      height: isCompact ? 50.0 : 60.0,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(30.0),
                        border: Border.all(
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.14)
                              : Colors.white.withValues(alpha: 0.78),
                          width: 1.0,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: isDark
                                ? Colors.black.withValues(alpha: 0.38)
                                : const Color(0xFF0F172A).withValues(alpha: 0.10),
                            blurRadius: 24.0,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(30.0),
                        child: BackdropFilter(
                          filter: ImageFilter.blur(sigmaX: 22.0, sigmaY: 22.0),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 280),
                            curve: Curves.easeInOutCubic,
                            height: isCompact ? 50.0 : 60.0,
                            padding: const EdgeInsets.symmetric(horizontal: 4.0, vertical: 3.0),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(30.0),
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: isDark
                                    ? [
                                        const Color(0xFF1C1C22).withValues(alpha: 0.74),
                                        const Color(0xFF18181C).withValues(alpha: 0.68),
                                      ]
                                    : [
                                        Colors.white.withValues(alpha: 0.78),
                                        Colors.white.withValues(alpha: 0.70),
                                      ],
                    ),
                  ),
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 200),
                    switchInCurve: Curves.easeOut,
                    switchOutCurve: Curves.easeIn,
                    child: isCompact
                        ? GestureDetector(
                            key: const ValueKey('compact_nav'),
                            onTap: () {
                              HapticFeedback.selectionClick();
                              onExpandTap?.call();
                            },
                            behavior: HitTestBehavior.opaque,
                            child: Center(
                              child: _buildActiveGlyph(activeColor, inactiveColor),
                            ),
                          )
                        : LayoutBuilder(
                            key: const ValueKey('expanded_nav'),
                            builder: (context, constraints) {
                            final double tabWidth = constraints.maxWidth / 4.0;
                            return Stack(
                              children: [
                                // Sliding Selection Capsule - Clean borderless soft pill wash
                                AnimatedPositioned(
                                  duration: const Duration(milliseconds: 300),
                                  curve: const Cubic(0.34, 1.35, 0.64, 1.0),
                                  left: currentTab.index * tabWidth + 3.0,
                                  top: 3.0,
                                  width: tabWidth - 6.0,
                                  height: 50.0,
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: isDark
                                          ? Colors.white.withValues(alpha: 0.12)
                                          : AppColors.primary.withValues(alpha: 0.08),
                                      borderRadius: BorderRadius.circular(25.0),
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
                            );
                          },
                        ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
            },
          ),
        ),
      ),
    );
  }

  Widget _buildActiveGlyph(Color activeColor, Color inactiveColor) {
    switch (currentTab) {
      case HomeNavTab.home:
        return HomeNavGlyph(isActive: true, activeColor: activeColor, inactiveColor: inactiveColor);
      case HomeNavTab.messages:
        return PaperPlaneNavGlyph(
          isActive: true,
          hasBadge: hasUnreadMessages,
          badgeCount: unreadMessagesCount,
          activeColor: activeColor,
          inactiveColor: inactiveColor,
        );
      case HomeNavTab.activity:
        return HeartNavGlyph(
          isActive: true,
          hasBadge: hasUnreadActivity,
          activeColor: activeColor,
          inactiveColor: inactiveColor,
        );
      case HomeNavTab.profile:
        return UserNavGlyph(
          isActive: true,
          userAvatar: userAvatar,
          activeColor: activeColor,
          inactiveColor: inactiveColor,
        );
    }
  }
}

class _SplitUploadFab extends StatefulWidget {
  final VoidCallback? onTap;
  final bool isCompact;

  const _SplitUploadFab({this.onTap, this.isCompact = false});

  @override
  State<_SplitUploadFab> createState() => _SplitUploadFabState();
}

class _SplitUploadFabState extends State<_SplitUploadFab> {
  bool _isPressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _isPressed = true),
      onTapUp: (_) => setState(() => _isPressed = false),
      onTapCancel: () => setState(() => _isPressed = false),
      onTap: () {
        HapticFeedback.mediumImpact();
        widget.onTap?.call();
      },
      child: AnimatedScale(
        scale: _isPressed ? 0.93 : 1.0,
        duration: const Duration(milliseconds: 120),
        curve: Curves.easeOut,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          width: widget.isCompact ? 48.0 : 54.0,
          height: widget.isCompact ? 48.0 : 54.0,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Color(0xFF269DFF),
                Color(0xFF008BFF),
              ],
            ),
            border: Border.all(
              color: Colors.white.withValues(alpha: 0.28),
              width: 1.0,
            ),
          ),
          child: const Center(
            child: Icon(
              Icons.add_rounded,
              color: Colors.white,
              size: 25.0,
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
  final bool isCompact;
  final String label;
  final Widget glyph;
  final VoidCallback onTap;

  const _DockTabItem({
    required this.isActive,
    this.isCompact = false,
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
            height: widget.isCompact ? 42.0 : 56.0,
            padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 2.0),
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

                AnimatedSize(
                  duration: const Duration(milliseconds: 200),
                  curve: Curves.easeOutCubic,
                  child: widget.isCompact
                      ? const SizedBox.shrink()
                      : Padding(
                          padding: const EdgeInsets.only(top: 2.0),
                          child: AnimatedDefaultTextStyle(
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
