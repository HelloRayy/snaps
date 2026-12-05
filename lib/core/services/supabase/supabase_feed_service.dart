import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:snapan_market/core/models/mascot_flair_model.dart';
import 'package:snapan_market/core/services/poll_sync_service.dart';
import 'package:snapan_market/features/feed/models/market_post_model.dart';
import 'package:snapan_market/features/profile/models/profile_user_model.dart';

class SupabaseFeedService {
  SupabaseFeedService(this._client);
  final SupabaseClient _client;

  static const String _diskCacheKey = 'snaps_feed_disk_cache_v1';

  User? get _currentUser => _client.auth.currentUser;

  // --- IN-MEMORY + PERSISTENT DISK CACHE (Stale-While-Revalidate) ---
  static List<MarketPostModel> _cachedFeedPosts = [];
  static DateTime? _lastFeedFetchTime;

  /// Pre-warms in-memory feed cache from SharedPreferences during app bootstrap
  /// so the home timeline renders instantly (0ms) on cold start (Threads-style).
  static Future<void> warmDiskCache() async {
    if (_cachedFeedPosts.isNotEmpty) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_diskCacheKey);
      if (raw == null || raw.isEmpty) return;
      final decoded = jsonDecode(raw) as List<dynamic>;
      final restored = decoded
          .whereType<Map<String, dynamic>>()
          .map((json) => MarketPostModel.fromJson(json))
          .where((post) => !post.isDeleted)
          .toList();
      if (restored.isNotEmpty) {
        _cachedFeedPosts = restored;
      }
    } catch (e) {
      debugPrint('warmDiskCache warning: $e');
    }
  }

  static Future<void> _saveRawDiskCache(List<Map<String, dynamic>> rawMaps) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final trimmed = rawMaps.take(15).toList();
      await prefs.setString(_diskCacheKey, jsonEncode(trimmed));
    } catch (e) {
      debugPrint('_saveRawDiskCache warning: $e');
    }
  }

  /// In-memory cached feed posts available instantly (0ms)
  List<MarketPostModel> get cachedFeedPosts => List.unmodifiable(_cachedFeedPosts);
  bool get hasCachedFeedPosts => _cachedFeedPosts.isNotEmpty;
  DateTime? get lastFeedFetchTime => _lastFeedFetchTime;

  /// Manually update in-memory cache
  void updateCachedFeedPosts(List<MarketPostModel> posts) {
    _cachedFeedPosts = List.from(posts);
    _lastFeedFetchTime = DateTime.now();
  }

  /// Prepend a newly created post to cache
  void prependCachedPost(MarketPostModel post) {
    _cachedFeedPosts.insert(0, post);
  }

  /// Remove a post from cache
  void removeCachedPost(String postId) {
    _cachedFeedPosts.removeWhere((p) => p.id == postId);
  }

  /// Clear in-memory and disk feed cache on logout
  void clearCache() {
    _cachedFeedPosts.clear();
    _lastFeedFetchTime = null;
    unawaited(SharedPreferences.getInstance().then((p) => p.remove(_diskCacheKey)));
  }

  /// Fetch live feed posts joined with profiles (supports keyset cursor pagination or offset fallback)
  Future<List<MarketPostModel>> fetchFeedPosts({
    int limit = 15,
    int offset = 0,
    String? beforeCreatedAt,
  }) async {
    try {
      var query = _client
          .from('market_posts')
          .select('*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count)');

      // SNAPS-97: Keyset pagination by timestamp cursor to eliminate O(N) offset scanning
      if (beforeCreatedAt != null && beforeCreatedAt.isNotEmpty) {
        query = query.lt('created_at', beforeCreatedAt);
      }

      final dynamic response;
      if (beforeCreatedAt != null && beforeCreatedAt.isNotEmpty) {
        response = await query
            .order('created_at', ascending: false)
            .limit(limit);
      } else {
        response = await query
            .order('created_at', ascending: false)
            .range(offset, offset + limit - 1);
      }

      final rawMaps = (response as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .toList();

      final rawList = rawMaps
          .map((json) => MarketPostModel.fromJson(json))
          .where((post) => !post.isDeleted)
          .toList();

      // Only perform poll hydration if the returned batch contains any polls
      final hasPolls = rawList.any((p) => p.poll != null);
      final hydratedList = hasPolls
          ? await PollSyncService.instance.hydrateAndSyncPosts(
              client: _client,
              posts: rawList,
            )
          : rawList;

      if (offset == 0 && beforeCreatedAt == null) {
        _cachedFeedPosts = List.from(hydratedList);
        _lastFeedFetchTime = DateTime.now();
        unawaited(_saveRawDiskCache(rawMaps));
      }

      return hydratedList;
    } catch (e) {
      debugPrint('Error fetchFeedPosts: $e');
      rethrow;
    }
  }

  /// Create a new thread or product post in public.market_posts
  Future<MarketPostModel> createPost({
    required String postType,
    required String caption,
    String? title,
    String? description,
    int? price,
    int? originalPrice,
    int? stock,
    String? category,
    String? locationTag,
    String? topicTag,
    List<String> images = const [],
    Map<String, dynamic>? poll,
    MascotFlairModel? mascotFlair,
  }) async {
    final user = _currentUser;
    if (user == null) {
      throw Exception('Anda harus masuk untuk membuat postingan.');
    }

    final postData = {
      'seller_id': user.id,
      'post_type': postType,
      'caption': caption,
      if (title != null && title.isNotEmpty) 'title': title,
      if (description != null && description.isNotEmpty) 'description': description,
      'price': price ?? 0,
      // ignore: use_null_aware_elements
      if (originalPrice != null) 'original_price': originalPrice,
      'stock': stock ?? 1,
      'category': category ?? (postType == 'product' ? 'Produk Siswa' : 'Umum'),
      'location_tag': MarketPostModel.normalizeLocationTag(locationTag),
      if (topicTag != null && topicTag.isNotEmpty) 'topic_tag': topicTag,
      'images': images,
      // ignore: use_null_aware_elements
      if (poll != null) 'poll': poll,
      if (mascotFlair != null) 'mascot_flair': mascotFlair.toJson(),
    };

    try {
      final inserted = await _client
          .from('market_posts')
          .insert(postData)
          .select('*, seller:profiles!market_posts_seller_id_fkey(*)')
          .single();

      final created = MarketPostModel.fromJson(inserted);
      prependCachedPost(created);
      return created;
    } catch (e) {
      debugPrint('Error createPost with full payload: $e');
      // If table public.market_posts doesn't yet have 'mascot_flair' column, fallback without it
      if (postData.containsKey('mascot_flair')) {
        try {
          final fallbackData = Map<String, dynamic>.from(postData)..remove('mascot_flair');
          final inserted = await _client
              .from('market_posts')
              .insert(fallbackData)
              .select('*, seller:profiles!market_posts_seller_id_fkey(*)')
              .single();

          var created = MarketPostModel.fromJson(inserted);
          if (mascotFlair != null) {
            created = created.copyWith(
              seller: created.seller.copyWith(mascotFlair: mascotFlair),
            );
          }
          prependCachedPost(created);
          return created;
        } catch (fallbackErr) {
          debugPrint('Error createPost fallback: $fallbackErr');
          rethrow;
        }
      }
      rethrow;
    }
  }

  /// Permanently delete a post created by current user, or any post if caller is admin.
  Future<void> deletePost(String postId, {bool asAdmin = false}) async {
    final user = _currentUser;
    if (user == null) return;

    try {
      if (asAdmin) {
        await _client.from('market_posts').delete().eq('id', postId);
      } else {
        await _client
            .from('market_posts')
            .delete()
            .match({'id': postId, 'seller_id': user.id});
      }
      removeCachedPost(postId);
    } catch (e) {
      debugPrint('[SupabaseFeedService] Error deletePost: $e');
      rethrow;
    }
  }

  /// Update stock / availability for a product post (e.g. 1 for available, 0 for sold out)
  /// Optionally records who bought the item (soldToUserId, soldToName).
  Future<bool> updatePostStock(
    String postId,
    int newStock, {
    String? soldToUserId,
    String? soldToName,
  }) async {
    final user = _currentUser;
    if (user == null) return false;

    final payload = <String, dynamic>{
      'stock': newStock,
      if (newStock <= 0) ...{
        'sold_to_user_id': soldToUserId,
        'sold_to_name': soldToName,
      } else ...{
        'sold_to_user_id': null,
        'sold_to_name': null,
      },
    };

    try {
      await _client
          .from('market_posts')
          .update(payload)
          .eq('id', postId)
          .eq('seller_id', user.id);
      return true;
    } catch (e) {
      debugPrint('[SupabaseFeedService] Error updatePostStock with sold_to: $e');
      // Fallback if sold_to columns are not yet migrated in DB
      try {
        await _client
            .from('market_posts')
            .update({'stock': newStock})
            .eq('id', postId)
            .eq('seller_id', user.id);
        return true;
      } catch (fallbackErr) {
        debugPrint('[SupabaseFeedService] Error updatePostStock fallback: $fallbackErr');
        return false;
      }
    }
  }

  /// Fetch potential buyers who have chatted with the current seller (prioritized for sold-to picker)
  Future<List<Map<String, dynamic>>> fetchPotentialBuyers() async {
    final user = _currentUser;
    if (user == null) return [];

    try {
      final convs = await _client
          .from('conversations')
          .select('participant_one, participant_two')
          .or('participant_one.eq.${user.id},participant_two.eq.${user.id}')
          .order('last_message_at', ascending: false)
          .limit(20);

      final otherIds = <String>{};
      for (final row in (convs as List<dynamic>)) {
        final p1 = row['participant_one']?.toString();
        final p2 = row['participant_two']?.toString();
        if (p1 != null && p1 != user.id) otherIds.add(p1);
        if (p2 != null && p2 != user.id) otherIds.add(p2);
      }
      if (otherIds.isEmpty) return [];

      final profiles = await _client
          .from('profiles')
          .select('id, username, full_name, display_name, avatar_url, class_group')
          .inFilter('id', otherIds.toList());

      return (profiles as List<dynamic>).whereType<Map<String, dynamic>>().toList();
    } catch (e) {
      debugPrint('[SupabaseFeedService] Error fetchPotentialBuyers: $e');
      return [];
    }
  }

  /// Search student profiles by username or name for sold-to picker
  Future<List<Map<String, dynamic>>> searchProfilesForSoldPicker(String query) async {
    final q = query.trim();
    if (q.isEmpty) return [];
    final user = _currentUser;

    try {
      var req = _client
          .from('profiles')
          .select('id, username, full_name, display_name, avatar_url, class_group')
          .or('username.ilike.%$q%,full_name.ilike.%$q%,display_name.ilike.%$q%')
          .limit(15);
      final res = await req;
      return (res as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .where((p) => p['id']?.toString() != user?.id)
          .toList();
    } catch (e) {
      debugPrint('[SupabaseFeedService] Error searchProfilesForSoldPicker: $e');
      return [];
    }
  }

  /// Fetch posts created by a specific user/seller
  Future<List<MarketPostModel>> fetchUserPosts(String userId) async {
    try {
      final response = await _client
          .from('market_posts')
          .select('*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count)')
          .eq('seller_id', userId)
          .order('created_at', ascending: false);

      final rawList = (response as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map((json) => MarketPostModel.fromJson(json))
          .where((post) => !post.isDeleted)
          .toList();

      return await PollSyncService.instance.hydrateAndSyncPosts(
        client: _client,
        posts: rawList,
      );
    } catch (e) {
      debugPrint('Error fetchUserPosts: $e');
      return [];
    }
  }

  /// Fetch all comments and replies created by a specific user with their parent post
  Future<List<ProfileReplyThreadModel>> fetchUserReplies(String userId) async {
    try {
      final response = await _client
          .from('post_comments')
          .select(
            '*, post:market_posts!post_comments_post_id_fkey(*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count))',
          )
          .eq('user_id', userId)
          .order('created_at', ascending: false);

      final List<ProfileReplyThreadModel> results = [];
      for (final item in (response as List<dynamic>).whereType<Map<String, dynamic>>()) {
        final rawPost = item['post'];
        if (rawPost is! Map<String, dynamic>) continue;
        final parentPost = MarketPostModel.fromJson(rawPost);
        if (parentPost.isDeleted) continue;
        final reply = PostCommentModel.fromJson(item);
        results.add(
          ProfileReplyThreadModel(
            id: reply.id,
            parentPost: parentPost,
            reply: reply,
          ),
        );
      }
      return results;
    } catch (e) {
      debugPrint('Error fetchUserReplies: $e');
      return [];
    }
  }

  /// Fetch posts liked by a specific user, ordered by most recently liked
  Future<List<MarketPostModel>> fetchUserLikedPosts(String userId) async {
    try {
      final response = await _client
          .from('post_likes')
          .select(
            'created_at, post:market_posts!post_likes_post_id_fkey(*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count))',
          )
          .eq('user_id', userId)
          .order('created_at', ascending: false);

      final rawList = <MarketPostModel>[];
      for (final item in (response as List<dynamic>).whereType<Map<String, dynamic>>()) {
        final rawPost = item['post'];
        if (rawPost is! Map<String, dynamic>) continue;
        final post = MarketPostModel.fromJson(rawPost);
        if (post.isDeleted) continue;
        rawList.add(post.copyWith(isLiked: true));
      }

      return await PollSyncService.instance.hydrateAndSyncPosts(
        client: _client,
        posts: rawList,
      );
    } catch (e) {
      debugPrint('Error fetchUserLikedPosts: $e');
      return [];
    }
  }

  /// Toggle like on post in public.post_likes
  Future<bool> togglePostLike(String postId, bool isCurrentlyLiked) async {
    final user = _currentUser;
    if (user == null) return !isCurrentlyLiked;
    try {
      if (isCurrentlyLiked) {
        await _client.from('post_likes').delete().match({'post_id': postId, 'user_id': user.id});
        return false;
      } else {
        await _client.from('post_likes').insert({'post_id': postId, 'user_id': user.id});
        return true;
      }
    } catch (e) {
      debugPrint('Error togglePostLike: $e');
      return isCurrentlyLiked;
    }
  }

  /// Fetch set of post IDs liked by current user
  Future<Set<String>> fetchLikedPostIds() async {
    final user = _currentUser;
    if (user == null) return {};
    try {
      final response = await _client.from('post_likes').select('post_id').eq('user_id', user.id);
      return (response as List<dynamic>).whereType<Map<String, dynamic>>().map((e) => e['post_id']?.toString() ?? '').where((id) => id.isNotEmpty).toSet();
    } catch (e) {
      debugPrint('Error fetchLikedPostIds: $e');
      return {};
    }
  }

  /// Set lokal ID postingan yang sudah dicatat dalam sesi runtime ini agar tidak menembak network berulang kali
  final Set<String> _viewedPostIdsInMemory = <String>{};

  /// Mencatat 1 view untuk 1 device pada sebuah postingan
  Future<int?> recordPostView(String postId, {required String deviceId}) async {
    if (postId.isEmpty || deviceId.isEmpty) return null;

    // Deduplikasi in-memory: jangan tembak jika dalam sesi aplikasi sudah tercatat
    final dedupeKey = '${postId}_$deviceId';
    if (_viewedPostIdsInMemory.contains(dedupeKey)) {
      return null;
    }
    _viewedPostIdsInMemory.add(dedupeKey);

    try {
      final user = _currentUser;
      final response = await _client.rpc('record_post_view', params: {
        'p_post_id': postId,
        'p_device_id': deviceId,
        'p_user_id': user?.id,
      });

      if (response != null && response is num) {
        return response.toInt();
      }
    } catch (e) {
      // Fallback jika RPC record_post_view belum dieksekusi di database SQL:
      // coba insert manual ke tabel post_views jika ada
      try {
        final user = _currentUser;
        await _client.from('post_views').insert({
          'post_id': postId,
          'device_id': deviceId,
          'user_id': user?.id,
        });
      } catch (_) {}
    }
    return null;
  }

  /// Toggle bookmark / save on post in public.post_bookmarks
  Future<bool> togglePostBookmark(String postId, bool isCurrentlySaved) async {
    final user = _currentUser;
    if (user == null) return !isCurrentlySaved;
    try {
      if (isCurrentlySaved) {
        await _client.from('post_bookmarks').delete().match({'post_id': postId, 'user_id': user.id});
        return false;
      } else {
        await _client.from('post_bookmarks').insert({'post_id': postId, 'user_id': user.id});
        return true;
      }
    } catch (e) {
      debugPrint('Error togglePostBookmark: $e');
      return isCurrentlySaved;
    }
  }

  /// Fetch single post by ID
  Future<MarketPostModel?> fetchPostById(String postId) async {
    try {
      final response = await _client
          .from('market_posts')
          .select('*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count)')
          .eq('id', postId)
          .maybeSingle();

      if (response == null) return null;
      var post = MarketPostModel.fromJson(response);
      if (post.isDeleted) return null;
      final likedIds = await fetchLikedPostIds();
      final savedIds = await fetchBookmarkedPostIds();
      post = post.copyWith(
        isLiked: likedIds.contains(post.id),
        isSaved: savedIds.contains(post.id),
      );
      final hydrated = await PollSyncService.instance.hydrateAndSyncPosts(
        client: _client,
        posts: [post],
      );
      return hydrated.isNotEmpty ? hydrated.first : post;
    } catch (e) {
      debugPrint('Error fetchPostById: $e');
      return null;
    }
  }

  /// Fetch set of post IDs bookmarked by current user
  Future<Set<String>> fetchBookmarkedPostIds() async {
    final user = _currentUser;
    if (user == null) return {};
    try {
      final response = await _client.from('post_bookmarks').select('post_id').eq('user_id', user.id);
      return (response as List<dynamic>).whereType<Map<String, dynamic>>().map((e) => e['post_id']?.toString() ?? '').where((id) => id.isNotEmpty).toSet();
    } catch (e) {
      debugPrint('Error fetchBookmarkedPostIds: $e');
      return {};
    }
  }

  /// Fetch comments for a post joined with user profiles and hydrated comment likes
  Future<List<PostCommentModel>> fetchPostComments(String postId) async {
    try {
      final response = await _client
          .from('post_comments')
          .select('*, user:profiles!post_comments_user_id_fkey(*)')
          .eq('post_id', postId)
          .order('created_at', ascending: true);

      final flatList = (response as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map((json) => PostCommentModel.fromJson(json))
          .toList();

      if (flatList.isEmpty) return [];

      final commentIds = flatList.map((c) => c.id).toList();
      final currentUserId = _currentUser?.id;

      final likesResponse = await _client
          .from('comment_likes')
          .select('comment_id, user_id')
          .filter('comment_id', 'in', commentIds);

      final likesList = (likesResponse as List<dynamic>?) ?? [];
      final Map<String, int> likesCountMap = {};
      final Set<String> userLikedCommentIds = {};

      for (final item in likesList) {
        if (item is Map<String, dynamic>) {
          final cId = item['comment_id']?.toString() ?? '';
          final uId = item['user_id']?.toString() ?? '';
          if (cId.isNotEmpty) {
            likesCountMap[cId] = (likesCountMap[cId] ?? 0) + 1;
            if (currentUserId != null && uId == currentUserId) {
              userLikedCommentIds.add(cId);
            }
          }
        }
      }

      final enrichedList = flatList.map((c) {
        return c.copyWith(
          likesCount: likesCountMap[c.id] ?? 0,
          isLiked: userLikedCommentIds.contains(c.id),
        );
      }).toList();

      return PostCommentModel.assembleTree(enrichedList);
    } catch (e) {
      debugPrint('Error fetchPostComments: $e');
      return [];
    }
  }

  /// Toggle like on comment in public.comment_likes
  Future<bool> toggleCommentLike(String commentId, bool isCurrentlyLiked) async {
    final user = _currentUser;
    if (user == null) return !isCurrentlyLiked;
    try {
      if (isCurrentlyLiked) {
        await _client.from('comment_likes').delete().match({'comment_id': commentId, 'user_id': user.id});
        return false;
      } else {
        await _client.from('comment_likes').insert({'comment_id': commentId, 'user_id': user.id});
        return true;
      }
    } catch (e) {
      debugPrint('Error toggleCommentLike: $e');
      return isCurrentlyLiked;
    }
  }

  /// Add a comment to a post
  Future<PostCommentModel> addComment({
    required String postId,
    required String content,
    String? parentCommentId,
    List<String>? images,
  }) async {
    final user = _currentUser;
    if (user == null) {
      throw Exception('Anda harus masuk untuk menambahkan komentar.');
    }

    try {
      final payload = <String, dynamic>{
        'post_id': postId,
        'user_id': user.id,
        'content': content,
        // ignore: use_null_aware_elements
        if (parentCommentId != null) 'parent_comment_id': parentCommentId,
        // ignore: use_null_aware_elements
        if (images != null && images.isNotEmpty) 'images': images,
      };
      final inserted = await _client
          .from('post_comments')
          .insert(payload)
          .select('*, user:profiles!post_comments_user_id_fkey(*)')
          .single();

      return PostCommentModel.fromJson(inserted);
    } catch (e) {
      // Fallback: If 'images' column does not exist in DB, retry without images field
      if (images != null && images.isNotEmpty && e.toString().contains('images')) {
        try {
          final fallbackPayload = <String, dynamic>{
            'post_id': postId,
            'user_id': user.id,
            'content': content,
            // ignore: use_null_aware_elements
            if (parentCommentId != null) 'parent_comment_id': parentCommentId,
          };
          final inserted = await _client
              .from('post_comments')
              .insert(fallbackPayload)
              .select('*, user:profiles!post_comments_user_id_fkey(*)')
              .single();
          return PostCommentModel.fromJson(inserted);
        } catch (_) {}
      }
      debugPrint('Error addComment: $e');
      rethrow;
    }
  }

  /// Delete a comment by its id
  Future<void> deleteComment(String commentId) async {
    final user = _currentUser;
    if (user == null) {
      throw Exception('Anda harus masuk untuk menghapus komentar.');
    }

    try {
      await _client.from('post_comments').delete().eq('id', commentId);
    } catch (e) {
      debugPrint('Error deleteComment: $e');
      rethrow;
    }
  }

  /// Search posts by keyword in caption or title
  Future<List<MarketPostModel>> searchPosts(String query) async {
    if (query.trim().isEmpty) return [];

    try {
      final clean = query.trim().replaceAll('#', '');
      final response = await _client
          .from('market_posts')
          .select('*, seller:profiles!market_posts_seller_id_fkey(*), post_likes(count), post_comments(count)')
          .or('caption.ilike.%$clean%,title.ilike.%$clean%,location_tag.ilike.%$clean%,topic_tag.ilike.%$clean%')
          .order('created_at', ascending: false)
          .limit(30);

      final rawList = (response as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map((json) => MarketPostModel.fromJson(json))
          .where((post) => !post.isDeleted)
          .toList();

      return await PollSyncService.instance.hydrateAndSyncPosts(
        client: _client,
        posts: rawList,
      );
    } catch (e) {
      debugPrint('Error searchPosts: $e');
      return [];
    }
  }

  /// Submit a content report to Supabase for admin review (SNAPS-16/Reports)
  Future<void> reportPost({
    required String postId,
    required String reason,
    String? details,
  }) async {
    final user = _currentUser;
    if (user == null) {
      throw Exception('Anda harus masuk untuk melaporkan postingan.');
    }

    try {
      await _client.from('content_reports').insert({
        'post_id': postId,
        'reporter_id': user.id,
        'reason': reason,
        if (details != null && details.trim().isNotEmpty) 'details': details.trim(),
        'status': 'pending',
      });
    } catch (e) {
      debugPrint('Error reportPost: $e');
      rethrow;
    }
  }
}
