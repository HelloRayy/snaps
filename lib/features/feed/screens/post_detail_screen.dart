import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/components/glass_toolbar_top.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/core/services/device_security_service.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/constants/app_constants.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/snaps_toast.dart';
import 'package:snapan_market/core/utils/share_helper.dart';
import 'package:snapan_market/features/feed/components/post_card/market_post_card.dart';
import 'package:snapan_market/features/feed/components/lightbox/media_lightbox_dialog.dart';
import 'package:snapan_market/features/feed/components/detail/post_detail_bottom_bar.dart';
import 'package:snapan_market/features/feed/components/detail/post_detail_comments_header.dart';
import 'package:snapan_market/features/feed/components/detail/post_detail_comments_list.dart';
import 'package:snapan_market/features/feed/controllers/post_detail_controller.dart';
import 'package:snapan_market/features/feed/models/market_post_model.dart';
import 'package:snapan_market/features/feed/utils/social_commerce_navigator.dart';
import 'package:snapan_market/features/profile/screens/profile_screen.dart';
import 'package:snapan_market/features/search/screens/search_screen.dart';

/// Focused single post detail view with author thread continuation, comments, and buyer actions.
class PostDetailScreen extends StatefulWidget {
  final MarketPostModel post;
  final ValueChanged<MarketPostModel>? onLikeToggle;
  final ValueChanged<MarketPostModel>? onBookmarkToggle;
  final ValueChanged<MarketPostModel>? onRepostToggle;
  final ValueChanged<MarketPostModel>? onDeletePost;

  const PostDetailScreen({
    super.key,
    required this.post,
    this.onLikeToggle,
    this.onBookmarkToggle,
    this.onRepostToggle,
    this.onDeletePost,
  });

  @override
  State<PostDetailScreen> createState() => _PostDetailScreenState();
}

class _PostDetailScreenState extends State<PostDetailScreen> {
  late final PostDetailController _controller;
  CommentSortOrder _selectedSort = CommentSortOrder.newest;
  final ScrollController _scrollController = ScrollController();

  bool get _isProductMode =>
      AppConstants.enableCommerceMode && _controller.post.isProduct;

  List<PostCommentModel> get _sortedComments {
    final list = List<PostCommentModel>.from(_controller.comments);
    switch (_selectedSort) {
      case CommentSortOrder.newest:
        return list;
      case CommentSortOrder.top:
        list.sort((a, b) => b.likesCount.compareTo(a.likesCount));
        return list;
      case CommentSortOrder.oldest:
        return list.reversed.toList();
    }
  }

  int get _totalCommentsCount {
    final chainCount = _controller.post.threadChain.length;
    int directCount = _controller.comments.length;
    for (final c in _controller.comments) {
      directCount += c.replies.length;
    }
    return chainCount + directCount;
  }

  @override
  void initState() {
    super.initState();
    _controller = PostDetailController(post: widget.post);
    _controller.addListener(_onControllerUpdate);
    _trackPostView();
  }

  /// Rekam view secara atomic & non-blocking untuk 1 device unik
  void _trackPostView() {
    Future.microtask(() async {
      try {
        final deviceId = await DeviceSecurityService.instance.getDeviceId();
        final updatedViews = await SupabaseService.instance.recordPostView(
          widget.post.id,
          deviceId: deviceId,
        );
        if (updatedViews != null && mounted) {
          setState(() {
            _controller.post = _controller.post.copyWith(viewsCount: updatedViews);
          });
        }
      } catch (e) {
        debugPrint('Error tracking post view: $e');
      }
    });
  }

