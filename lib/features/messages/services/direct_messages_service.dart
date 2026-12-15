import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:snapan_market/core/services/global_notification_service.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Singleton service to manage live Direct Message conversations & history with Supabase Realtime
class DirectMessagesService extends ChangeNotifier {
  static final DirectMessagesService instance = DirectMessagesService._internal();
  DirectMessagesService._internal();

  final List<ConversationModel> _conversations = [];
  final Map<String, List<ChatMessageModel>> _conversationMessages = {};
  final Map<String, String> _migratedConversationIds = {};
  bool _isFetchingConversations = false;
  String? _activeUserId;
  StreamSubscription<AuthState>? _authSub;
  RealtimeChannel? _globalInboxSub;
  String? activeConversationId;

  List<ConversationModel> get conversations => List.unmodifiable(_conversations);
  bool get isFetchingConversations => _isFetchingConversations;
  int get totalUnreadCount => _conversations.fold<int>(0, (acc, c) => acc + c.unreadCount);

  String resolveConversationId(String id) => _migratedConversationIds[id] ?? id;

  ConversationModel? findConversationById(String id) {
    final resolved = resolveConversationId(id);
    final idx = _conversations.indexWhere((c) => c.id == resolved || c.id == id);
    if (idx != -1) return _conversations[idx];
    return null;
  }

  void init() {
    _authSub?.cancel();
    final currentUser = SupabaseService.instance.currentUser;
    _activeUserId = currentUser?.id;
    if (_activeUserId != null) {
      loadConversations();
      _setupGlobalInboxSubscription(_activeUserId!);
    }
    _authSub = SupabaseService.instance.auth.onAuthStateChange.listen((data) {
      final newUserId = data.session?.user.id;
      if (data.event == AuthChangeEvent.signedOut || newUserId == null) {
        clear();
      } else if (newUserId != _activeUserId) {
        clear();
        _activeUserId = newUserId;
        loadConversations();
        _setupGlobalInboxSubscription(newUserId);
      }
    });
  }

  void _setupGlobalInboxSubscription(String userId) {
    _globalInboxSub?.unsubscribe();
    _globalInboxSub = SupabaseService.instance.subscribeToGlobalInbox(
      onNewMessage: _handleIncomingRealtimeMessage,
      onConversationUpdated: _handleConversationUpdated,
      onMessageUpdated: _handleMessageUpdatedInInbox,
    );
  }

  void _handleMessageUpdatedInInbox(Map<String, dynamic> record) {
    final convId = record['conversation_id']?.toString() ?? '';
    final isRead = record['is_read'] == true;
    if (convId.isEmpty || !isRead) return;

    final resolvedId = resolveConversationId(convId);
    final idx = _conversations.indexWhere((c) => c.id == convId || c.id == resolvedId);
    if (idx != -1 && _conversations[idx].isSender) {
      _conversations[idx] = _conversations[idx].copyWith(
        lastMessageStatus: MessageStatus.read,
      );
      notifyListeners();
    }
  }

