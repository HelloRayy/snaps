import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/constants/app_constants.dart';
import 'package:snapan_market/core/models/mascot_flair_model.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/snaps_toast.dart';
import 'package:snapan_market/core/utils/mention_text_editing_controller.dart';
import 'package:snapan_market/features/create_post/components/create_post_bottom_sheets.dart';
import 'package:snapan_market/features/create_post/components/create_post_footer_bar.dart';
import 'package:snapan_market/features/create_post/components/create_post_header_bar.dart';
import 'package:snapan_market/features/create_post/components/create_post_image_helper.dart';
import 'package:snapan_market/features/create_post/components/create_post_main_input_block.dart';
import 'package:snapan_market/features/create_post/components/create_post_media_preview.dart';
import 'package:snapan_market/features/create_post/models/create_post_types.dart';
import 'package:snapan_market/features/create_post/services/post_draft_service.dart';

/// Full-Page Screen for Creating Threads & Selling Products (<250 lines orchestrator).
class CreatePostModal extends StatefulWidget {
  final PostMode initialMode;
  final String currentUserName;
  final String currentUserAvatar;
  final MascotFlairModel? initialMascotFlair;
  final Future<bool> Function(Map<String, dynamic>)? onSubmitPost;
  final bool? isVerified;

  const CreatePostModal({
    super.key,
    this.initialMode = PostMode.thread,
    this.currentUserName = '',
    this.currentUserAvatar = '',
    this.initialMascotFlair,
    this.onSubmitPost,
    this.isVerified,
  });

  static Future<void> show(
    BuildContext context, {
    PostMode initialMode = PostMode.thread,
    String? currentUserName,
    String? currentUserAvatar,
    MascotFlairModel? initialMascotFlair,
    Future<bool> Function(Map<String, dynamic>)? onSubmitPost,
    bool? isVerified,
  }) {
    return Navigator.of(context).push(
      PageRouteBuilder(
        opaque: true,
        fullscreenDialog: true,
        pageBuilder: (context, _, _) => CreatePostModal(
          initialMode: initialMode,
          currentUserName: currentUserName ?? '',
          currentUserAvatar: currentUserAvatar ?? '',
          initialMascotFlair: initialMascotFlair,
          onSubmitPost: onSubmitPost,
          isVerified: isVerified,
        ),
        transitionsBuilder: (context, animation, _, child) => SlideTransition(
          position: Tween<Offset>(begin: const Offset(0.0, 1.0), end: Offset.zero).animate(
            CurvedAnimation(parent: animation, curve: const Cubic(0.25, 1.0, 0.5, 1.0), reverseCurve: Curves.easeInCubic),
          ),
          child: child,
        ),
        transitionDuration: const Duration(milliseconds: 350),
        reverseTransitionDuration: const Duration(milliseconds: 300),
      ),
    );
  }

  @override
  State<CreatePostModal> createState() => _CreatePostModalState();
}

class _CreatePostModalState extends State<CreatePostModal> {
  late PostMode _postMode;
  final ScrollController _scrollController = ScrollController();
  final MentionTextEditingController _captionController = MentionTextEditingController();
  final GlobalKey _topicTriggerKey = GlobalKey();
  final GlobalKey _mascotTriggerKey = GlobalKey();

  final List<String> _images = [];
  TopicOption? _selectedTopic;
  SchoolPlace? _selectedLocation;
  SnapsSticker? _selectedSticker;
  MascotFlairModel? _selectedMascotFlair;
  bool _isMascotDropdownOpen = false;
  bool _showPoll = false;
  bool _showEmojiBar = false;
  final List<TextEditingController> _pollOptionControllers = [TextEditingController(), TextEditingController(), TextEditingController()];
  Duration _pollDeadlineDuration = const Duration(hours: 24);
  bool _pollAllowChangeVote = true;
  String _audiencePrivacy = 'Semua orang dapat membalas';
  bool _isSubmitting = false;
  double _uploadProgress = 0.0;
  String? _uploadStatusText;
  bool _showSellingIntentBanner = false;

  bool get _canUseMascot =>
      (SupabaseService.instance.currentUserProfileNotifier.value?['can_use_mascot'] as bool?) ?? true;
  bool get _isVerified {
    if (widget.isVerified != null) return widget.isVerified!;
    try {
      return SupabaseService.instance.currentUserProfileNotifier.value?['is_verified'] == true;
    } catch (_) {
      return false;
    }
  }


