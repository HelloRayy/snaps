import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class PostDraftData {
  final String caption;
  final String? topic;
  final bool isProduct;
  final String price;
  final String? codLocation;
  final List<String> imagePaths;

  const PostDraftData({
    required this.caption,
    this.topic,
    this.isProduct = false,
    this.price = '',
    this.codLocation,
    this.imagePaths = const [],
  });

  Map<String, dynamic> toJson() => {
        'caption': caption,
        'topic': topic,
        'isProduct': isProduct,
        'price': price,
        'codLocation': codLocation,
        'imagePaths': imagePaths,
      };

  factory PostDraftData.fromJson(Map<String, dynamic> json) {
    return PostDraftData(
      caption: (json['caption'] as String?) ?? '',
      topic: json['topic'] as String?,
      isProduct: (json['isProduct'] as bool?) ?? false,
      price: (json['price'] as String?) ?? '',
      codLocation: json['codLocation'] as String?,
      imagePaths: (json['imagePaths'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
    );
  }
}

class PostDraftService {
  static const String _draftKey = 'snaps_create_post_draft_v1';

  static Future<void> saveDraft(PostDraftData draft) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_draftKey, jsonEncode(draft.toJson()));
  }

  static Future<PostDraftData?> loadDraft() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_draftKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final draft = PostDraftData.fromJson(decoded);
      if (draft.caption.trim().isEmpty &&
          draft.imagePaths.isEmpty &&
          draft.price.trim().isEmpty) {
        return null;
      }
      return draft;
    } catch (_) {
      return null;
    }
  }

  static Future<void> clearDraft() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_draftKey);
  }
}