  void _handleIncomingRealtimeMessage(Map<String, dynamic> record) async {
    final senderId = record['sender_id']?.toString() ?? '';
    if (senderId == _activeUserId) return;

    final convId = record['conversation_id']?.toString() ?? '';
    final messageText = record['message_text']?.toString() ?? '';
    final messageId = record['id']?.toString() ?? '';
    if (convId.isEmpty) return;

    final currentActive = activeConversationId;
    final isCurrentRoom = currentActive != null &&
        (currentActive == convId || resolveConversationId(currentActive) == convId);
    if (isCurrentRoom) return;

    int convIdx = _conversations.indexWhere((c) => c.id == convId);
    ConversationModel? targetConv;
    if (convIdx != -1) {
      targetConv = _conversations[convIdx].copyWith(
        lastMessage: messageText,
        timestamp: 'Baru saja',
        unreadCount: _conversations[convIdx].unreadCount + 1,
        isSender: false,
      );
      _conversations.removeAt(convIdx);
      _conversations.insert(0, targetConv);
      notifyListeners();
    } else {
      targetConv = await getOrFetchConversation(convId);
      if (targetConv != null) {
        convIdx = _conversations.indexWhere((c) => c.id == convId);
        if (convIdx != -1) {
          _conversations[convIdx] = _conversations[convIdx].copyWith(
            unreadCount: _conversations[convIdx].unreadCount > 0 ? _conversations[convIdx].unreadCount : 1,
            lastMessage: messageText,
            timestamp: 'Baru saja',
            isSender: false,
          );
          notifyListeners();
        }
      }
    }

    String senderName = '';
    String? senderAvatar;

    // 1. Coba ambil dari targetConv jika targetConv adalah pengirim pesan
    if (targetConv != null && targetConv.user.id == senderId) {
      senderName = targetConv.user.name.isNotEmpty
          ? targetConv.user.name
          : (targetConv.user.username.isNotEmpty ? '@${targetConv.user.username}' : '');
      senderAvatar = targetConv.user.avatar;
    }

    // 2. Jika nama/avatar belum valid, fetch langsung profil pengirim asli berdasarkan senderId
    if (senderName.isEmpty || senderAvatar == null || senderAvatar.isEmpty) {
      try {
        final profile = await SupabaseService.instance.getProfile(senderId);
        if (profile != null) {
          final dName = (profile['display_name'] as String?)?.trim();
          final fName = (profile['full_name'] as String?)?.trim();
          final uName = (profile['username'] as String?)?.trim();
          if (senderName.isEmpty) {
            senderName = (dName != null && dName.isNotEmpty)
                ? dName
                : (fName != null && fName.isNotEmpty
                    ? fName
                    : (uName != null && uName.isNotEmpty ? '@$uName' : 'Pesan Masuk'));
          }
          senderAvatar = (profile['avatar_url'] as String?)?.trim();
        }
      } catch (e) {
        debugPrint('[DM Service] Error fetching sender profile for notification: $e');
      }
    }

    if (senderName.isEmpty) senderName = 'Pesan Masuk';

    GlobalNotificationService.instance.showDmBanner(
      messageId: messageId,
      conversationId: convId,
      senderName: senderName,
      senderAvatar: senderAvatar,
      messageText: messageText,
    );
  }

  void _handleConversationUpdated(Map<String, dynamic> record) {
    final convId = record['id']?.toString() ?? '';
    if (convId.isEmpty) return;
    final idx = _conversations.indexWhere((c) => c.id == convId);
    if (idx != -1) {
      final lastMsg = record['last_message']?.toString();
      if (lastMsg != null && lastMsg.isNotEmpty) {
        _conversations[idx] = _conversations[idx].copyWith(lastMessage: lastMsg, timestamp: 'Baru saja');
        notifyListeners();
      }
    }
  }

  Future<ConversationModel?> getOrFetchConversation(String conversationId) async {
    for (final conv in _conversations) {
      if (conv.id == conversationId) return conv;
    }
    final currentUser = SupabaseService.instance.currentUser;
    if (currentUser == null) return null;
    try {
      final raw = await SupabaseService.instance.fetchConversationById(conversationId);
      if (raw != null) {
        final conv = ConversationModel.fromJson(raw, currentUser.id);
        _conversations.insert(0, conv);
        notifyListeners();
        return conv;
      }
    } catch (e) {
      debugPrint('Error getOrFetchConversation: $e');
    }
    return null;
  }

  void clear() {
    _globalInboxSub?.unsubscribe();
    _globalInboxSub = null;
    _migratedConversationIds.clear();
    _conversations.clear();
    _conversationMessages.clear();
    _activeUserId = null;
    _isFetchingConversations = false;
    notifyListeners();
  }

  List<ChatMessageModel> getMessages(String conversationId) => _conversationMessages[conversationId] ?? [];

