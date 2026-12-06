import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:snapan_market/core/components/avatar/default_profile_avatar.dart';
import 'package:snapan_market/core/components/update_info_bottom_sheet.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/core/navigation/navigation_service.dart';
import 'package:snapan_market/core/services/app_update_service.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/activity/models/activity_notification_model.dart';
import 'package:snapan_market/features/feed/screens/post_detail_screen.dart';
import 'package:snapan_market/features/messages/screens/chat_conversation_screen.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';
import 'package:snapan_market/features/profile/screens/profile_screen.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

/// Top-level background action response handler for notifications
@pragma('vm:entry-point')
Future<void> _notificationTapBackgroundHandler(NotificationResponse details) async {
  try {
    final payload = details.payload;
    if (payload == null || payload.isEmpty) return;
    final json = jsonDecode(payload) as Map<String, dynamic>;
    final actionUrl = json['action_url']?.toString();

    if (details.actionId == 'open_url') {
      if (actionUrl != null && actionUrl.isNotEmpty) {
        final uri = Uri.tryParse(actionUrl);
        if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http') && uri.host.isNotEmpty) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
      }
    }
  } catch (e) {
    debugPrint('Background notification tap error: $e');
  }
}
class _NotificationChannelConfig {
  final String channelId;
  final String channelName;
  final String channelDesc;
  final AndroidNotificationSound? sound;

  const _NotificationChannelConfig({
    required this.channelId,
    required this.channelName,
    required this.channelDesc,
    this.sound,
  });
}

@pragma('vm:entry-point')
_NotificationChannelConfig _resolveNotificationChannel({
  String? requestedChannelId,
  String? soundKey,
  String? typeKey,
  bool isDm = false,
}) {
  final sound = soundKey?.toLowerCase().trim() ?? '';
  final type = typeKey?.toLowerCase().trim() ?? '';
  final reqId = requestedChannelId?.toLowerCase().trim() ?? '';

  if (sound == 'snaps_warning' ||
      sound == 'warning' ||
      type == 'warning' ||
      type == 'alert' ||
      reqId == 'snaps_warning_v2' ||
      reqId == 'snaps_warning_v1') {
    return const _NotificationChannelConfig(
      channelId: 'snaps_warning_v2',
      channelName: 'Peringatan & Keamanan',
      channelDesc: 'Peringatan penting, keamanan akun, dan tata tertib Snaps.',
      sound: RawResourceAndroidNotificationSound('snaps_warning'),
    );
  }

  if (sound == 'snaps_goofy' ||
      sound == 'goofy' ||
      type == 'goofy' ||
      reqId == 'snaps_goofy_v2' ||
      reqId == 'snaps_goofy_v1') {
    return const _NotificationChannelConfig(
      channelId: 'snaps_goofy_v2',
      channelName: 'Event & Interaksi Seru',
      channelDesc: 'Notifikasi seru, event khusus, dan interaksi komunitas Snaps.',
      sound: RawResourceAndroidNotificationSound('snaps_goofy'),
    );
  }

  if (sound == 'snaps_update' ||
      sound == 'update' ||
      type == 'update' ||
      type == 'broadcast' ||
      type == 'announcement' ||
      type == 'system' ||
      reqId == 'snaps_announcements_v3' ||
      reqId == 'snaps_announcements_v2') {
    return const _NotificationChannelConfig(
      channelId: 'snaps_announcements_v3',
      channelName: 'Pengumuman & Update Snaps',
      channelDesc: 'Notifikasi broadcast pengumuman resmi dan update fitur Snaps.',
      sound: RawResourceAndroidNotificationSound('snaps_update'),
    );
  }

  if (sound == 'native' || sound == 'system' || reqId == 'snaps_system_tone') {
    return const _NotificationChannelConfig(
      channelId: 'snaps_system_tone',
      channelName: 'Notifikasi Sistem',
      channelDesc: 'Notifikasi dengan nada bawaan sistem perangkat.',
      sound: null,
    );
  }

  if (reqId == 'snaps_general_v1' ||
      (!isDm &&
          (type == 'comment' ||
              type == 'like' ||
              type == 'follow' ||
              type == 'reply' ||
              type == 'repost' ||
              type == 'mention'))) {
    return const _NotificationChannelConfig(
      channelId: 'snaps_general_v1',
      channelName: 'Aktivitas & Interaksi',
      channelDesc: 'Notifikasi komentar, suka, pengikut baru, dan aktivitas umum Snaps.',
      sound: RawResourceAndroidNotificationSound('snaps_default'),
    );
  }

  // Default: DM / Chat
  return const _NotificationChannelConfig(
    channelId: 'snaps_direct_messages_v3',
    channelName: 'Pesan Masuk (DM)',
    channelDesc: 'Notifikasi pesan langsung dari pembeli dan penjual Snaps.',
    sound: RawResourceAndroidNotificationSound('snaps_default'),
  );
}

