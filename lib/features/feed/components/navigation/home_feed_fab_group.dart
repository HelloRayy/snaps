import 'package:flutter/material.dart';
import 'package:snapan_market/features/create_post/models/create_post_types.dart';
import 'package:snapan_market/features/feed/components/navigation/floating_plus_squircle_button.dart';
import 'package:snapan_market/features/feed/components/navigation/home_bottom_nav_bar.dart';

class HomeFeedFabGroup extends StatelessWidget {
  final HomeNavTab currentNavTab;
  final AnimationController fabAnimationController;
  final Animation<double>? fabAnimation;
  final double fabBottomVisible;
  final ValueChanged<PostMode> onCreatePost;

  const HomeFeedFabGroup({
    super.key,
    required this.currentNavTab,
    required this.fabAnimationController,
    required this.fabAnimation,
    required this.fabBottomVisible,
    required this.onCreatePost,
  });

  @override
  Widget build(BuildContext context) {
    return Positioned(
      right: 20.0,
      bottom: fabBottomVisible,
      child: AnimatedBuilder(
        animation: fabAnimationController,
        builder: (context, _) {
          final double fabProgress = fabAnimation?.value ?? 1.0;
          final bool isHomeTab = currentNavTab == HomeNavTab.home;
          final double effectiveProgress = isHomeTab ? fabProgress : 0.0;
          final double fabOffsetY = (1.0 - effectiveProgress) * 32.0;
          final double fabScale = 0.72 + 0.28 * effectiveProgress;
          final double fabOpacity = effectiveProgress.clamp(0.0, 1.0);

          return IgnorePointer(
            ignoring: !isHomeTab || fabProgress < 0.2,
            child: Opacity(
              opacity: fabOpacity,
              child: Transform.translate(
                offset: Offset(0, fabOffsetY),
                child: Transform.scale(
                  scale: fabScale,
                  alignment: Alignment.bottomRight,
                  child: FloatingPlusSquircleButton(
                    onTap: () => onCreatePost(PostMode.thread),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
