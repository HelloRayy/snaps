import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'dart:io';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:snapan_market/features/messages/components/chat_floating_header.dart';
import 'package:snapan_market/core/components/avatar/default_profile_avatar.dart';
import 'package:snapan_market/core/components/mascot_flair_badge.dart';
import 'package:snapan_market/core/components/skeleton/chat_conversation_skeleton.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/features/map/screens/campus_map_screen.dart';
import 'package:snapan_market/features/messages/components/chat_composer_bar.dart';
import 'package:snapan_market/features/messages/components/chat_message_actions_sheet.dart';
import 'package:snapan_market/features/messages/components/chat_message_bubble.dart';
import 'package:snapan_market/features/messages/components/chat_options_popover.dart';
import 'package:snapan_market/features/messages/components/chat_product_card.dart';
import 'package:snapan_market/features/messages/components/swipe_to_reply_wrapper.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';
import 'package:snapan_market/features/profile/screens/profile_screen.dart';
import 'package:snapan_market/core/utils/snaps_toast.dart';
import 'package:snapan_market/features/feed/screens/post_detail_screen.dart';

/// Layar ruang obrolan 1-on-1 Direct Messaging (1:1 ActiveChatOverlay.tsx)
class ChatConversationScreen extends StatefulWidget {
  final ConversationModel conversation;
  final String? initialDraft;
  final bool sendProductOnOpen;

  const ChatConversationScreen({
    super.key,
    required this.conversation,
    this.initialDraft,
    this.sendProductOnOpen = false,
  });

  @override
  State<ChatConversationScreen> createState() => _ChatConversationScreenState();
}