  Future<void> loadConversations() async {
    final currentUser = SupabaseService.instance.currentUser;
    if (currentUser == null) {
      if (_conversations.isNotEmpty || _conversationMessages.isNotEmpty) clear();
      return;
    }
    if (_isFetchingConversations) return;
    if (_activeUserId != null && _activeUserId != currentUser.id) clear();
    _activeUserId = currentUser.id;

    _isFetchingConversations = true;
    notifyListeners();
    try {
      final records = await SupabaseService.instance.fetchConversations();
      final liveList = records.map((r) => ConversationModel.fromJson(r, currentUser.id)).toList();
      _conversations..clear()..addAll(liveList);
    } catch (e) {
      debugPrint('Error loadConversations: $e');
    } finally {
      _isFetchingConversations = false;
      notifyListeners();
    }
  }

  Future<List<ChatMessageModel>> loadMessages(String conversationId) async {
    final currentUser = SupabaseService.instance.currentUser;
    final currentUserId = currentUser?.id ?? '';
    try {
      final records = await SupabaseService.instance.fetchMessages(conversationId);
      if (records.isNotEmpty) {
        final prevById = <String, ChatMessageModel>{
          for (final m in (_conversationMessages[conversationId] ?? <ChatMessageModel>[]))
            if (m.replyToMessageId != null || m.replyToText != null) m.id: m,
        };
        final liveMessages = records.map((r) {
          final parsed = ChatMessageModel.fromJson(r, currentUserId);
          final prev = prevById[parsed.id];
          if (prev == null) return parsed;
          return parsed.copyWith(
            replyToMessageId: parsed.replyToMessageId ?? prev.replyToMessageId,
            replyToText: parsed.replyToText ?? prev.replyToText,
            replyToSenderName: parsed.replyToSenderName ?? prev.replyToSenderName,
          );
        }).toList();
        _conversationMessages[conversationId] = liveMessages;
        notifyListeners();
        markAsRead(conversationId);
        return liveMessages;
      }
    } catch (e) {
      debugPrint('Error loadMessages from Supabase: $e');
    }
    return _conversationMessages[conversationId] ?? [];
  }