/// Top-level background message handler for FCM
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    // 1. Ekstrak teks judul dan badan pesan
    final title = (message.notification?.title ?? message.data['title']?.toString() ?? '').trim();
    final body = (message.notification?.body ?? message.data['message']?.toString() ?? '').trim();

    // 2. Proteksi Anti-Ghost Notification:
    // Jika body kosong atau pesan tidak memiliki konten teks sama sekali,
    // jangan pernah memunculkan notifikasi di OS status bar.
    if (body.isEmpty) {
      debugPrint('[FCM Background] Diabaikan: Body pesan kosong atau silent wakeup.');
      return;
    }

    // 3. Jika pesan sudah memiliki blok `notification` standar dari Firebase FCM,
    // Google Play Services / OS Android sudah otomatis menampilkan notifikasi di status bar.
    // Menampilkan lagi via FlutterLocalNotificationsPlugin akan menyebabkan notifikasi ganda.
    if (message.notification != null) {
      debugPrint('[FCM Background] Diabaikan dari plugin lokal: Pesan sudah ditampilkan otomatis oleh OS Android.');
      return;
    }

    final displayTitle = title.isNotEmpty ? title : 'Pengumuman Resmi';

    final localNotifs = FlutterLocalNotificationsPlugin();
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const initSettings = InitializationSettings(android: androidInit);
    await localNotifs.initialize(
      settings: initSettings,
      onDidReceiveBackgroundNotificationResponse: _notificationTapBackgroundHandler,
    );

    final bigTextStyle = BigTextStyleInformation(
      body,
      contentTitle: displayTitle,
      summaryText: 'Snaps',
      htmlFormatContent: false,
      htmlFormatContentTitle: false,
    );

    final actionType = message.data['action_type']?.toString() ?? 'none';
    final actionUrl = message.data['action_url']?.toString() ?? '';
    final actionLabel = message.data['action_button_label']?.toString() ??
        (actionType == 'update_app'
            ? 'Perbarui Aplikasi'
            : actionType == 'post_link'
                ? 'Lihat Postingan'
                : 'Buka Tautan');

    List<AndroidNotificationAction>? actions;
    if (actionType == 'external_url' && actionUrl.isNotEmpty) {
      actions = [
        AndroidNotificationAction(
          'open_url',
          actionLabel,
          showsUserInterface: true,
          cancelNotification: true,
        ),
      ];
    } else if (actionType == 'update_app') {
      actions = [
        AndroidNotificationAction(
          'update_app',
          actionLabel,
          showsUserInterface: true,
          cancelNotification: true,
        ),
      ];
    } else if (actionType == 'post_link' && actionUrl.isNotEmpty) {
      actions = [
        AndroidNotificationAction(
          'post_link',
          actionLabel,
          showsUserInterface: true,
          cancelNotification: true,
        ),
      ];
    }

    final soundKey = message.data['sound']?.toString();
    final typeKey = message.data['type']?.toString();
    final isDm = typeKey == 'dm';

    final resolved = _resolveNotificationChannel(
      soundKey: soundKey,
      typeKey: typeKey,
      isDm: isDm,
    );

    final androidDetails = AndroidNotificationDetails(
      resolved.channelId,
      resolved.channelName,
      channelDescription: resolved.channelDesc,
      importance: Importance.max,
      priority: Priority.high,
      styleInformation: bigTextStyle,
      sound: resolved.sound,
      enableVibration: true,
      playSound: true,
      icon: '@mipmap/ic_launcher',
      actions: actions,
    );

    await localNotifs.show(
      id: (DateTime.now().millisecondsSinceEpoch ~/ 1000) % 100000,
      title: displayTitle,
      body: body,
      notificationDetails: NotificationDetails(android: androidDetails),
      payload: jsonEncode(message.data),
    );
  } catch (e) {
    debugPrint('Background message handler notification error: $e');
  }
}

/// Global Notification Service (OS Status Bar, In-App Dynamic Banner & FCM Background Push)
/// - Registers Android High Importance Notification Channel (Unlocks OS Toggle)
/// - Dispatches system notifications to Android Status Bar with BigTextStyle (Full Open Text)
/// - Auto-opens Full Open Announcement Modal when tapped from notification tray
/// - Connects Firebase Cloud Messaging (FCM) so alerts penetrate when app is killed/background
class GlobalNotificationService {
  GlobalNotificationService._();
  static final GlobalNotificationService instance = GlobalNotificationService._();

  static final FlutterLocalNotificationsPlugin _localNotifs = FlutterLocalNotificationsPlugin();

  dynamic _realtimeChannel;
  final ValueNotifier<bool> hasUnreadActivity = ValueNotifier<bool>(false);
  final ValueNotifier<int> unreadCount = ValueNotifier<int>(0);

  OverlayEntry? _currentBannerEntry;
  Timer? _dismissTimer;
  bool _isLocalNotifsInitialized = false;

  /// Initialize global realtime notification listener, FCM, & OS notification channel
  Future<void> init() async {
    // Jalankan local notification & Firebase FCM secara paralel agar tidak saling memblokir jika permission ditunggu
    unawaited(_initLocalNotifications());
    unawaited(_initFirebaseMessaging());
    _fetchInitialUnreadStatus();
    _subscribeRealtime();
  }

