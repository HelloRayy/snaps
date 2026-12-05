/// Model pesan individu dalam ruang obrolan 1-on-1
enum MessageStatus { sending, sent, delivered, read }

class ChatMessageModel {
  final String id;
  final String senderId;
  final String text;
  final List<String> images;
  final String timestamp;
  final bool isMe;
  final MessageStatus status;
  final String? productId;
  final String? replyToMessageId;
  final String? replyToText;
  final String? replyToSenderName;
  final bool isEdited;

  const ChatMessageModel({
    required this.id,
    required this.senderId,
    required this.text,
    this.images = const [],
    required this.timestamp,
    required this.isMe,
    this.status = MessageStatus.read,
    this.productId,
    this.replyToMessageId,
    this.replyToText,
    this.replyToSenderName,
    this.isEdited = false,
  });

  ChatMessageModel copyWith({
    String? id,
    String? senderId,
    String? text,
    List<String>? images,
    String? timestamp,
    bool? isMe,
    MessageStatus? status,
    String? productId,
    String? replyToMessageId,
    String? replyToText,
    String? replyToSenderName,
    bool? isEdited,
  }) {
    return ChatMessageModel(
      id: id ?? this.id,
      senderId: senderId ?? this.senderId,
      text: text ?? this.text,
      images: images ?? this.images,
      timestamp: timestamp ?? this.timestamp,
      isMe: isMe ?? this.isMe,
      status: status ?? this.status,
      productId: productId ?? this.productId,
      replyToMessageId: replyToMessageId ?? this.replyToMessageId,
      replyToText: replyToText ?? this.replyToText,
      replyToSenderName: replyToSenderName ?? this.replyToSenderName,
      isEdited: isEdited ?? this.isEdited,
    );
  }

  factory ChatMessageModel.fromJson(Map<String, dynamic> json, String currentUserId) {
    final senderId = json['sender_id'] as String? ?? '';
    final createdAt = json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null;
    final timeStr = createdAt != null
        ? "${createdAt.toLocal().hour.toString().padLeft(2, '0')}:${createdAt.toLocal().minute.toString().padLeft(2, '0')}"
        : "Baru saja";

    final rawImages = json['images'] ?? json['media_urls'];
    List<String> parsedImages = [];
    if (rawImages is List) {
      parsedImages = rawImages.map((e) => e.toString()).toList();
    }

    return ChatMessageModel(
      id: json['id'] as String? ?? '',
      senderId: senderId,
      text: json['message_text'] as String? ?? '',
      images: parsedImages,
      timestamp: timeStr,
      isMe: senderId == currentUserId,
      status: json['is_read'] == true ? MessageStatus.read : MessageStatus.sent,
      productId: json['product_id'] as String?,
      replyToMessageId: json['reply_to_message_id'] as String?,
      isEdited: json['edited_at'] != null,
    );
  }
}
