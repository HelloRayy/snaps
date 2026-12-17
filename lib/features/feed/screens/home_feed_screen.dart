import 'package:flutter/material.dart';
import 'package:wechat_assets_picker/wechat_assets_picker.dart';
import 'package:snapan_market/core/components/notification_guide_bottom_sheet.dart';
import 'package:snapan_market/core/components/update_info_bottom_sheet.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/core/services/app_update_service.dart';
import 'package:snapan_market/core/services/global_notification_service.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/theme/app_animations.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/snaps_toast.dart';
import 'package:snapan_market/features/activity/screens/activity_screen.dart';
import 'package:snapan_market/features/auth/components/auth_prompt_overlay.dart';
import 'package:snapan_market/features/auth/screens/auth_screen.dart';
import 'package:snapan_market/features/create_post/models/create_post_types.dart';
import 'package:snapan_market/features/create_post/screens/create_post_modal.dart';
import 'package:snapan_market/features/feedback/components/bug_report_bottom_sheet.dart';
import 'package:snapan_market/features/feed/components/navigation/appearance_bottom_sheet.dart';
import 'package:snapan_market/features/feed/components/navigation/home_dock_overlay.dart';
import 'package:snapan_market/features/feed/components/navigation/home_feed_header.dart';
import 'package:snapan_market/features/feed/components/home_feed_scrollable_list.dart';
import 'package:snapan_market/features/feed/components/navigation/home_feed_tab_switch.dart';
import 'package:snapan_market/features/feed/components/navigation/home_menu_popover.dart';
import 'package:snapan_market/features/feed/components/navigation/home_nav_drawer.dart';
import 'package:snapan_market/features/feed/components/navigation/home_nav_tab_switcher.dart';
import 'package:snapan_market/features/feed/components/lightbox/media_lightbox_dialog.dart';
import 'package:snapan_market/features/feed/controllers/home_feed_controller.dart';
import 'package:snapan_market/features/feed/models/market_post_model.dart';
import 'package:snapan_market/features/feed/screens/post_detail_screen.dart';
import 'package:snapan_market/features/feed/utils/social_commerce_navigator.dart';
import 'package:snapan_market/features/messages/screens/direct_messages_screen.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';
import 'package:snapan_market/features/profile/screens/liked_posts_screen.dart';
import 'package:snapan_market/features/profile/screens/profile_screen.dart';
import 'package:snapan_market/features/search/screens/search_screen.dart';

/// Main Home Feed Screen (<300 lines orchestrator).
class HomeFeedScreen extends StatefulWidget {
  final VoidCallback? onLogout;

  const HomeFeedScreen({super.key, this.onLogout});

  @override
  State<HomeFeedScreen> createState() => _HomeFeedScreenState();
}