  /// Memaksa pengambilan token FCM dan pendaftaran ke Supabase secara langsung
  Future<String> syncFcmTokenNow() async {
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) {
      throw StateError('Anda belum login ke akun. Silakan masuk terlebih dahulu.');
    }

    final fcm = FirebaseMessaging.instance;
    final token = await fcm.getToken();
    if (token == null || token.isEmpty) {
      throw StateError('Gagal memperoleh token perangkat dari Google Play Services.');
    }

    debugPrint('[FCM] syncFcmTokenNow token: $token');
    await SupabaseService.instance.saveFcmToken(token);

    // Refresh status unread & subscription realtime untuk user ini
    _fetchInitialUnreadStatus();
    _subscribeRealtime();

    return token;
  }

  Future<void> _initFirebaseMessaging() async {
    try {
      await Firebase.initializeApp();
      FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

      final fcm = FirebaseMessaging.instance;

      // Ambil token sesegera mungkin di background
      fcm.getToken().then((token) async {
        if (token != null && token.isNotEmpty) {
          debugPrint('[FCM] Device FCM Token generated: $token');
          try {
            await SupabaseService.instance.saveFcmToken(token);
          } catch (_) {}
        }
      }).catchError((e) {
        debugPrint('[FCM] getToken error: $e');
      });

      // Request runtime notification permission (non-blocking)
      unawaited(fcm.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      ));

      // Listen for token refresh
      fcm.onTokenRefresh.listen((newToken) {
        debugPrint('[FCM] Token refreshed: $newToken');
        SupabaseService.instance.saveFcmToken(newToken).catchError((_) {});
      });

      // Listen for Supabase Auth state changes to immediately associate token after login
      Supabase.instance.client.auth.onAuthStateChange.listen((data) async {
        final session = data.session;
        if (session?.user != null) {
          final currentToken = await fcm.getToken();
          if (currentToken != null && currentToken.isNotEmpty) {
            debugPrint('[FCM] Auth state changed, re-saving token for user: ${session!.user.id}');
            try {
              await SupabaseService.instance.saveFcmToken(currentToken);
            } catch (e) {
              debugPrint('[FCM] Error saving token on auth change: $e');
            }
          }
          // Segera perbarui unread count & koneksikan Realtime listener untuk user ini
          _fetchInitialUnreadStatus();
          _subscribeRealtime();
        } else {
          // User logout: bersihkan subscription realtime & reset badge
          _realtimeChannel?.unsubscribe();
          _realtimeChannel = null;
          unreadCount.value = 0;
          hasUnreadActivity.value = false;
        }
      });

      // When app is in foreground and FCM receives a message
      FirebaseMessaging.onMessage.listen((RemoteMessage message) async {
        final isDm = message.data['type']?.toString() == 'dm';
        final conversationId = message.data['conversation_id']?.toString() ?? '';

        // In-room chat suppression:
        // Jika user sedang aktif membuka ruang percakapan ini, abaikan notifikasi banner/suara
        final activeId = DirectMessagesService.instance.activeConversationId;
        if (isDm &&
            conversationId.isNotEmpty &&
            (activeId == conversationId ||
                DirectMessagesService.instance.resolveConversationId(activeId ?? '') == conversationId)) {
          debugPrint('[FCM Foreground] Suppressed DM notification: user active in conversation $conversationId');
          return;
        }

        final title = message.notification?.title ??
            message.data['title'] ??
            (isDm ? 'Pesan Masuk' : 'Pengumuman Baru');
        final body = message.notification?.body ?? message.data['message'] ?? '';

        if (isDm) {
          // Anti-Duplikasi: Jika pesan sudah ditampilkan lewat Realtime WebSocket, abaikan duplikat FCM
          if (isDmRecentlyHandled(conversationId, body)) {
            debugPrint('[FCM Foreground] Suppressed duplicate DM: already displayed via Realtime');
            return;
          }
          registerHandledDm(conversationId, body);

          // Pastikan unread badge dan list percakapan ter-update
          DirectMessagesService.instance.loadConversations();

          String? senderAvatar = message.data['sender_avatar']?.toString() ??
              message.notification?.android?.imageUrl ??
              message.notification?.apple?.imageUrl;

          final senderId = message.data['sender_id']?.toString();
          if ((senderAvatar == null || senderAvatar.isEmpty) && senderId != null && senderId.isNotEmpty) {
            try {
              final prof = await SupabaseService.instance.getProfile(senderId);
              senderAvatar = (prof?['avatar_url'] as String?)?.trim();
            } catch (_) {}
          }

          _showOsNotification(
            title: title,
            message: body,
            payloadJson: jsonEncode(message.data),
            channelId: 'snaps_direct_messages_v3',
            avatarUrl: senderAvatar,
          );

          showTopBanner(
            title: title,
            message: body,
            type: 'dm',
            avatarUrl: senderAvatar,
            onTap: () {
              final ctx = NavigationService.currentContext;
              if (ctx != null && conversationId.isNotEmpty) {
                navigateToChatConversation(ctx, conversationId);
              }
            },
          );
          return;
        }

        final actionType = message.data['action_type'] ?? 'none';
        final actionUrl = message.data['action_url'] ?? '';
        final actionButtonLabel = message.data['action_button_label'] ?? 'Buka Tautan';

        final fakeNotif = ActivityNotification(
          id: message.messageId ?? DateTime.now().millisecondsSinceEpoch.toString(),
          type: ActivityType.system,
          actorName: 'Snaps',
          actorUsername: 'snaps',
          actorAvatar: '',
          title: title,
          message: body,
          timeAgo: 'Baru saja',
          actionType: actionType,
          actionUrl: actionUrl,
          actionButtonLabel: actionButtonLabel,
          isRead: false,
        );

        final mergedPayload = Map<String, dynamic>.from(message.data);
        mergedPayload.addAll(fakeNotif.toJson());
        final fcmSound = message.data['sound']?.toString();
        final fcmChannel = message.data['channel_id']?.toString();
        if (fcmSound != null && fcmSound.isNotEmpty) {
          mergedPayload['sound'] = fcmSound;
        }

        _showOsNotification(
          title: title,
          message: body,
          payloadJson: jsonEncode(mergedPayload),
          channelId: fcmChannel,
        );

        showTopBanner(
          title: title,
          message: body,
          type: 'system',
          onTap: () {
            final ctx = NavigationService.currentContext;
            if (ctx != null) {
              executeNotificationAction(ctx, fakeNotif);
            }
          },
        );
      });

      // When user clicks notification while app is opened from terminated state
      FirebaseMessaging.instance.getInitialMessage().then((message) {
        if (message != null) {
          _handleFcmMessageClick(message);
        }
      });

      // When user clicks notification while app is in background
      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        _handleFcmMessageClick(message);
      });
    } catch (e) {
      debugPrint('Firebase messaging initialization notice: $e');
    }
  }

  void _handleFcmMessageClick(RemoteMessage message) {
    final isDm = message.data['type']?.toString() == 'dm';
    final conversationId = message.data['conversation_id']?.toString() ?? '';

    if (isDm && conversationId.isNotEmpty) {
      _runWhenContextReady((ctx) => navigateToChatConversation(ctx, conversationId));
      return;
    }

    final title = message.notification?.title ?? message.data['title'] ?? 'Pengumuman Resmi';
    final body = message.notification?.body ?? message.data['message'] ?? '';
    final actionType = message.data['action_type'] ?? 'none';
    final actionUrl = message.data['action_url'] ?? '';
    final actionButtonLabel = message.data['action_button_label'] ?? 'Buka Tautan';

    final notif = ActivityNotification(
      id: message.messageId ?? DateTime.now().millisecondsSinceEpoch.toString(),
      type: ActivityType.system,
      actorName: 'Snaps',
      actorUsername: 'snaps',
      actorAvatar: '',
      title: title,
      message: body,
      timeAgo: 'Baru saja',
      actionType: actionType,
      actionUrl: actionUrl,
      actionButtonLabel: actionButtonLabel,
      isRead: false,
    );

    _runWhenContextReady((ctx) => executeNotificationAction(ctx, notif));
  }

  Future<void> _runWhenContextReady(Future<void> Function(BuildContext ctx) action) async {
    for (int i = 0; i < 12; i++) {
      final ctx = NavigationService.currentContext;
      if (ctx != null && ctx.mounted) {
        await action(ctx);
        return;
      }
      await Future.delayed(const Duration(milliseconds: 250));
    }
  }

  Future<void> _handleNotificationPayload(String payload, {String? actionId}) async {
    try {
      final json = jsonDecode(payload) as Map<String, dynamic>;
      final isDm = json['type']?.toString() == 'dm';
      final conversationId = json['conversation_id']?.toString() ?? '';

      if (isDm && conversationId.isNotEmpty) {
        await _runWhenContextReady((ctx) => navigateToChatConversation(ctx, conversationId));
        return;
      }

      final notif = ActivityNotification.fromJson(json);

      await _runWhenContextReady((ctx) async {
        if (actionId == 'open_url') {
          final url = notif.actionUrl ?? json['action_url']?.toString();
          if (url != null && url.isNotEmpty) {
            final uri = Uri.tryParse(url);
            if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http') && uri.host.isNotEmpty) {
              await launchUrl(uri, mode: LaunchMode.externalApplication);
              return;
            }
          }
        } else if (actionId == 'update_app') {
          final update = await AppUpdateService.instance.checkForUpdate(isManual: true);
          if (update != null && ctx.mounted) {
            final info = await AppUpdateService.instance.getPackageInfo();
            if (ctx.mounted) {
              UpdateInfoBottomSheet.show(ctx, update: update, currentVersionName: info.version);
            }
          }
          return;
        } else if (actionId == 'post_link') {
          final postId = notif.actionUrl ?? json['action_url']?.toString();
          if (postId != null && postId.isNotEmpty) {
            final post = await SupabaseService.instance.fetchPostById(postId);
            if (post != null && ctx.mounted) {
              Navigator.push(
                ctx,
                AppSlidePageRoute(
                  builder: (_) => PostDetailScreen(post: post),
                ),
              );
              return;
            }
          }
        } else {
          await executeNotificationAction(ctx, notif);
          return;
        }
      });
      return;
    } catch (_) {}
    NavigationService.popToRoot();
  }

  /// Eksekusi langsung aksi dari notifikasi tanpa memunculkan modal pengumuman
  static Future<void> executeNotificationAction(BuildContext context, ActivityNotification notif) async {
    final actionType = notif.actionType ?? 'none';
    final actionUrl = notif.actionUrl ?? '';

    if (actionType == 'update_app') {
      try {
        final update = await AppUpdateService.instance.checkForUpdate(isManual: true);
        if (update != null && context.mounted) {
          final info = await AppUpdateService.instance.getPackageInfo();
          if (context.mounted) {
            UpdateInfoBottomSheet.show(context, update: update, currentVersionName: info.version);
          }
        }
      } catch (e) {
        debugPrint('Error triggering update from notification: $e');
      }
    } else if (actionType == 'external_url' && actionUrl.isNotEmpty) {
      final uri = Uri.tryParse(actionUrl);
      if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http') && uri.host.isNotEmpty) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } else if (actionType == 'post_link' && actionUrl.isNotEmpty) {
      try {
        final post = await SupabaseService.instance.fetchPostById(actionUrl);
        if (post != null && context.mounted) {
          Navigator.push(
            context,
            AppSlidePageRoute(
              builder: (_) => PostDetailScreen(post: post),
            ),
          );
        }
      } catch (e) {
        debugPrint('Error navigating to post from notification: $e');
      }
    } else if (actionType == 'user_profile' || notif.type == ActivityType.follow) {
      final targetUsername = actionUrl.isNotEmpty ? actionUrl : notif.actorUsername;
      if (targetUsername.isNotEmpty && context.mounted) {
        Navigator.push(
          context,
          AppSlidePageRoute(
            builder: (_) => ProfileScreen(username: targetUsername),
          ),
        );
      }
    }
  }

  /// Navigasi langsung ke ruang chat percakapan berdasarkan conversationId
  static Future<void> navigateToChatConversation(BuildContext context, String conversationId) async {
    try {
      final conv = await DirectMessagesService.instance.getOrFetchConversation(conversationId);
      if (conv != null && context.mounted) {
        Navigator.push(
          context,
          AppSlidePageRoute(
            builder: (_) => ChatConversationScreen(conversation: conv),
          ),
        );
      }
    } catch (e) {
      debugPrint('Error navigating to chat conversation from notification: $e');
    }
  }

  Future<void> _initLocalNotifications() async {
    if (_isLocalNotifsInitialized) return;

    try {
      const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
      const initSettings = InitializationSettings(android: androidInit);

      await _localNotifs.initialize(
        settings: initSettings,
        onDidReceiveNotificationResponse: (details) async {
          final payload = details.payload;
          if (payload != null && payload.isNotEmpty) {
            await _handleNotificationPayload(payload, actionId: details.actionId);
            return;
          }
          NavigationService.popToRoot();
        },
        onDidReceiveBackgroundNotificationResponse: _notificationTapBackgroundHandler,
      );

      // Create Android Notification Channel (Required to enable notifications toggle on Android 8.0+)
      final androidPlatformPlugin = _localNotifs.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();

      if (androidPlatformPlugin != null) {
        // Request runtime permission for Android 13+ (POST_NOTIFICATIONS)
        await androidPlatformPlugin.requestNotificationsPermission();

        // Bersihkan channel legacy tanpa suara kustom agar OS membaca channel baru
        try {
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_announcements');
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_direct_messages');
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_announcements_v2');
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_direct_messages_v2');
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_warning_v1');
          await androidPlatformPlugin.deleteNotificationChannel(channelId: 'snaps_goofy_v1');
        } catch (_) {}

        // 1. Channel DM / Pesan Masuk (Suara snaps_default v3)
        const dmChannel = AndroidNotificationChannel(
          'snaps_direct_messages_v3',
          'Pesan Masuk (DM)',
          description: 'Notifikasi pesan langsung dari pembeli dan penjual Snaps.',
          importance: Importance.max,
          sound: RawResourceAndroidNotificationSound('snaps_default'),
          playSound: true,
          enableVibration: true,
          showBadge: true,
        );
        await androidPlatformPlugin.createNotificationChannel(dmChannel);

        // 2. Channel Pengumuman & Update (Suara snaps_update v3)
        const updateChannel = AndroidNotificationChannel(
          'snaps_announcements_v3',
          'Pengumuman & Update Snaps',
          description: 'Notifikasi broadcast pengumuman resmi dan update fitur Snaps.',
          importance: Importance.max,
          sound: RawResourceAndroidNotificationSound('snaps_update'),
          playSound: true,
          enableVibration: true,
          showBadge: true,
        );
        await androidPlatformPlugin.createNotificationChannel(updateChannel);

        // 3. Channel Peringatan & Keamanan (Suara snaps_warning v2)
        const warningChannel = AndroidNotificationChannel(
          'snaps_warning_v2',
          'Peringatan & Keamanan',
          description: 'Peringatan penting, keamanan akun, dan tata tertib Snaps.',
          importance: Importance.max,
          sound: RawResourceAndroidNotificationSound('snaps_warning'),
          playSound: true,
          enableVibration: true,
          showBadge: true,
        );
        await androidPlatformPlugin.createNotificationChannel(warningChannel);

        // 4. Channel Event & Goofy (Suara snaps_goofy v2)
        const goofyChannel = AndroidNotificationChannel(
          'snaps_goofy_v2',
          'Event & Interaksi Seru',
          description: 'Notifikasi seru, event khusus, dan interaksi komunitas Snaps.',
          importance: Importance.max,
          sound: RawResourceAndroidNotificationSound('snaps_goofy'),
          playSound: true,
          enableVibration: true,
          showBadge: true,
        );
        await androidPlatformPlugin.createNotificationChannel(goofyChannel);

        // 5. Channel Aktivitas & Interaksi Umum (Suara snaps_default v1)
        const generalChannel = AndroidNotificationChannel(
          'snaps_general_v1',
          'Aktivitas & Interaksi',
          description: 'Notifikasi komentar, suka, pengikut baru, dan aktivitas umum Snaps.',
          importance: Importance.max,
          sound: RawResourceAndroidNotificationSound('snaps_default'),
          playSound: true,
          enableVibration: true,
          showBadge: true,
        );
        await androidPlatformPlugin.createNotificationChannel(generalChannel);
      }
      _isLocalNotifsInitialized = true;

      // Tangani cold-start tap dari local notification saat app baru dibuka dari kondisi terminated
      final launchDetails = await _localNotifs.getNotificationAppLaunchDetails();
      if (launchDetails?.didNotificationLaunchApp == true) {
        final response = launchDetails!.notificationResponse;
        final payload = response?.payload;
        if (payload != null && payload.isNotEmpty) {
          _handleNotificationPayload(payload, actionId: response?.actionId);
        }
      }
    } catch (e) {
      debugPrint('Error initializing local notifications: $e');
    }
  }

  Future<void> _fetchInitialUnreadStatus() async {
    try {
      final unread = await SupabaseService.instance.getUnreadNotificationsCount();
      unreadCount.value = unread;
      hasUnreadActivity.value = unread > 0;
    } catch (e) {
      debugPrint('Error fetching unread notifications count: $e');
    }
  }

  void _subscribeRealtime() {
    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) {
        debugPrint('[Notification] _subscribeRealtime ditunda: Pengguna belum login.');
        return;
      }

      _realtimeChannel?.unsubscribe();
      _realtimeChannel = SupabaseService.instance.subscribeToNotifications((record) async {
        // Increment unread count & turn on unread badge dot
        unreadCount.value += 1;
        hasUnreadActivity.value = true;

        final title = record['title']?.toString() ?? 'Pengumuman Baru';
        final message = record['message']?.toString() ?? '';
        final actorId = record['actor_id']?.toString();
        String? actorAvatar;
        if (actorId != null && actorId.isNotEmpty) {
          try {
            final prof = await SupabaseService.instance.getProfile(actorId);
            actorAvatar = (prof?['avatar_url'] as String?)?.trim();
          } catch (_) {}
        }

        // Post notification to Android OS Status Bar (100% OS Heads-Up, no overlay banner)
        _showOsNotification(
          title: title,
          message: message,
          payloadJson: jsonEncode(record),
          avatarUrl: actorAvatar,
        );
      });
    } catch (e) {
      debugPrint('Error subscribing to global notifications: $e');
    }
  }

  Future<ByteArrayAndroidBitmap?> _fetchLargeIconBitmap(String? url) async {
    if (url == null || url.isEmpty || !url.startsWith('http')) return null;
    try {
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 2);
      final request = await client.getUrl(Uri.parse(url));
      final response = await request.close();
      if (response.statusCode == 200) {
        final bytes = await consolidateHttpClientResponseBytes(response);
        if (bytes.isNotEmpty) {
          return ByteArrayAndroidBitmap(bytes);
        }
      }
    } catch (_) {}
    return null;
  }

  Future<void> _showOsNotification({
    required String title,
    required String message,
    String? payloadJson,
    String? channelId,
    String? avatarUrl,
  }) async {
    try {
      bool isDm = channelId == 'snaps_direct_messages' ||
          channelId == 'snaps_direct_messages_v2' ||
          channelId == 'snaps_direct_messages_v3';
      String? soundKey;
      String? typeKey;
      List<AndroidNotificationAction>? actions;
      if (payloadJson != null && payloadJson.isNotEmpty) {
        try {
          final map = jsonDecode(payloadJson) as Map<String, dynamic>;
          soundKey = map['sound']?.toString();
          typeKey = map['type']?.toString();
          if (typeKey == 'dm') {
            isDm = true;
          }
          final actionType = map['action_type']?.toString();
          final actionUrl = map['action_url']?.toString();
          final actionLabel = map['action_button_label']?.toString() ??
              (actionType == 'update_app'
                  ? 'Perbarui Aplikasi'
                  : actionType == 'post_link'
                      ? 'Lihat Postingan'
                      : 'Buka Tautan');

          if (actionType == 'external_url' && actionUrl != null && actionUrl.isNotEmpty) {
            actions = [
              AndroidNotificationAction(
                'open_url',
                actionLabel,
                showsUserInterface: true,
                cancelNotification: true,
              ),
            ];
          } else if (actionType == 'update_app') {
            actions = [
              AndroidNotificationAction(
                'update_app',
                actionLabel,
                showsUserInterface: true,
                cancelNotification: true,
              ),
            ];
          } else if (actionType == 'post_link' && actionUrl != null && actionUrl.isNotEmpty) {
            actions = [
              AndroidNotificationAction(
                'post_link',
                actionLabel,
                showsUserInterface: true,
                cancelNotification: true,
              ),
            ];
          }
        } catch (_) {}
      }

      final bigTextStyle = BigTextStyleInformation(
        message,
        contentTitle: title,
        summaryText: isDm ? title : 'Snaps',
        htmlFormatContent: false,
        htmlFormatContentTitle: false,
      );

      final resolved = _resolveNotificationChannel(
        requestedChannelId: channelId,
        soundKey: soundKey,
        typeKey: typeKey,
        isDm: isDm,
      );

      ByteArrayAndroidBitmap? largeIconBitmap;
      if (avatarUrl != null && avatarUrl.isNotEmpty && avatarUrl.startsWith('http')) {
        largeIconBitmap = await _fetchLargeIconBitmap(avatarUrl);
      }

      final androidDetails = AndroidNotificationDetails(
        resolved.channelId,
        resolved.channelName,
        channelDescription: resolved.channelDesc,
        importance: Importance.max,
        priority: Priority.high,
        styleInformation: bigTextStyle,
        sound: resolved.sound,
        enableVibration: true,
        playSound: true,
        icon: '@mipmap/ic_launcher',
        largeIcon: largeIconBitmap,
        actions: actions,
      );

      final notifDetails = NotificationDetails(android: androidDetails);

      await _localNotifs.show(
        id: (DateTime.now().millisecondsSinceEpoch ~/ 1000) % 100000,
        title: title,
        body: message,
        notificationDetails: notifDetails,
        payload: payloadJson,
      );
    } catch (e) {
      debugPrint('Error showing OS notification: $e');
    }
  }

  final Map<String, DateTime> _recentlyHandledDms = {};

  /// Cek apakah notifikasi DM untuk percakapan ini sudah ditangani dalam 6 detik terakhir
  bool isDmRecentlyHandled(String conversationId, String messagePreview) {
    final key = '$conversationId:${messagePreview.trim()}';
    final lastTime = _recentlyHandledDms[key];
    if (lastTime == null) return false;
    if (DateTime.now().difference(lastTime).inSeconds < 6) return true;
    _recentlyHandledDms.remove(key);
    return false;
  }

  /// Catat pesan DM ke cache deduplikasi untuk mencegah flashing ganda
  void registerHandledDm(String conversationId, String messagePreview) {
    final key = '$conversationId:${messagePreview.trim()}';
    _recentlyHandledDms[key] = DateTime.now();
    if (_recentlyHandledDms.length > 50) {
      _recentlyHandledDms.removeWhere(
        (_, time) => DateTime.now().difference(time).inSeconds > 15,
      );
    }
  }

  /// Tampilkan in-app top banner untuk pesan masuk (DM) dengan deduplikasi otomatis
  void showDmBanner({
    required String messageId,
    required String conversationId,
    required String senderName,
    required String messageText,
    String? senderAvatar,
  }) {
    if (isDmRecentlyHandled(conversationId, messageText)) return;
    registerHandledDm(conversationId, messageText);

    _showOsNotification(
      title: senderName.isNotEmpty ? senderName : 'Pesan Masuk',
      message: messageText,
      payloadJson: jsonEncode({
        'type': 'dm',
        'conversation_id': conversationId,
      }),
      avatarUrl: senderAvatar,
    );
  }

  void markAllRead() {
    unreadCount.value = 0;
    hasUnreadActivity.value = false;
    SupabaseService.instance.markNotificationsAsRead();
  }

  /// Displays a floating top in-app banner
  void showTopBanner({
    required String title,
    required String message,
    required String type,
    String? avatarUrl,
    VoidCallback? onTap,
  }) {
    final context = NavigationService.currentContext;
    if (context == null) return;

    final overlay = Overlay.maybeOf(context);
    if (overlay == null) return;

    _dismissTimer?.cancel();
    _currentBannerEntry?.remove();
    _currentBannerEntry = null;

    _currentBannerEntry = OverlayEntry(
      builder: (ctx) => _FloatingNotificationBanner(
        title: title,
        message: message,
        type: type,
        avatarUrl: avatarUrl,
        onDismiss: () {
          _currentBannerEntry?.remove();
          _currentBannerEntry = null;
        },
        onTap: () {
          _currentBannerEntry?.remove();
          _currentBannerEntry = null;
          onTap?.call();
        },
      ),
    );

    overlay.insert(_currentBannerEntry!);

    // Auto dismiss after 4 seconds
    _dismissTimer = Timer(const Duration(milliseconds: 4000), () {
      _currentBannerEntry?.remove();
      _currentBannerEntry = null;
    });
  }

  void dispose() {
    _dismissTimer?.cancel();
    _currentBannerEntry?.remove();
    _realtimeChannel?.unsubscribe();
  }
}