  @override
  void initState() {
    super.initState();
    _postMode = AppConstants.enableCommerceMode ? widget.initialMode : PostMode.thread;
    _initMascotFlair();

    if (AppConstants.enableCommerceMode) {
      _captionController.addListener(_checkSellingIntent);
    }
    _captionController.addListener(() => setState(() {}));
    _restoreDraftIfAvailable();
  }

  Future<void> _restoreDraftIfAvailable() async {
    final draft = await PostDraftService.loadDraft();
    if (draft == null || !mounted) return;
    setState(() {
      if (draft.caption.isNotEmpty) {
        _captionController.text = draft.caption;
      }
      if (draft.imagePaths.isNotEmpty) {
        _images
          ..clear()
          ..addAll(draft.imagePaths);
      }
      if (draft.isProduct && AppConstants.enableCommerceMode) {
        _postMode = PostMode.product;
      }
    });
  }

  bool get _hasUnsavedContent =>
      _captionController.text.trim().isNotEmpty || _images.isNotEmpty;

  Future<void> _handleClose() async {
    if (_isSubmitting) return;
    if (!_hasUnsavedContent) {
      if (mounted) Navigator.of(context).pop();
      return;
    }

    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        final bgColor = isDark ? const Color(0xFF1A1A1A) : Colors.white;
        final cardColor = isDark ? const Color(0xFF262626) : const Color(0xFFF3F4F6);
        final textColor = isDark ? Colors.white : const Color(0xFF111827);
        final mutedColor = isDark ? const Color(0xFF9CA3AF) : const Color(0xFF6B7280);
        final dividerColor = isDark ? const Color(0xFF333333) : const Color(0xFFE5E7EB);

        return Container(
          decoration: BoxDecoration(
            color: bgColor,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24.0)),
          ),
          padding: EdgeInsets.fromLTRB(
            16.0,
            10.0,
            16.0,
            MediaQuery.of(ctx).padding.bottom + 16.0,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 36.0,
                height: 4.0,
                decoration: BoxDecoration(
                  color: isDark ? const Color(0xFF404040) : const Color(0xFFD1D5DB),
                  borderRadius: BorderRadius.circular(2.0),
                ),
              ),
              const SizedBox(height: 16.0),
              Text(
                'Simpan sebagai draf?',
                style: TextStyle(
                  fontSize: 16.0,
                  fontWeight: FontWeight.w700,
                  color: textColor,
                ),
              ),
              const SizedBox(height: 4.0),
              Text(
                'Postingan yang belum dikirim bisa dilanjutkan nanti.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13.0, color: mutedColor),
              ),
              const SizedBox(height: 16.0),
              Container(
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: BorderRadius.circular(16.0),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InkWell(
                      onTap: () => Navigator.of(ctx).pop('save'),
                      borderRadius: const BorderRadius.vertical(top: Radius.circular(16.0)),
                      child: SizedBox(
                        width: double.infinity,
                        height: 50.0,
                        child: Center(
                          child: Text(
                            'Simpan Draf',
                            style: TextStyle(
                              fontSize: 15.0,
                              fontWeight: FontWeight.w600,
                              color: AppColors.primary,
                            ),
                          ),
                        ),
                      ),
                    ),
                    Divider(height: 1.0, thickness: 1.0, color: dividerColor),
                    InkWell(
                      onTap: () => Navigator.of(ctx).pop('discard'),
                      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(16.0)),
                      child: const SizedBox(
                        width: double.infinity,
                        height: 50.0,
                        child: Center(
                          child: Text(
                            'Buang',
                            style: TextStyle(
                              fontSize: 15.0,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFFEF4444),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10.0),
              InkWell(
                onTap: () => Navigator.of(ctx).pop('cancel'),
                borderRadius: BorderRadius.circular(16.0),
                child: Container(
                  width: double.infinity,
                  height: 50.0,
                  decoration: BoxDecoration(
                    color: cardColor,
                    borderRadius: BorderRadius.circular(16.0),
                  ),
                  child: Center(
                    child: Text(
                      'Batal',
                      style: TextStyle(
                        fontSize: 15.0,
                        fontWeight: FontWeight.w600,
                        color: textColor,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );

    if (!mounted) return;
    if (action == 'discard') {
      await PostDraftService.clearDraft();
      if (mounted) Navigator.of(context).pop();
    } else if (action == 'save') {
      await PostDraftService.saveDraft(
        PostDraftData(
          caption: _captionController.text,
          topic: _selectedTopic?.name,
          isProduct: _postMode == PostMode.product,
          codLocation: _selectedLocation?.name,
          imagePaths: List<String>.from(_images),
        ),
      );
      if (mounted) {
        Navigator.of(context).pop();
        SnapsToast.success(context, 'Draf disimpan', hasBottomNav: true);
      }
    }
  }

  void _initMascotFlair() {
    if (widget.initialMascotFlair != null) {
      _selectedMascotFlair = widget.initialMascotFlair;
    } else {
      final profile = SupabaseService.instance.currentUserProfileNotifier.value;
      if (profile?['mascot_flair'] != null && profile!['mascot_flair'] is Map) {
        _selectedMascotFlair = MascotFlairModel.fromJson(Map<String, dynamic>.from(profile['mascot_flair'] as Map));
      } else {
        _selectedMascotFlair = null;
      }
    }
  }


  @override
  void dispose() {
    for (final c in [_scrollController, _captionController, ..._pollOptionControllers]) {
      c.dispose();
    }
    super.dispose();
  }

  void _checkSellingIntent() {
    if (!AppConstants.enableCommerceMode) {
      if (_showSellingIntentBanner) setState(() => _showSellingIntentBanner = false);
      return;
    }
    if (_postMode == PostMode.product) {
      if (_showSellingIntentBanner) setState(() => _showSellingIntentBanner = false);
      return;
    }
    final text = _captionController.text.toLowerCase();
    const sellingKeywords = ['jual', 'dijual', 'wts', 'preloved', 'harga', 'rp', 'stok', 'ready', 'beli'];
    final hasKeyword = sellingKeywords.any((kw) => text.contains(kw));
    if (hasKeyword != _showSellingIntentBanner) {
      setState(() => _showSellingIntentBanner = hasKeyword);
    }
  }

  Future<void> _handlePickImage() async {
    if (_images.length >= 5) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Maksimal 5 foto per postingan'), behavior: SnackBarBehavior.floating));
      return;
    }
    final picked = await CreatePostImageHelper.pickImages(context, remaining: 5 - _images.length);
    if (picked != null && mounted) {
      setState(() {
        for (final path in picked) {
          if (!_images.contains(path)) {
            _images.add(path);
          }
        }
      });
    }
  }

  void _handleReorderImage(int oldIndex, int newIndex) {
    setState(() {
      if (oldIndex < newIndex) {
        newIndex -= 1;
      }
      final item = _images.removeAt(oldIndex);
      _images.insert(newIndex, item);
    });
  }

  bool get _canSubmit {
    if (_postMode == PostMode.product) {
      return _images.isNotEmpty && _captionController.text.trim().isNotEmpty;
    }
    final hasPoll = _showPoll &&
        _pollOptionControllers.where((c) => c.text.trim().isNotEmpty).length >= 2;
    return _captionController.text.trim().isNotEmpty ||
        _images.isNotEmpty ||
        _selectedSticker != null ||
        hasPoll;
  }

  Future<void> _handleSubmit() async {
    if (_postMode == PostMode.product && _images.isEmpty) {
      SnapsToast.error(
        context,
        'Wajib tambahkan minimal 1 foto barang jualan.',
        hasBottomNav: false,
      );
      return;
    }
    if (!_canSubmit) return;
    setState(() {
      _isSubmitting = true;
      _uploadProgress = 0.0;
      _uploadStatusText = _images.isNotEmpty ? 'Menyiapkan media...' : 'Mempublikasikan...';
    });

    final uploadResult = await CreatePostImageHelper.uploadAllImages(
      _images,
      onProgress: (completed, total, progress) {
        if (mounted) {
          setState(() {
            _uploadProgress = progress;
            _uploadStatusText = 'Mengunggah media ($completed/$total)...';
          });
        }
      },
    );

    if (uploadResult.hasFailures) {
      if (mounted) {
        setState(() {
          _images
            ..clear()
            ..addAll(uploadResult.resolvedItems);
          _isSubmitting = false;
        });
        SnapsToast.error(
          context,
          '${uploadResult.failedCount} foto gagal diunggah. Cek koneksi lalu ketuk Posting lagi.',
          hasBottomNav: false,
        );
      }
      return;
    }

    final uploadedImages = List<String>.from(uploadResult.uploadedUrls);
    final isProduct = _postMode == PostMode.product;

    if (_selectedSticker != null) {
      try {
        final byteData = await rootBundle.load(_selectedSticker!.assetPath);
        final bytes = byteData.buffer.asUint8List();
        final stickerUrl = await SupabaseService.instance.uploadImage(
          bytes: bytes,
          fileName: 'sticker_${_selectedSticker!.id}_${DateTime.now().millisecondsSinceEpoch}.webp',
          bucket: 'market-media',
        );
        if (stickerUrl == null) {
          if (mounted) {
            setState(() => _isSubmitting = false);
            SnapsToast.error(
              context,
              'Gagal mengunggah stiker. Coba lagi.',
              hasBottomNav: false,
            );
          }
          return;
        }
        uploadedImages.add(stickerUrl);
      } catch (e) {
        if (mounted) {
          setState(() => _isSubmitting = false);
          SnapsToast.error(
            context,
            'Gagal mengunggah stiker. Coba lagi.',
            hasBottomNav: false,
          );
        }
        return;
      }
    }

    Map<String, dynamic>? pollData;
    if (_showPoll && !isProduct) {
      final validOptions = _pollOptionControllers
          .map((c) => c.text.trim())
          .where((t) => t.isNotEmpty)
          .toList();

      if (validOptions.length >= 2) {
        pollData = {
          'id': 'poll-${DateTime.now().millisecondsSinceEpoch}',
          'options': validOptions.asMap().entries.map((e) => {
            'id': 'opt-${e.key + 1}',
            'text': e.value,
            'votes_count': 0,
          }).toList(),
          'total_votes': 0,
          'is_multiple_choice': false,
          'allow_change_vote': _pollAllowChangeVote,
          'expires_at': DateTime.now().add(_pollDeadlineDuration).toUtc().toIso8601String(),
          'is_closed': false,
        };
      }
    }

    final captionText = _captionController.text.trim();
    final firstLineTitle = captionText.split('\n').first.trim();
    final payload = {
      'postType': isProduct ? 'product' : 'thread',
      'caption': captionText,
      'title': isProduct
          ? (firstLineTitle.isNotEmpty ? firstLineTitle : 'Produk Jualan')
          : captionText,
      'price': isProduct ? 0 : null,
      'stock': isProduct ? 1 : null,
      'description': isProduct ? captionText : null,
      'images': uploadedImages,
      'locationTag': _selectedLocation?.name ?? 'SMKN 8 Semarang',
      'topicTag': _selectedTopic?.name,
      'subThreads': <Map<String, dynamic>>[],
      'poll': isProduct ? null : pollData,
      'mascotFlair': _selectedMascotFlair?.toJson(),
      'createdAt': DateTime.now().toIso8601String(),
    };

    final success = await widget.onSubmitPost?.call(payload) ?? false;
    if (mounted) {
      setState(() => _isSubmitting = false);
      if (success) {
        await PostDraftService.clearDraft();
        if (!mounted) return;
        Navigator.of(context).pop();
        SnapsToast.success(
          context,
          isProduct ? 'Produk berhasil diposting!' : 'Utas berhasil diposting!',
          hasBottomNav: false,
        );
      } else {
        SnapsToast.error(
          context,
          'Gagal memposting. Periksa koneksi lalu coba lagi.',
          hasBottomNav: false,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _handleClose();
      },
      child: GestureDetector(
      onTap: () => FocusScope.of(context).unfocus(),
      behavior: HitTestBehavior.opaque,
      child: Scaffold(
        backgroundColor: AppColors.adaptiveCanvas(context),
        resizeToAvoidBottomInset: false,
        body: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              CreatePostHeaderBar(
                postMode: _postMode,
                onCancel: _handleClose,
                onDraftsTap: () {},
                onMoreOptionsTap: () {},
              ),
              Expanded(
                child: Builder(
                  builder: (context) {
                    final keyboardHeight = MediaQuery.viewInsetsOf(context).bottom;
                    return SingleChildScrollView(
                      controller: _scrollController,
                      physics: const BouncingScrollPhysics(),
                      padding: EdgeInsets.fromLTRB(0.0, 12.0, 0.0, keyboardHeight > 0 ? keyboardHeight + 80.0 : 20.0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (_showSellingIntentBanner)
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16.0),
                              child: CreatePostSellingIntentBanner(
                                onSwitchToProduct: () => setState(() {
                                  _postMode = PostMode.product;
                                  _showSellingIntentBanner = false;
                                }),
                              ),
                            ),
                          CreatePostMainInputBlock(
                            postMode: _postMode,
                            currentUserName: widget.currentUserName,
                            currentUserAvatar: widget.currentUserAvatar,
                            isVerified: _isVerified,
                            captionController: _captionController,
                            images: _images,
                            selectedSticker: _selectedSticker,
                            showPoll: _showPoll,
                            showEmojiBar: _showEmojiBar,
                            pollOptionControllers: _pollOptionControllers,
                            selectedTopic: _selectedTopic,
                            topicTriggerKey: _topicTriggerKey,
                            onPickImage: _handlePickImage,
                            onStickerSelected: (s) => setState(() => _selectedSticker = s),
                            onToggleEmoji: () => setState(() => _showEmojiBar = !_showEmojiBar),
                            onTogglePoll: () => setState(() => _showPoll = !_showPoll),
                            onTopicSelected: (t) => setState(() => _selectedTopic = t),
                            onLocationSelected: (l) => setState(() => _selectedLocation = l),
                            onToggleMode: AppConstants.enableCommerceMode
                                ? (isProduct) => setState(() => _postMode = isProduct ? PostMode.product : PostMode.thread)
                                : (_) {},
                            onRemoveImage: (idx) => setState(() => _images.removeAt(idx)),
                            onReorderImage: _handleReorderImage,
                            onAddPollOption: () => setState(() => _pollOptionControllers.add(TextEditingController())),
                            onRemovePollOption: (idx) => setState(() {
                              if (_pollOptionControllers.length > 2) {
                                _pollOptionControllers.removeAt(idx).dispose();
                              } else {
                                _pollOptionControllers[idx].clear();
                              }
                            }),
                            onDismissPoll: () => setState(() {
                              _showPoll = false;
                              for (var c in _pollOptionControllers) { c.clear(); }
                            }),
                            pollDeadlineDuration: _pollDeadlineDuration,
                            onPollDurationChanged: (d) => setState(() => _pollDeadlineDuration = d),
                            pollAllowChangeVote: _pollAllowChangeVote,
                            onPollAllowChangeVoteChanged: (v) => setState(() => _pollAllowChangeVote = v),
                            selectedMascotFlair: _selectedMascotFlair,
                            canUseMascot: _canUseMascot,
                            mascotTriggerKey: _mascotTriggerKey,
                            isMascotDropdownOpen: _isMascotDropdownOpen,
                            onMascotTriggerTap: () async {
                              setState(() => _isMascotDropdownOpen = true);
                              await CreatePostBottomSheets.showMascotPickerPopup(
                                context: context,
                                triggerKey: _mascotTriggerKey,
                                currentFlair: _selectedMascotFlair,
                                onFlairSelected: (f) => setState(() => _selectedMascotFlair = f),
                              );
                              if (mounted) {
                                setState(() => _isMascotDropdownOpen = false);
                              }
                            },
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
              CreatePostFooterBar(
                audiencePrivacy: _audiencePrivacy,
                canSubmit: _canSubmit,
                isSubmitting: _isSubmitting,
                uploadProgress: _uploadProgress,
                uploadStatusText: _uploadStatusText,
                onPrivacyTap: () => CreatePostBottomSheets.showPrivacyPickerBottomSheet(
                  context: context,
                  onPrivacySelected: (p) => setState(() => _audiencePrivacy = p),
                ),
                onSubmit: _handleSubmit,
              ),
            ],
          ),
        ),
      ),
      ),
    );
  }
}