class _ChatConversationScreenState extends State<ChatConversationScreen>
    with WidgetsBindingObserver {
  late String _activeConvId;
  late ConversationModel _currentConversation;
  late List<ChatMessageModel> _messages;
  bool _hasSentProductCard = false;
  final ScrollController _scrollController = ScrollController();
  bool _showScrollToBottom = false;
  RealtimeChannel? _messagesSubscription;
  bool _isLoadingProduct = false;
  bool _isLoadingMessages = true;
  ChatMessageModel? _replyingTo;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScrollChanged);
    _currentConversation = widget.conversation;
    _activeConvId = widget.conversation.id;
    DirectMessagesService.instance.activeConversationId = _activeConvId;
    DirectMessagesService.instance.addListener(_onServiceChanged);
    WidgetsBinding.instance.addObserver(this);

    final savedMessages = DirectMessagesService.instance.getMessages(_activeConvId);
    if (savedMessages.isNotEmpty) {
      _messages = List.from(savedMessages);
      _isLoadingMessages = false;
      _scrollToBottom(60, true);
    } else {
      _messages = [];
      _isLoadingMessages = true;
    }

    _initRealtimeChat();

    if (widget.sendProductOnOpen &&
        widget.conversation.productContext != null &&
        widget.conversation.productId != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !_hasSentProductCard) {
          _hasSentProductCard = true;
          _handleSendMessage('', includeProduct: true);
        }
      });
    }
  }

  void _onServiceChanged() {
    if (!mounted) return;
    final resolvedId = DirectMessagesService.instance.resolveConversationId(_activeConvId);
    if (resolvedId != _activeConvId) {
      _resubscribeToNewConversationId(resolvedId);
    }
    final latestConv = DirectMessagesService.instance.findConversationById(resolvedId);
    final updated = DirectMessagesService.instance.getMessages(_activeConvId);
    final wasLoading = _isLoadingMessages;
    setState(() {
      if (latestConv != null && latestConv.productContext != null) {
        _currentConversation = latestConv;
      }
      if (updated.isNotEmpty) {
        _messages = List.from(updated);
        _isLoadingMessages = false;
      }
    });
    if (updated.isNotEmpty) {
      _scrollToBottom(0, wasLoading);
    }
  }

  void _resubscribeToNewConversationId(String newId) {
    _activeConvId = newId;
    DirectMessagesService.instance.activeConversationId = newId;
    final currentUserId = SupabaseService.instance.currentUser?.id ?? '';
    _messagesSubscription?.unsubscribe();
    _messagesSubscription = SupabaseService.instance.subscribeToMessages(
      newId,
      (newRecord) {
        if (!mounted) return;
        final msg = ChatMessageModel.fromJson(newRecord, currentUserId);
        DirectMessagesService.instance.addMessage(
          newId,
          msg,
          conversation: widget.conversation,
        );
        if (!msg.isMe) {
          DirectMessagesService.instance.markAsRead(newId);
        }
        _scrollToBottom();
      },
      onMessageUpdated: (updatedRecord) {
        if (!mounted) return;
        final updatedMsg = ChatMessageModel.fromJson(updatedRecord, currentUserId);
        DirectMessagesService.instance.updateMessage(newId, updatedMsg);
      },
    );
  }

  Future<void> _initRealtimeChat() async {
    final currentUserId = SupabaseService.instance.currentUser?.id ?? '';
    final isUuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', caseSensitive: false);

    // Auto-resolve real UUID if opened with temporary conversation ID
    if (!isUuid.hasMatch(_activeConvId)) {
      String? targetUserId = widget.conversation.user.id;
      if (targetUserId == null) {
        final profile = await SupabaseService.instance.getProfileByUsername(widget.conversation.user.username);
        targetUserId = profile?['id'] as String?;
      }

      if (targetUserId != null) {
        final realId = await SupabaseService.instance.getOrCreateConversation(
          otherUserId: targetUserId,
          productId: widget.conversation.productId,
        );
        if (realId != null && realId != _activeConvId) {
          final oldId = _activeConvId;
          _activeConvId = realId;
          DirectMessagesService.instance.activeConversationId = realId;
          DirectMessagesService.instance.updateConversationId(
            oldId: oldId,
            newId: realId,
          );
        }
      }
    }

    try {
      final live = await DirectMessagesService.instance.loadMessages(_activeConvId);
      if (live.isNotEmpty && mounted) {
        setState(() {
          _messages = List.from(live);
        });
        if (_currentConversation.productContext == null) {
          final lastProductMsg = live.lastWhere(
            (m) => m.productId != null && m.productId!.isNotEmpty,
            orElse: () => live.first,
          );
          final pid = lastProductMsg.productId;
          if (pid != null && pid.isNotEmpty) {
            final post = await SupabaseService.instance.fetchPostById(pid);
            if (post != null && mounted) {
              setState(() {
                _currentConversation = _currentConversation.copyWith(
                  productId: pid,
                  productContext: ProductContext(
                    title: post.title ?? 'Produk',
                    price: (post.price != null && post.price! > 0)
                        ? 'Rp ${post.price}'
                        : 'Diskusi via DM',
                    image: post.images.isNotEmpty ? post.images.first : null,
                  ),
                );
              });
            }
          }
        }
        _scrollToBottom(50, true);
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoadingMessages = false;
        });
      }
    }

    // Subscribe to live realtime messages and read-status updates
    _messagesSubscription?.unsubscribe();
    _messagesSubscription = SupabaseService.instance.subscribeToMessages(
      _activeConvId,
      (newRecord) {
        if (!mounted) return;
        final msg = ChatMessageModel.fromJson(newRecord, currentUserId);
        DirectMessagesService.instance.addMessage(
          _activeConvId,
          msg,
          conversation: widget.conversation,
        );
        // If message is from other user, automatically mark as read
        if (!msg.isMe) {
          DirectMessagesService.instance.markAsRead(_activeConvId);
        }
        _scrollToBottom();
      },
      onMessageUpdated: (updatedRecord) {
        if (!mounted) return;
        final updatedMsg = ChatMessageModel.fromJson(updatedRecord, currentUserId);
        DirectMessagesService.instance.updateMessage(_activeConvId, updatedMsg);
      },
      onMessageDeleted: (deletedId) {
        if (!mounted) return;
        DirectMessagesService.instance.removeMessage(_activeConvId, deletedId);
      },
    );
  }

  @override
  void dispose() {
    final currentActive = DirectMessagesService.instance.activeConversationId;
    if (currentActive == _activeConvId ||
        DirectMessagesService.instance.resolveConversationId(currentActive ?? '') == _activeConvId) {
      DirectMessagesService.instance.activeConversationId = null;
    }
    DirectMessagesService.instance.removeListener(_onServiceChanged);
    _messagesSubscription?.unsubscribe();
    _scrollController.removeListener(_onScrollChanged);
    _scrollController.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }


  @override
  void didChangeMetrics() {
    super.didChangeMetrics();
    _scrollToBottom(150);
  }

  void _onScrollChanged() {
    if (!_scrollController.hasClients) return;
    final pos = _scrollController.position;
    final farFromBottom = (pos.maxScrollExtent - pos.pixels) > 160.0;
    if (farFromBottom != _showScrollToBottom) {
      setState(() => _showScrollToBottom = farFromBottom);
    }
  }

  void _scrollToBottom([int delayMs = 0, bool immediate = false]) {
    void performScroll() {
      if (!mounted) return;
      if (_scrollController.hasClients) {
        final target = _scrollController.position.maxScrollExtent;
        if (immediate) {
          _scrollController.jumpTo(target);
        } else {
          _scrollController.animateTo(
            target,
            duration: const Duration(milliseconds: 250),
            curve: Curves.easeOutCubic,
          );
        }
      }
    }

    if (delayMs > 0) {
      Future.delayed(Duration(milliseconds: delayMs), performScroll);
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) => performScroll());
    }
  }

  void _handleSendMessage(String text, {bool includeProduct = false}) {
    final replying = _replyingTo;
    final replyId = replying?.id;
    final replyText = replying == null
        ? null
        : (replying.text.isNotEmpty
            ? replying.text
            : (replying.images.isNotEmpty ? 'Foto' : 'Pesan'));
    final replySender = replying == null
        ? null
        : (replying.isMe ? 'Anda' : _currentConversation.user.name);
    if (replying != null) {
      setState(() => _replyingTo = null);
    }
    DirectMessagesService.instance.sendMessage(
      conversationId: _activeConvId,
      text: text,
      conversation: _currentConversation,
      includeProductId: includeProduct,
      replyToMessageId: replyId,
      replyToText: replyText,
      replyToSenderName: replySender,
    );
    _scrollToBottom();
  }

  void _handleSendMessageWithMedia(String text, List<String> images) async {
    if (images.isEmpty) {
      _handleSendMessage(text);
      return;
    }

    final shouldSendProduct = !_hasSentProductCard;
    _hasSentProductCard = true;

    final now = DateTime.now();
    final timeStr =
        "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}";
    final replying = _replyingTo;
    final replyId = replying?.id;
    final replyText = replying == null
        ? null
        : (replying.text.isNotEmpty
            ? replying.text
            : (replying.images.isNotEmpty ? 'Foto' : 'Pesan'));
    final replySender = replying == null
        ? null
        : (replying.isMe ? 'Anda' : _currentConversation.user.name);
    if (replying != null) {
      setState(() => _replyingTo = null);
    }
    final tempMsg = ChatMessageModel(
      id: "temp-${now.millisecondsSinceEpoch}",
      senderId: SupabaseService.instance.currentUser?.id ?? "saya",
      text: text,
      images: images,
      timestamp: timeStr,
      isMe: true,
      status: MessageStatus.sending,
      replyToMessageId: replyId,
      replyToText: replyText,
      replyToSenderName: replySender,
    );
    DirectMessagesService.instance
        .addMessage(_activeConvId, tempMsg, conversation: _currentConversation);
    _scrollToBottom();

    try {
      List<String> uploadedUrls = [];
      for (final imgPath in images) {
        final file = File(imgPath);
        if (await file.exists()) {
          final bytes = await file.readAsBytes();
          final url = await SupabaseService.instance.uploadImage(
            bytes: bytes,
            fileName:
                'chat_${DateTime.now().millisecondsSinceEpoch}_${images.indexOf(imgPath)}.jpg',
            bucket: 'market-media',
          );
          if (url != null) {
            uploadedUrls.add(url);
          }
        }
      }

      if (uploadedUrls.isEmpty && text.trim().isEmpty) {
        DirectMessagesService.instance.removeMessage(_activeConvId, tempMsg.id);
        if (mounted) {
          SnapsToast.error(context, 'Gagal mengunggah gambar. Coba lagi.');
        }
        return;
      }

      DirectMessagesService.instance.sendMessage(
        conversationId: _activeConvId,
        text: text,
        conversation: _currentConversation,
        includeProductId: false,
        mediaUrls: uploadedUrls,
        existingTempId: tempMsg.id,
        replyToMessageId: replyId,
        replyToText: replyText,
        replyToSenderName: replySender,
      );
    } catch (e) {
      debugPrint('Error uploading chat media: $e');
      if (text.trim().isEmpty) {
        DirectMessagesService.instance.removeMessage(_activeConvId, tempMsg.id);
        if (mounted) {
          SnapsToast.error(context, 'Gagal mengunggah gambar. Coba lagi.');
        }
      }
    }
  }

  void _handleViewProfile() {
    Navigator.of(context).push(
      AppSlidePageRoute(
        builder: (_) => ProfileScreen(
          username: widget.conversation.user.username,
          onBack: () => Navigator.pop(context),
        ),
      ),
    );
  }

  void _handleReportUser() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text("Laporan terhadap @${widget.conversation.user.username} telah dikirim ke admin sekolah."),
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  Future<void> _handleClearChat() async {
    setState(() {
      _messages.clear();
    });
    await SupabaseService.instance.clearConversationMessages(_activeConvId);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text("Obrolan telah dibersihkan."),
          behavior: SnackBarBehavior.floating,
          duration: Duration(seconds: 2),
        ),
      );
    }
  }

  Future<void> _handleViewProduct() async {
    final productId = _currentConversation.productId;
    if (productId == null || productId.trim().isEmpty) {
      SnapsToast.show(
        context,
        'Produk tidak ditemukan atau telah dihapus',
        hasBottomNav: false,
      );
      return;
    }

    if (_isLoadingProduct) return;
    setState(() => _isLoadingProduct = true);

    try {
      final post = await SupabaseService.instance.fetchPostById(productId);
      if (!mounted) return;

      if (post != null) {
        Navigator.of(context).push(
          AppSlidePageRoute(
            builder: (_) => PostDetailScreen(post: post),
          ),
        );
      } else {
        SnapsToast.show(
          context,
          'Produk tidak ditemukan atau telah dihapus',
          hasBottomNav: false,
        );
      }
    } catch (e) {
      if (mounted) {
        SnapsToast.show(
          context,
          'Produk tidak ditemukan atau telah dihapus',
          hasBottomNav: false,
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoadingProduct = false);
      }
    }
  }

  Widget _buildChatHeader(bool isDark) {
    final user = widget.conversation.user;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 20.0, horizontal: 16.0),
      alignment: Alignment.center,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          AppAvatar(
            avatarUrl: user.avatar,
            size: 64.0,
            name: user.name,
          ),
          const SizedBox(height: 10.0),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Flexible(
                child: Text(
                  user.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 17.0,
                    fontWeight: FontWeight.w600,
                    color: isDark ? Colors.white : const Color(0xFF0F172A),
                    letterSpacing: -0.3,
                  ),
                ),
              ),
              if (user.isVerified) ...[
                const SizedBox(width: 4.0),
                const Icon(
                  CupertinoIcons.checkmark_seal_fill,
                  size: 15.0,
                  color: Color(0xFF225BFF),
                ),
              ],
              if (user.mascotFlair != null) ...[
                const SizedBox(width: 4.0),
                MascotFlairBadge(
                  flair: user.mascotFlair!,
                  size: 26.0,
                ),
              ],
            ],
          ),
          const SizedBox(height: 2.0),
          Text(
            "@${user.username.replaceAll('@', '')}",
            style: TextStyle(
              fontSize: 13.5,
              color: AppColors.adaptiveMuted(context),
              letterSpacing: -0.2,
            ),
          ),
          if (user.classGroup != null && user.classGroup!.isNotEmpty) ...[
            const SizedBox(height: 6.0),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 3.0),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(6.0),
              ),
              child: Text(
                user.classGroup!,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w500,
                  color: isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B),
                ),
              ),
            ),
          ],
          const SizedBox(height: 10.0),
          Text(
            "Ini adalah awal percakapan Anda dengan ${user.name}.",
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 12.0,
              color: isDark ? const Color(0xFF64748B) : const Color(0xFF94A3B8),
            ),
          ),
          const SizedBox(height: 12.0),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? const Color(0xFF0B0F17) : const Color(0xFFF6F7F9);
    final topInset = MediaQuery.paddingOf(context).top;
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final isCardFromMe = _currentConversation.isSender || !_currentConversation.isSeller;
    return Scaffold(
      backgroundColor: bgColor,
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusScope.of(context).unfocus(),
        child: Stack(
          children: [
            Positioned.fill(
              child: ShaderMask(
                blendMode: BlendMode.dstIn,
                shaderCallback: (bounds) {
                  final topEnd = ((topInset + 64.0) / bounds.height).clamp(0.05, 0.30);
                  final bottomStart = (1.0 - ((56.0 + bottomInset) / bounds.height)).clamp(0.75, 0.96);
                  return LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: const [
                      Colors.transparent,
                      Colors.black,
                      Colors.black,
                      Colors.transparent,
                    ],
                    stops: [0.0, topEnd, bottomStart, 1.0],
                  ).createShader(bounds);
                },
                child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 180),
                switchInCurve: Curves.easeOut,
                child: _isLoadingMessages && _messages.isEmpty
                    ? ListView(
                        key: const ValueKey('chat_skeleton'),
                        physics: const NeverScrollableScrollPhysics(),
                        padding: EdgeInsets.fromLTRB(
                          16.0,
                          topInset + 104.0,
                          16.0,
                          14.0,
                        ),
                        children: [
                          if (_currentConversation.productContext != null)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 12.0),
                              child: Align(
                                alignment: isCardFromMe ? Alignment.centerRight : Alignment.centerLeft,
                                child: ChatProductCard(
                                  product: _currentConversation.productContext!,
                                  location: _currentConversation.productContext?.location ?? "Kantin Belakang SMKN 8 Semarang",
                                  shape: isCardFromMe ? ChatProductCardShape.sent : ChatProductCardShape.firstReceived,
                                  isMe: isCardFromMe,
                                  onViewProduct: _isLoadingProduct ? null : _handleViewProduct,
                                  onCheckLocation: null,
                                ),
                              ),
                            ),
                          const SizedBox(
                            height: 460.0,
                            child: ChatConversationSkeleton(),
                          ),
                        ],
                      )
                    : ListView(
                        key: const ValueKey('chat_messages'),
                      controller: _scrollController,
                      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                      padding: EdgeInsets.fromLTRB(
                        16.0,
                        topInset + 104.0,
                        16.0,
                        (_replyingTo != null ? 196.0 : 144.0) + bottomInset,
                      ),
                      children: [
                        for (int i = 0; i < _messages.length; i++) ...[
                          Builder(
                            builder: (context) {
                              final msg = _messages[i];
                              final nextMsg = i + 1 < _messages.length ? _messages[i + 1] : null;
                              final isSameSenderAsNext =
                                  nextMsg != null && nextMsg.isMe == msg.isMe;
                              final bubbleSpacing = isSameSenderAsNext ? 3.0 : 10.0;
                              final repliedMsg = msg.replyToMessageId != null
                                  ? _messages.cast<ChatMessageModel?>().firstWhere(
                                        (m) => m?.id == msg.replyToMessageId,
                                        orElse: () => null,
                                      )
                                  : null;
                              return Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                              if (msg.productId != null &&
                                  msg.productId!.isNotEmpty &&
                                  _currentConversation.productContext != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 4.0, bottom: 8.0),
                                  child: Align(
                                    alignment: msg.isMe
                                        ? Alignment.centerRight
                                        : Alignment.centerLeft,
                                    child: ChatProductCard(
                                      product: _currentConversation.productContext!,
                                      location: _currentConversation.productContext?.location ??
                                          "SMKN 8 Semarang",
                                      shape: msg.isMe
                                          ? ChatProductCardShape.sent
                                          : ChatProductCardShape.firstReceived,
                                      isMe: msg.isMe,
                                      onViewProduct: _isLoadingProduct ? null : _handleViewProduct,
                                      onCheckLocation: null,
                                    ),
                                  ),
                                ),
                              if (msg.text.trim().isNotEmpty ||
                                  msg.images.isNotEmpty ||
                                  msg.productId == null ||
                                  msg.productId!.isEmpty)
                                SwipeToReplyWrapper(
                                  onReply: () => setState(() => _replyingTo = msg),
                                  child: ChatMessageBubble(
                                  message: msg,
                                  bottomSpacing: bubbleSpacing,
                                  repliedMessage: repliedMsg,
                                  repliedSenderName: _currentConversation.user.name,
                                  onLongPressRect: (anchorRect) {
                                    ChatMessageActionsSheet.show(
                                      context: context,
                                      message: msg,
                                      anchorRect: anchorRect,
                                      highlightedBubble: ChatMessageBubble(
                                        message: msg,
                                        bottomSpacing: 0.0,
                                        repliedMessage: repliedMsg,
                                        repliedSenderName: _currentConversation.user.name,
                                      ),
                                      onReply: () => setState(() => _replyingTo = msg),
                                      onEdit: (updatedText) async {
                                        final original = msg;
                                        DirectMessagesService.instance.updateMessage(
                                          _activeConvId,
                                          msg.copyWith(text: updatedText, isEdited: true),
                                        );
                                        final ok = await SupabaseService.instance.editDirectMessage(
                                          conversationId: _activeConvId,
                                          messageId: msg.id,
                                          newText: updatedText,
                                        );
                                        if (!ok && mounted) {
                                          DirectMessagesService.instance.updateMessage(_activeConvId, original);
                                          SnapsToast.error(context, 'Gagal mengedit pesan.');
                                        }
                                      },
                                      onDelete: () async {
                                        final original = msg;
                                        DirectMessagesService.instance.removeMessage(_activeConvId, msg.id);
                                        final ok = await SupabaseService.instance.deleteDirectMessage(
                                          conversationId: _activeConvId,
                                          messageId: msg.id,
                                        );
                                        if (!ok && mounted) {
                                          DirectMessagesService.instance.addMessage(
                                            _activeConvId,
                                            original,
                                            conversation: _currentConversation,
                                          );
                                          SnapsToast.error(context, 'Gagal menghapus pesan.');
                                        }
                                      },
                                    );
                                  },
                                ),
                              ),
                              ],
                            );
                            },
                          ),
                        ],
                      ],
                      ),
                ),
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 175),
                    switchInCurve: const Cubic(0.24, 1.0, 0.4, 1.0),
                    switchOutCurve: Curves.easeOut,
                    transitionBuilder: (child, anim) => FadeTransition(
                      opacity: anim,
                      child: ScaleTransition(
                        scale: Tween<double>(begin: 0.92, end: 1.0).animate(anim),
                        child: child,
                      ),
                    ),
                    child: _showScrollToBottom
                        ? Padding(
                            key: const ValueKey('scroll_bottom_pill'),
                            padding: const EdgeInsets.only(bottom: 8.0),
                            child: GestureDetector(
                              onTap: () {
                                if (!_scrollController.hasClients) return;
                                final target = _scrollController.position.maxScrollExtent;
                                _scrollController
                                    .animateTo(
                                      target,
                                      duration: const Duration(milliseconds: 220),
                                      curve: Curves.easeOutCubic,
                                    )
                                    .then((_) {
                                  if (!mounted || !_scrollController.hasClients) return;
                                  _scrollController.jumpTo(_scrollController.position.maxScrollExtent);
                                  if (_showScrollToBottom) {
                                    setState(() => _showScrollToBottom = false);
                                  }
                                });
                              },
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 7.0),
                                decoration: BoxDecoration(
                                  color: isDark ? AppColors.darkSurface : AppColors.white,
                                  borderRadius: BorderRadius.circular(9999.0),
                                  border: Border.all(
                                    color: isDark ? AppColors.darkBorder : AppColors.border,
                                    width: 1.0,
                                  ),
                                  boxShadow: isDark
                                      ? null
                                      : const [
                                          BoxShadow(
                                            color: Color(0x0D000000),
                                            blurRadius: 8.0,
                                            offset: Offset(0, 2),
                                          ),
                                        ],
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      CupertinoIcons.chevron_down,
                                      size: 14.0,
                                      color: isDark ? AppColors.darkTextPrimary : AppColors.ink,
                                    ),
                                    const SizedBox(width: 6.0),
                                    Text(
                                      'Lompat ke bawah',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w500,
                                        color: isDark ? AppColors.darkTextPrimary : AppColors.ink,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          )
                        : const SizedBox.shrink(),
                  ),
                  ChatComposerBar(
                    initialText: null,
                    replyingTo: _replyingTo,
                    replyingToSenderName: _currentConversation.user.name,
                    onCancelReply: () => setState(() => _replyingTo = null),
                    onSendMessage: _handleSendMessage,
                    onSendMessageWithMedia: _handleSendMessageWithMedia,
                    onTap: () {
                      _scrollToBottom(50);
                      _scrollToBottom(250);
                    },
                  ),
                ],
              ),
            ),
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: ChatFloatingHeader(
                user: widget.conversation.user,
                backgroundColor: bgColor,
                onBack: () => Navigator.of(context).pop(),
                onTapProfile: _handleViewProfile,
                onTapMore: () {
                  ChatOptionsPopover.show(
                    context: context,
                    onViewProfile: _handleViewProfile,
                    onReportUser: _handleReportUser,
                    onClearChat: _handleClearChat,
                  );
                },
              ),
            ),
        ],
      ),
    ),
  );
}
}