class _HomeFeedScreenState extends State<HomeFeedScreen>
    with TickerProviderStateMixin {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey<ProfileScreenState> _profileKey = GlobalKey<ProfileScreenState>();
  final GlobalKey<HomeFeedScrollableListState> _feedListKey = GlobalKey<HomeFeedScrollableListState>();
  final ScrollController _scrollController = ScrollController();
  final HomeFeedController _feedController = HomeFeedController();

  AnimationController? _fabAnimationController;
  Animation<double>? _fabAnimation;
  FeedTab _activeTab = FeedTab.forYou;
  HomeNavTab _currentNavTab = HomeNavTab.home;
  bool _isFabVisible = true;
  final ValueNotifier<bool> _isNavCompact = ValueNotifier<bool>(false);
  double _lastScrollOffset = 0.0;

  @override
  void initState() {
    super.initState();
    _initAnimations();
    _scrollController.addListener(_onFeedScroll);
    _feedController.init();
    _feedController.addListener(() {
      if (mounted) setState(() {});
    });

    // Defer non-critical background work until after splash transition finishes
    // to keep the startup animation locked at 60/120 FPS.
    Future.delayed(const Duration(milliseconds: 2200), () {
      if (!mounted) return;
      DirectMessagesService.instance.loadConversations();
      PhotoManager.requestPermissionExtend();
      _checkForAppUpdate();
    });
  }


  void _initAnimations() {
    _fabAnimationController ??= AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 240),
      value: 1.0,
    );
    _fabAnimation = CurvedAnimation(
      parent: _fabAnimationController!,
      curve: const Cubic(0.22, 1.0, 0.36, 1.0),
      reverseCurve: const Cubic(0.32, 0.0, 0.67, 0.0),
    );
  }

  Future<void> _checkForAppUpdate() async {
    try {
      final update = await AppUpdateService.instance.checkForUpdate(isManual: false);
      if (update != null && mounted) {
        final info = await AppUpdateService.instance.getPackageInfo();
        if (!mounted) return;
        UpdateInfoBottomSheet.show(context, update: update, currentVersionName: info.version);
      }
    } catch (e) {
      debugPrint('Update check error: $e');
    }
  }

  Future<void> _handleManualCheckUpdate() async {
    Navigator.of(context).maybePop();
    try {
      final update = await AppUpdateService.instance.checkForUpdate(isManual: true);
      if (!mounted) return;
      if (update != null) {
        final info = await AppUpdateService.instance.getPackageInfo();
        if (!mounted) return;
        UpdateInfoBottomSheet.show(context, update: update, currentVersionName: info.version);
      } else {
        SnapsToast.show(context, 'Aplikasi Anda sudah versi terbaru.', hasBottomNav: true);
      }
    } catch (e) {
      debugPrint('Manual update check error: $e');
    }
  }

  @override
  void dispose() {
    HomeMenuPopover.dismiss();
    _feedController.dispose();
    _fabAnimationController?.dispose();
    _scrollController.dispose();
    _isNavCompact.dispose();
    super.dispose();
  }

  void _onFeedScroll() {}

  bool _handleScrollNotification(ScrollNotification notification) {
    if (notification.metrics.axis != Axis.vertical) return false;
    if (notification is ScrollUpdateNotification) {
      final offset = notification.metrics.pixels;
      if (offset <= 12.0) {
        if (_isNavCompact.value) _isNavCompact.value = false;
        _lastScrollOffset = 0.0;
        return false;
      }
      final delta = notification.scrollDelta ?? 0.0;
      _lastScrollOffset += delta;
      if (_lastScrollOffset > 20.0) {
        if (!_isNavCompact.value) _isNavCompact.value = true;
        _lastScrollOffset = 0.0;
      } else if (_lastScrollOffset < -20.0) {
        if (_isNavCompact.value) _isNavCompact.value = false;
        _lastScrollOffset = 0.0;
      }
    }
    return false;
  }

  void _hideFab() {
    if (_isFabVisible) {
      _isFabVisible = false;
      _fabAnimationController?.reverse();
    }
  }

  void _showFab() {
    if (!_isFabVisible) {
      _isFabVisible = true;
      _fabAnimationController?.forward();
    }
  }

  void _scrollToTop() {
    _showFab();
    _feedListKey.currentState?.scrollToTop();
    if (_scrollController.hasClients) {
      _scrollController.animateTo(0, duration: const Duration(milliseconds: 300), curve: Curves.easeOutCubic);
    }
  }

  void _handleOpenAuth() {
    Navigator.of(context).maybePop();
    HomeMenuPopover.dismiss();
    Navigator.push(
      context,
      AppSlidePageRoute(
        builder: (context) => AuthScreen(
          onBack: () => Navigator.pop(context),
          onSuccess: () {
            Navigator.pop(context);
            SnapsToast.show(context, 'Selamat datang di Snaps SMKN 8.', hasBottomNav: true);
            _feedController.fetchPosts(isRefresh: true);
          },
        ),
      ),
    );
  }

  void _handleCreatePost([PostMode mode = PostMode.thread]) {
    if (!SupabaseService.instance.isAuthenticated) {
      SnapsToast.show(context, 'Silakan masuk untuk membuat postingan.', hasBottomNav: true, action: SnackBarAction(label: 'Masuk', textColor: Colors.amber, onPressed: _handleOpenAuth));
      return;
    }
    final rawDisplayName = (_feedController.userProfile?['display_name'] as String?)?.trim() ??
        (SupabaseService.instance.currentUser?.userMetadata?['display_name'] as String?)?.trim();
    final rawUsername = (_feedController.userProfile?['username'] as String?)?.trim() ??
        (SupabaseService.instance.currentUser?.userMetadata?['username'] as String?)?.trim();
    final name = (rawDisplayName != null && rawDisplayName.isNotEmpty)
        ? rawDisplayName
        : ((rawUsername != null && rawUsername.isNotEmpty) ? '@$rawUsername' : 'Pengguna');
    final bool isVerified = _feedController.userProfile?['is_verified'] as bool? ?? false;
    CreatePostModal.show(
      context,
      initialMode: mode,
      currentUserName: name,
      currentUserAvatar: _feedController.userProfile?['avatar_url'] as String?,
      isVerified: isVerified,
      onSubmitPost: _feedController.createPost,
    );
  }

  void _handlePostClick(MarketPostModel item) async {
    final result = await Navigator.push(context, AppSlidePageRoute(builder: (context) => PostDetailScreen(post: item, onLikeToggle: _feedController.toggleLike, onBookmarkToggle: _feedController.updatePost, onRepostToggle: _feedController.toggleRepost, onDeletePost: _feedController.deletePost)));
    if (result is Map) {
      if (result['deleted'] == true && result['postId'] is String) {
        _feedController.removePostById(result['postId'] as String);
      } else if (result['updatedPost'] is MarketPostModel) {
        _feedController.updatePost(result['updatedPost'] as MarketPostModel);
      }
    }
  }

  void _handleBuyNow(MarketPostModel post) {
    SocialCommerceNavigator.openDirectMessage(context, post, hasBottomNav: true);
  }

  @override
  Widget build(BuildContext context) {
    if (_fabAnimationController == null || _fabAnimation == null) _initAnimations();
    final bottomPadding = MediaQuery.paddingOf(context).bottom;
    final double fabBottom = (bottomPadding > 0 ? bottomPadding + 8.0 : 18.0) + 62.0 + 12.0;
    final bool isUnauthenticated = SupabaseService.instance.currentUser == null;

    final isDark = Theme.of(context).brightness == Brightness.dark;

    final scaffold = Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.adaptiveCanvas(context),
      extendBody: true,
      drawerScrimColor: Colors.black.withValues(alpha: 0.35),
      drawerEdgeDragWidth: AppAnimations.drawerEdgeDragWidth,
      drawer: HomeNavDrawer(
        userProfile: _feedController.userProfile,
        onAppearanceTap: () {
          Navigator.of(context).maybePop();
          AppearanceBottomSheet.show(context);
        },
        onSettingsTap: () {
          Navigator.of(context).maybePop();
          NotificationGuideBottomSheet.show(context);
        },
        onLikedTap: () {
          Navigator.of(context).maybePop();
          Navigator.push(
            context,
            AppSlidePageRoute(builder: (_) => const LikedPostsScreen()),
          );
        },
        onArchiveTap: () {},
        onReportTap: () {
          Navigator.of(context).maybePop();
          BugReportBottomSheet.show(context);
        },
        onCheckUpdateTap: _handleManualCheckUpdate,
        onAuthTap: _handleOpenAuth,
        onLogout: widget.onLogout,
        onClose: () => Navigator.of(context).maybePop(),
      ),
      appBar: (_currentNavTab == HomeNavTab.messages || _currentNavTab == HomeNavTab.activity)
          ? null
          : HomeFeedHeader(
        isDark: isDark,
        title: switch (_currentNavTab) {
          HomeNavTab.home => 'Snaps.',
          HomeNavTab.messages => 'Chat',
          HomeNavTab.activity => 'Aktivitas',
          HomeNavTab.profile => 'Profil',
        },
        onMenuTap: () {
          AppAnimations.lightImpact();
          _scaffoldKey.currentState?.openDrawer();
        },
        onBackTap: (_currentNavTab != HomeNavTab.home && _currentNavTab != HomeNavTab.profile)
            ? () => setState(() => _currentNavTab = HomeNavTab.home)
            : null,
        onTitleTap: () => _currentNavTab == HomeNavTab.home ? _scrollToTop() : null,
        onSearchTap: () => Navigator.push(context, AppSlidePageRoute(builder: (_) => SearchScreen(onBack: () => Navigator.pop(context)))),
      ),
      body: NotificationListener<ScrollNotification>(
        onNotification: _handleScrollNotification,
        child: Stack(
        children: [
          HomeNavTabSwitcher(
            currentNavTab: _currentNavTab,
            feedTab: ShaderMask(
              blendMode: BlendMode.dstIn,
              shaderCallback: (bounds) {
                final bottomSafe = MediaQuery.paddingOf(context).bottom;
                final fadeStart = (1.0 - ((72.0 + bottomSafe) / bounds.height)).clamp(0.80, 0.96);
                return LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: const [
                    Colors.black,
                    Colors.black,
                    Colors.transparent,
                  ],
                  stops: [0.0, fadeStart, 1.0],
                ).createShader(bounds);
              },
              child: HomeFeedScrollableList(
              onPostUpdated: _feedController.updatePost,
              key: _feedListKey,
              activeTab: _activeTab,
              onTabChanged: (t) => setState(() => _activeTab = t),
              isLoading: _feedController.isLoading,
              isLoadingMore: _feedController.isLoadingMore,
              hasError: _feedController.hasError,
              errorMessage: _feedController.errorMessage,
              allPosts: _feedController.posts,
              pendingNewPostsCount: _feedController.pendingNewPostsCount,
              onShowNewPosts: () {
                _feedController.applyPendingNewPosts();
                _scrollToTop();
              },
              onRefresh: () => _feedController.fetchPosts(isRefresh: true),
              onRetry: () => _feedController.fetchPosts(),
              onLoadMore: _feedController.fetchMorePosts,
              onScrollToTop: _scrollToTop,
              onShowFab: _showFab,
              onHideFab: _hideFab,
              onLikeToggle: _feedController.toggleLike,
              onRepostToggle: _feedController.toggleRepost,
              onPostClick: _handlePostClick,
              onTopicClick: (tag) => Navigator.push(
                context,
                AppSlidePageRoute(
                  builder: (_) => SearchScreen(
                    initialQuery: tag,
                    onBack: () => Navigator.pop(context),
                  ),
                ),
              ),
              onUserClick: (u) => Navigator.push(context, AppSlidePageRoute(builder: (_) => ProfileScreen(username: u, onBack: () => Navigator.pop(context)))),
              onImageClick: (item, idx) => MediaLightboxDialog.show(context: context, images: item.images, initialIndex: idx, post: item, onLikeToggle: _feedController.toggleLike, onRepostToggle: _feedController.toggleRepost, onPostClick: _handlePostClick),
              onDeletePost: _feedController.deletePost,
              onVotePoll: (post, optionIds) => _feedController.votePoll(post.id, optionIds),
              onBuyNowClick: _handleBuyNow,
              onLogout: widget.onLogout,
            ),
            ),
            messagesTab: const DirectMessagesScreen(showBackButton: false, showAppBar: true),
            activityTab: const ActivityScreen(showAppBar: true),
            profileTab: ProfileScreen(
              key: _profileKey,
              showAppBar: false,
              onOpenMenu: () => _scaffoldKey.currentState?.openDrawer(),
              onLogout: widget.onLogout,
            ),
          ),
          if (_currentNavTab == HomeNavTab.home && _feedController.pendingNewPostsCount > 0)
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: Material(
                color: Theme.of(context).scaffoldBackgroundColor,
                child: InkWell(
                  onTap: () {
                    _feedController.applyPendingNewPosts();
                    _scrollToTop();
                  },
                  child: Container(
                    width: double.infinity,
                    constraints: const BoxConstraints(minHeight: 44.0),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: Theme.of(context).brightness == Brightness.dark
                              ? AppColors.darkBorder
                              : AppColors.border,
                          width: 0.8,
                        ),
                      ),
                    ),
                    child: Text(
                      'Tampilkan ${_feedController.pendingNewPostsCount} postingan',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ValueListenableBuilder<bool>(
            valueListenable: GlobalNotificationService.instance.hasUnreadActivity,
            builder: (context, hasUnread, _) {
              return HomeDockOverlay(
                currentNavTab: _currentNavTab,
                fabAnimationController: _fabAnimationController!,
                fabAnimation: _fabAnimation,
                fabBottom: fabBottom,
                hasUnreadActivity: hasUnread,
                isNavCompactListenable: _isNavCompact,
                onExpandNav: () => _isNavCompact.value = false,
                onCreatePost: _handleCreatePost,
                onTabSelected: (tab) {
                  setState(() => _currentNavTab = tab);
                  _isNavCompact.value = false;
                  _showFab();
                  if (tab == HomeNavTab.activity) {
                    GlobalNotificationService.instance.markAllRead();
                  }
                },
                userAvatar: SupabaseService.instance.currentUserProfileNotifier.value?['avatar_url'] as String? ??
                    _feedController.userProfile?['avatar_url'] as String? ??
                    (SupabaseService.instance.currentUser?.userMetadata?['avatar_url'] as String?),
              );
            },
          ),
        ],
      ),
      ),
    );

    if (isUnauthenticated) {
      return Stack(
        fit: StackFit.expand,
        children: [
          scaffold,
          Positioned.fill(child: AuthPromptOverlay(onNavigateToAuth: _handleOpenAuth)),
        ],
      );
    }
    return scaffold;
  }
}