  void _onControllerUpdate() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerUpdate);
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _handleBuyAction() {
    SocialCommerceNavigator.openDirectMessage(
      context,
      _controller.post,
      hasBottomNav: false,
    );
  }

  void _handleImageClick(List<String> images, int index) {
    MediaLightboxDialog.show(
      context: context,
      images: images,
      initialIndex: index,
      post: _controller.post,
      onLikeToggle: widget.onLikeToggle,
      onRepostToggle: widget.onRepostToggle,
    );
  }

  void _navigateToProfile(String username) {
    final cleanUsername = username.trim().replaceAll('@', '');
    if (cleanUsername.isEmpty) return;
    Navigator.push(
      context,
      AppSlidePageRoute(
        builder: (_) => ProfileScreen(
          username: cleanUsername,
          onBack: () => Navigator.pop(context),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final post = _controller.post.copyWith(
      comments: _controller.comments,
      commentsCount: _totalCommentsCount,
    );

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        Navigator.pop(context, {'updatedPost': post});
      },
      child: Scaffold(
        backgroundColor: AppColors.adaptiveCanvas(context),
        appBar: GlassToolbarTop(
          leadingIcon: CupertinoIcons.chevron_back,
          leadingTooltip: 'Kembali',
          onLeadingTap: () => Navigator.pop(context, {'updatedPost': post}),
          title: 'Postingan',
          showVerifiedBadge: false,
          trailingActions: [
            GlassToolbarAction(
              icon: CupertinoIcons.share,
              tooltip: 'Bagikan postingan',
              onTap: () => ShareHelper.sharePost(context, post),
            ),
            GlassToolbarAction(
              icon: CupertinoIcons.ellipsis,
              tooltip: 'Menu lainnya',
              onTap: () => _controller.showSubmenu(
                context: context,
                onBookmarkToggle: widget.onBookmarkToggle,
                onDeletePost: widget.onDeletePost,
              ),
            ),
          ],
        ),
      body: GestureDetector(
        onTap: () => FocusScope.of(context).unfocus(),
        behavior: HitTestBehavior.opaque,
        child: Stack(
          fit: StackFit.expand,
          children: [
            SingleChildScrollView(
              controller: _scrollController,
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  MarketPostCard(
                    item: post,
                    variant: 'detail',
                    onUserClick: _navigateToProfile,
                    onLikeToggle: (updated) {
                      setState(() => _controller.post = updated);
                      if (widget.onLikeToggle != null) {
                        widget.onLikeToggle!(updated);
                      } else {
                        SupabaseService.instance.togglePostLike(updated.id, !updated.isLiked);
                      }
                    },
                    onRepostToggle: (updated) {
                      setState(() => _controller.post = updated);
                      widget.onRepostToggle?.call(updated);
                    },
                    onDeletePost: (item) {
                      Navigator.of(context).pop({'deleted': true, 'postId': item.id});
                      if (widget.onDeletePost != null) {
                        widget.onDeletePost!(item);
                      } else {
                        SupabaseService.instance.deletePost(item.id);
                      }
                    },
                    onImageClick: (item, idx) => _handleImageClick(item.images, idx),
                    onVotePoll: (item, optionIds) => _controller.votePoll(optionIds),
                    onBuyNowClick: (item) => SocialCommerceNavigator.openDirectMessage(context, item, hasBottomNav: false),
                    onTopicClick: (tag) => Navigator.push(
                      context,
                      AppSlidePageRoute(
                        builder: (_) => SearchScreen(
                          initialQuery: tag,
                          onBack: () => Navigator.pop(context),
                        ),
                      ),
                    ),
                  ),
                  if (post.isSoldOut && post.soldToName != null && post.soldToName!.isNotEmpty)
                    Container(
                      margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        color: AppColors.primaryPastel,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
                      ),
                      child: Row(
                        children: [
                          const Icon(CupertinoIcons.checkmark_seal_fill, size: 16, color: AppColors.primary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Terjual kepada ${post.soldToName}',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: AppColors.primary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  PostDetailCommentsHeader(
                    isProductMode: _isProductMode,
                    totalCount: _totalCommentsCount,
                    selectedSort: _selectedSort,
                    onSortChanged: (val) => setState(() => _selectedSort = val),
                  ),
                  PostDetailCommentsList(
                    post: post,
                    comments: _sortedComments,
                    isLoadingComments: _controller.isLoadingComments,
                    isProductMode: _isProductMode,
                    onLikeToggle: _controller.toggleCommentLike,
                    onReplyClick: (u, [cId]) => _controller.setReply(u, cId),
                    onImageClick: _handleImageClick,
                    onDeleteComment: (cId) => _controller.deleteComment(context, cId),
                    onUserClick: _navigateToProfile,
                  ),
                  const SizedBox(height: 100.0),
                ],
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: PostDetailBottomBar(
                isProductMode: _isProductMode,
                isCommentingActive: _controller.isCommentingActive,
                post: post,
                replyToUser: _controller.replyToUser,
                onBuyClick: _handleBuyAction,
                onCancelReply: () => _controller.cancelReply(_isProductMode),
                onSubmitComment: (content) => _controller.addComment(context, content, _isProductMode),
                onSubmitCommentWithMedia: (content, images) =>
                    _controller.addCommentWithMedia(context, content, images, _isProductMode),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
}