class _FloatingNotificationBanner extends StatefulWidget {
  final String title;
  final String message;
  final String type;
  final String? avatarUrl;
  final VoidCallback onDismiss;
  final VoidCallback onTap;

  const _FloatingNotificationBanner({
    required this.title,
    required this.message,
    required this.type,
    this.avatarUrl,
    required this.onDismiss,
    required this.onTap,
  });

  bool get isDm => type == 'dm';
  bool get isSystem => type == 'system';

  @override
  State<_FloatingNotificationBanner> createState() => _FloatingNotificationBannerState();
}

class _FloatingNotificationBannerState extends State<_FloatingNotificationBanner>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animController;
  late final Animation<Offset> _slideAnim;
  late final Animation<double> _fadeAnim;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 320),
    );

    _slideAnim = Tween<Offset>(
      begin: const Offset(0.0, -1.0),
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _animController,
      curve: Curves.easeOutCubic,
    ));

    _fadeAnim = CurvedAnimation(
      parent: _animController,
      curve: Curves.easeOut,
    );

    _animController.forward();
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  void _handleDismiss() async {
    await _animController.reverse();
    widget.onDismiss();
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.paddingOf(context).top;

    return Positioned(
      top: topPadding + 8.0,
      left: 16.0,
      right: 16.0,
      child: Material(
        color: Colors.transparent,
        child: SlideTransition(
          position: _slideAnim,
          child: FadeTransition(
            opacity: _fadeAnim,
            child: Dismissible(
              key: const Key('global_notification_banner'),
              direction: DismissDirection.up,
              onDismissed: (_) => widget.onDismiss(),
              child: GestureDetector(
                onTap: widget.onTap,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 12.0),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A), // Dark slate premium card
                    borderRadius: BorderRadius.circular(16.0),
                    border: Border.all(color: const Color(0x33FFFFFF), width: 0.8),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x33000000),
                        blurRadius: 20.0,
                        offset: Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      // Sender Avatar or Type Icon Badge
                      if ((widget.avatarUrl != null && widget.avatarUrl!.isNotEmpty) || widget.isDm)
                        AppAvatar(
                          avatarUrl: widget.avatarUrl,
                          size: 38.0,
                          name: widget.title,
                        )
                      else
                        Container(
                          width: 38.0,
                          height: 38.0,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: widget.isSystem
                                ? const LinearGradient(
                                    colors: [Color(0xFF3D38F5), Color(0xFF6366F1)],
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                  )
                                : const LinearGradient(
                                    colors: [Color(0xFF10B981), Color(0xFF059669)],
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                  ),
                          ),
                          child: Icon(
                            widget.isSystem
                                ? CupertinoIcons.speaker_2_fill
                                : CupertinoIcons.bell_fill,
                            color: Colors.white,
                            size: 18.0,
                          ),
                        ),
                      const SizedBox(width: 12.0),

                      // Text Info
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    widget.title,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w700,
                                      fontSize: 13.5,
                                      letterSpacing: -0.2,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                const SizedBox(width: 6.0),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 1.5),
                                  decoration: BoxDecoration(
                                    color: widget.isDm
                                        ? const Color(0xFF2563EB).withValues(alpha: 0.6)
                                        : AppColors.primary.withValues(alpha: 0.4),
                                    borderRadius: BorderRadius.circular(4.0),
                                  ),
                                  child: Text(
                                    widget.isDm ? "PESAN" : "BARU",
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 9.0,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 2.0),
                            Text(
                              widget.message,
                              style: const TextStyle(
                                color: Color(0xFFCBD5E1),
                                fontSize: 12.0,
                                height: 1.35,
                              ),
                              maxLines: 3,
                              overflow: TextOverflow.ellipsis,
                            ),
                            if (widget.isSystem || widget.isDm) ...[
                              const SizedBox(height: 4.0),
                              Row(
                                children: [
                                  Text(
                                    widget.isDm
                                        ? "Ketuk untuk balas pesan"
                                        : "Ketuk untuk buka pesan penuh",
                                    style: TextStyle(
                                      color: Colors.white.withValues(alpha: 0.75),
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(width: 4.0),
                                  Icon(
                                    CupertinoIcons.arrow_up_right_square,
                                    size: 11.0,
                                    color: Colors.white.withValues(alpha: 0.75),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),

                      // Close icon button
                      GestureDetector(
                        onTap: _handleDismiss,
                        child: const Padding(
                          padding: EdgeInsets.all(4.0),
                          child: Icon(
                            CupertinoIcons.xmark,
                            color: Color(0xFF94A3B8),
                            size: 16.0,
                          ),
                        ),
                      ),
                    ],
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