  Future<void> markAsRead(String conversationId) async {
    await SupabaseService.instance.markMessagesAsRead(conversationId);
    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx != -1 && _conversations[idx].unreadCount > 0) {
      _conversations[idx] = _conversations[idx].copyWith(unreadCount: 0);
      notifyListeners();
    }
  }

  void updateConversationId({required String oldId, required String newId}) {
    if (oldId == newId) return;
    _migratedConversationIds[oldId] = newId;
    if (activeConversationId == oldId) activeConversationId = newId;

    final msgs = _conversationMessages.remove(oldId);
    if (msgs != null) {
      final existingNewMsgs = _conversationMessages[newId] ?? [];
      for (final m in msgs) {
        if (!existingNewMsgs.any((x) => x.id == m.id)) existingNewMsgs.add(m);
      }
      _conversationMessages[newId] = existingNewMsgs;
    }
    final existingRealIdx = _conversations.indexWhere((c) => c.id == newId);
    final oldIdx = _conversations.indexWhere((c) => c.id == oldId);

    if (existingRealIdx != -1 && oldIdx != -1 && existingRealIdx != oldIdx) {
      final oldConv = _conversations[oldIdx];
      _conversations[existingRealIdx] = _conversations[existingRealIdx].copyWith(
        productId: oldConv.productId ?? _conversations[existingRealIdx].productId,
        productContext: oldConv.productContext ?? _conversations[existingRealIdx].productContext,
        isRequest: true,
      );
      _conversations.removeAt(oldIdx);
    } else if (oldIdx != -1) {
      _conversations[oldIdx] = _conversations[oldIdx].copyWith(id: newId);
    }
    notifyListeners();
  }

  void addOrUpdateConversation(ConversationModel conv) {
    final cleanUsername = conv.user.username.replaceAll('@', '').toLowerCase().trim();
    final idx = _conversations.indexWhere((c) {
      if (c.id == conv.id) return true;
      if (c.user.id != null && conv.user.id != null && c.user.id == conv.user.id) return true;
      final cUser = c.user.username.replaceAll('@', '').toLowerCase().trim();
      return cUser.isNotEmpty && cUser == cleanUsername;
    });

    if (idx != -1) {
      final existing = _conversations[idx];
      _conversations[idx] = existing.copyWith(
        id: conv.id.startsWith('product-') ? existing.id : conv.id,
        productId: conv.productId ?? existing.productId,
        productContext: conv.productContext ?? existing.productContext,
        isRequest: conv.isRequest || existing.isRequest,
        lastMessage: conv.lastMessage.isNotEmpty ? conv.lastMessage : existing.lastMessage,
        timestamp: conv.timestamp,
        isSender: conv.isSender,
      );
    } else {
      _conversations.insert(0, conv);
    }
    notifyListeners();
  }

  void addMessage(
    String conversationId,
    ChatMessageModel msg, {
    ConversationModel? conversation,
    String? replaceTempId,
  }) {
    final msgs = _conversationMessages.putIfAbsent(conversationId, () => []);
    if (msg.isMe && !msg.id.startsWith('temp-')) {
      int tempIdx = -1;
      if (replaceTempId != null) {
        tempIdx = msgs.indexWhere((m) => m.id == replaceTempId);
      }
      if (tempIdx == -1) {
        tempIdx = msgs.lastIndexWhere(
          (m) =>
              m.id.startsWith('temp-') &&
              m.text == msg.text &&
              m.images.length == msg.images.length,
        );
      }
      if (tempIdx != -1) {
        final old = msgs[tempIdx];
        msgs[tempIdx] = msg.copyWith(
          replyToMessageId: msg.replyToMessageId ?? old.replyToMessageId,
          replyToText: msg.replyToText ?? old.replyToText,
          replyToSenderName: msg.replyToSenderName ?? old.replyToSenderName,
        );
      } else {
        final existingIdx = msgs.indexWhere((m) => m.id == msg.id);
        if (existingIdx != -1) {
          final old = msgs[existingIdx];
          msgs[existingIdx] = old.copyWith(
            replyToMessageId: msg.replyToMessageId ?? old.replyToMessageId,
            replyToText: msg.replyToText ?? old.replyToText,
            replyToSenderName: msg.replyToSenderName ?? old.replyToSenderName,
          );
        } else {
          msgs.add(msg);
        }
      }
    } else if (!msgs.any((m) => m.id == msg.id)) {
      msgs.add(msg);
    }

    final previewMessage = msg.text.trim().isNotEmpty
        ? msg.text
        : (msg.images.isNotEmpty
            ? (msg.images.length > 1
                ? 'Mengirim ${msg.images.length} foto'
                : 'Mengirim foto')
            : '');

    final idx = _conversations.indexWhere((c) => c.id == conversationId);
    if (idx != -1) {
      _conversations[idx] = _conversations[idx].copyWith(
        lastMessage: previewMessage,
        timestamp: msg.timestamp,
        isSender: msg.isMe,
        lastMessageStatus: msg.status,
      );
    } else if (conversation != null) {
      final cleanUsername = conversation.user.username.replaceAll('@', '').toLowerCase().trim();
      final existingUserIdx = _conversations.indexWhere((c) {
        if (c.user.id != null && conversation.user.id != null && c.user.id == conversation.user.id) return true;
        final cUser = c.user.username.replaceAll('@', '').toLowerCase().trim();
        return cUser.isNotEmpty && cUser == cleanUsername;
      });
      if (existingUserIdx != -1) {
        _conversations[existingUserIdx] = _conversations[existingUserIdx].copyWith(
          lastMessage: previewMessage,
          timestamp: msg.timestamp,
          isSender: msg.isMe,
          lastMessageStatus: msg.status,
        );
      } else {
        _conversations.insert(0, conversation.copyWith(
          lastMessage: previewMessage,
          timestamp: msg.timestamp,
          isSender: msg.isMe,
          lastMessageStatus: msg.status,
        ));
      }
    }
    notifyListeners();
  }

  void removeMessage(String conversationId, String messageId) {
    final msgs = _conversationMessages[conversationId];
    if (msgs == null) return;
    final prevLen = msgs.length;
    msgs.removeWhere((m) => m.id == messageId);
    if (msgs.length != prevLen) {
      notifyListeners();
    }
  }

  void updateMessage(String conversationId, ChatMessageModel updatedMsg) {
    final msgs = _conversationMessages[conversationId];
    if (msgs != null) {
      final idx = msgs.indexWhere((m) => m.id == updatedMsg.id);
      if (idx != -1) {
        msgs[idx] = updatedMsg;
        notifyListeners();
      }
    }
    final cIdx = _conversations.indexWhere((c) => c.id == conversationId);
    if (cIdx != -1 && _conversations[cIdx].isSender) {
      _conversations[cIdx] = _conversations[cIdx].copyWith(
        lastMessageStatus: updatedMsg.status,
      );
      notifyListeners();
    }
  }

  Future<void> sendMessage({
    required String conversationId,
    required String text,
    ConversationModel? conversation,
    bool includeProductId = true,
    List<String> mediaUrls = const [],
    String? existingTempId,
    String? replyToMessageId,
    String? replyToText,
    String? replyToSenderName,
  }) async {
    final currentUser = SupabaseService.instance.currentUser;
    final now = DateTime.now();
    final timeStr = "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}";

    final String tempIdToReplace;
    if (existingTempId == null) {
      tempIdToReplace = "temp-${now.millisecondsSinceEpoch}";
      final tempMsg = ChatMessageModel(
        id: tempIdToReplace,
        senderId: currentUser?.id ?? "saya",
        text: text,
        images: mediaUrls,
        timestamp: timeStr,
        isMe: true,
        status: MessageStatus.sending,
        replyToMessageId: replyToMessageId,
        replyToText: replyToText,
        replyToSenderName: replyToSenderName,
      );
      addMessage(conversationId, tempMsg, conversation: conversation);
    } else {
      tempIdToReplace = existingTempId;
    }

    if (currentUser != null) {
      String targetConvId = conversationId;
      final isUuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', caseSensitive: false);

      if (!isUuid.hasMatch(targetConvId)) {
        String? targetUserId = conversation?.user.id;
        if (targetUserId == null && conversation != null) {
          final profile = await SupabaseService.instance.getProfileByUsername(conversation.user.username);
          targetUserId = profile?['id'] as String?;
        }
        if (targetUserId != null) {
          final realId = await SupabaseService.instance.getOrCreateConversation(
            otherUserId: targetUserId,
            productId: conversation?.productId,
          );
          if (realId != null) {
            updateConversationId(oldId: conversationId, newId: realId);
            targetConvId = realId;
          }
        }
      }

      try {
        final inserted = await SupabaseService.instance.sendDirectMessage(
          conversationId: targetConvId,
          text: text,
          productId: includeProductId ? conversation?.productId : null,
          mediaUrls: mediaUrls,
          replyToMessageId: replyToMessageId,
        );
        if (inserted != null) {
          final serverMsg = ChatMessageModel.fromJson(inserted, currentUser.id);
          final mergedMsg = serverMsg.copyWith(
            replyToMessageId: serverMsg.replyToMessageId ?? replyToMessageId,
            replyToText: serverMsg.replyToText ?? replyToText,
            replyToSenderName: serverMsg.replyToSenderName ?? replyToSenderName,
          );
          addMessage(
            targetConvId,
            mergedMsg,
            conversation: conversation,
            replaceTempId: tempIdToReplace,
          );
        }
      } catch (e) {
        debugPrint('Error sending direct message to Supabase: $e');
      }
    }
  }
}
