import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/features/create_post/models/create_post_types.dart';
import 'package:snapan_market/features/feed/components/navigation/home_bottom_nav_bar.dart';
export 'package:snapan_market/features/feed/components/navigation/home_bottom_nav_bar.dart' show HomeNavTab, HomeBottomNavBar;
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';
import 'package:snapan_market/features/search/screens/search_screen.dart';

/// Overlay widget combining FAB Group and HomeBottomNavBar (<60 lines).
class HomeDockOverlay extends StatelessWidget {
  final HomeNavTab currentNavTab;
  final AnimationController fabAnimationController;
  final Animation<double>? fabAnimation;
  final double fabBottom;
  final void Function([PostMode mode]) onCreatePost;
  final ValueChanged<HomeNavTab> onTabSelected;
  final String? userAvatar;
  final bool hasUnreadActivity;
  final ValueListenable<bool>? isNavCompactListenable;
  final VoidCallback? onExpandNav;

  const HomeDockOverlay({
    super.key,
    required this.currentNavTab,
    required this.fabAnimationController,
    required this.fabAnimation,
    required this.fabBottom,
    required this.onCreatePost,
    required this.onTabSelected,
    this.userAvatar,
    this.hasUnreadActivity = false,
    this.isNavCompactListenable,
    this.onExpandNav,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fadeBase = isDark ? const Color(0xFF161717) : Colors.white;

    return Stack(
      children: [
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          height: 112.0,
          child: IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    fadeBase.withValues(alpha: 0.0),
                    fadeBase.withValues(alpha: 0.72),
                  ],
                ),
              ),
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: RepaintBoundary(
            child: AnimatedBuilder(
              animation: DirectMessagesService.instance,
              builder: (context, _) {
                final unreadCount = DirectMessagesService.instance.totalUnreadCount;
                return ValueListenableBuilder<bool>(
                  valueListenable: isNavCompactListenable ?? const AlwaysStoppedAnimation<bool>(false),
                  builder: (context, isCompact, _) {
                    return HomeBottomNavBar(
                      currentTab: currentNavTab,
                      hasUnreadMessages: unreadCount > 0,
                      unreadMessagesCount: unreadCount,
                      hasUnreadActivity: hasUnreadActivity,
                      userAvatar: userAvatar,
                      isCompact: isCompact,
                      onExpandTap: onExpandNav,
                      onSearchTap: () => Navigator.push(
                        context,
                        AppSlidePageRoute(builder: (context) => SearchScreen(onBack: () => Navigator.pop(context))),
                      ),
                      onPostTap: onCreatePost,
                      onTabSelected: onTabSelected,
                    );
                  },
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}
