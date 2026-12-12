import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/mention_text_span_helper.dart';
import 'package:snapan_market/features/feed/components/lightbox/media_lightbox_dialog.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Single chat message bubble matching 1:1 chat-bubble.tsx specs.
class ChatMessageBubble extends StatelessWidget {
  final ChatMessageModel message;
  final VoidCallback? onLongPress;
  final ChatMessageModel? repliedMessage;
  final String? repliedSenderName;

  const ChatMessageBubble({
    super.key,
    required this.message,
    this.onLongPress,
    this.repliedMessage,
    this.repliedSenderName,
  });

  bool _isImageUrl(String text) {
    final clean = text.trim();
    return (clean.startsWith('http://') || clean.startsWith('https://')) &&
        (clean.endsWith('.jpg') ||
            clean.endsWith('.jpeg') ||
            clean.endsWith('.png') ||
            clean.endsWith('.webp') ||
            clean.contains('/market-media/') ||
            clean.contains('/avatars/'));
  }

  Widget _buildQuotedReply(BuildContext context, bool isMe) {
    final target = repliedMessage;
    final previewText = target != null
        ? (target.text.isNotEmpty ? target.text : (target.images.isNotEmpty ? 'Foto' : 'Pesan'))
        : (message.replyToText ?? 'Pesan yang dibalas');
    final senderLabel = target != null
        ? (target.isMe ? 'Anda' : (repliedSenderName ?? 'Pengguna'))
        : (message.replyToSenderName ?? 'Pengguna');

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      margin: const EdgeInsets.only(bottom: 6.0),
      padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 6.0),
      decoration: BoxDecoration(
        color: isMe
            ? Colors.white.withValues(alpha: 0.16)
            : (isDark ? AppColors.darkSurfaceElevated : const Color(0xFFF1F5F9)),
        borderRadius: BorderRadius.circular(10.0),
        border: Border(
          left: BorderSide(
            color: isMe
                ? const Color(0xFFBAE6FD)
                : (isDark ? AppColors.darkPrimaryLight : const Color(0xFF1D64EC)),
            width: 3.0,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            senderLabel,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color: isMe
                  ? const Color(0xFFBAE6FD)
                  : (isDark ? AppColors.darkPrimaryLight : const Color(0xFF1D64EC)),
            ),
          ),
          const SizedBox(height: 1.0),
          Text(
            previewText,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12.0,
              color: isMe
                  ? Colors.white.withValues(alpha: 0.85)
                  : (isDark ? AppColors.darkTextSecondary : const Color(0xFF475569)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSingleImageTile(
    BuildContext context,
    List<String> images,
    int index, {
    double? height,
    int? extraCount,
  }) {
    final url = images[index];
    final imageWidget = url.startsWith('http')
        ? Image.network(
            url,
            height: height,
            width: double.infinity,
            fit: BoxFit.cover,
            loadingBuilder: (_, child, progress) {
              if (progress == null) return child;
              return Container(
                height: height ?? 180.0,
                color: const Color(0x14000000),
                child: const Center(
                  child: CircularProgressIndicator(strokeWidth: 2.0),
                ),
              );
            },
            errorBuilder: (_, _, _) => Container(
              height: height ?? 140.0,
              color: const Color(0x14000000),
              child: const Center(
                child: Icon(LucideIcons.imageOff, color: Colors.grey),
              ),
            ),
          )
        : Image.file(
            File(url),
            height: height,
            width: double.infinity,
            fit: BoxFit.cover,
          );

    return GestureDetector(
      onTap: () {
        MediaLightboxDialog.show(
          context: context,
          images: images,
          initialIndex: index,
        );
      },
      child: Stack(
        fit: StackFit.passthrough,
        children: [
          imageWidget,
          if (extraCount != null && extraCount > 0)
            Positioned.fill(
              child: Container(
                color: Colors.black.withValues(alpha: 0.52),
                alignment: Alignment.center,
                child: Text(
                  '+$extraCount',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22.0,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildMediaContent(
    BuildContext context,
    List<String> images, {
    Widget? timestampOverlay,
  }) {
    const double gap = 3.0;
    Widget grid;

    if (images.length == 1) {
      grid = ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 260.0),
        child: _buildSingleImageTile(context, images, 0),
      );
    } else if (images.length == 2) {
      grid = Row(
        children: [
          Expanded(child: _buildSingleImageTile(context, images, 0, height: 165.0)),
          const SizedBox(width: gap),
          Expanded(child: _buildSingleImageTile(context, images, 1, height: 165.0)),
        ],
      );
    } else if (images.length == 3) {
      grid = Row(
        children: [
          Expanded(child: _buildSingleImageTile(context, images, 0, height: 213.0)),
          const SizedBox(width: gap),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildSingleImageTile(context, images, 1, height: 105.0),
                const SizedBox(height: gap),
                _buildSingleImageTile(context, images, 2, height: 105.0),
              ],
            ),
          ),
        ],
      );
    } else {
      final extra = images.length > 4 ? images.length - 4 : 0;
      grid = Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(child: _buildSingleImageTile(context, images, 0, height: 112.0)),
              const SizedBox(width: gap),
              Expanded(child: _buildSingleImageTile(context, images, 1, height: 112.0)),
            ],
          ),
          const SizedBox(height: gap),
          Row(
            children: [
              Expanded(child: _buildSingleImageTile(context, images, 2, height: 112.0)),
              const SizedBox(width: gap),
              Expanded(
                child: _buildSingleImageTile(
                  context,
                  images,
                  3,
                  height: 112.0,
                  extraCount: extra > 0 ? extra : null,
                ),
              ),
            ],
          ),
        ],
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(14.0),
      child: Stack(
        children: [
          grid,
          if (timestampOverlay != null)
            Positioned(
              right: 8.0,
              bottom: 8.0,
              child: timestampOverlay,
            ),
        ],
      ),
    );
  }

  Widget _buildOverlayTimestamp(bool isMe) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7.0, vertical: 3.0),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(10.0),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            message.timestamp,
            style: const TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w500,
              color: Colors.white,
            ),
          ),
          if (isMe) ...[
            const SizedBox(width: 4.0),
            Icon(
              message.status == MessageStatus.sending
                  ? LucideIcons.clock
                  : (message.status == MessageStatus.read
                      ? LucideIcons.checkCheck
                      : LucideIcons.check),
              size: 12.0,
              color: message.status == MessageStatus.read
                  ? const Color(0xFF93C5FD)
                  : Colors.white,
            ),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final List<String> effectiveImages = message.images.isNotEmpty
        ? message.images
        : (_isImageUrl(message.text) ? [message.text.trim()] : []);
    final bool hasImages = effectiveImages.isNotEmpty;
    final bool showText = message.text.isNotEmpty && !_isImageUrl(message.text);
    final bool isMediaOnly = hasImages &&
        !showText &&
        repliedMessage == null &&
        message.replyToText == null;

    if (isMediaOnly) {
      return GestureDetector(
        onLongPress: onLongPress,
        behavior: HitTestBehavior.opaque,
        child: Padding(
          padding: const EdgeInsets.only(bottom: 8.0),
          child: Align(
            alignment: message.isMe ? Alignment.centerRight : Alignment.centerLeft,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: MediaQuery.of(context).size.width * 0.72,
              ),
              child: _buildMediaContent(
                context,
                effectiveImages,
                timestampOverlay: _buildOverlayTimestamp(message.isMe),
              ),
            ),
          ),
        ),
      );
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (message.isMe) {
      // Outgoing message (Me) - WCAG AA compliant button blue in dark mode
      return GestureDetector(
        onLongPress: onLongPress,
        behavior: HitTestBehavior.opaque,
        child: Padding(
        padding: const EdgeInsets.only(bottom: 8.0),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.end,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Container(
              constraints: BoxConstraints(
                maxWidth: MediaQuery.of(context).size.width * 0.72,
              ),
              padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 10.0),
              decoration: BoxDecoration(
                color: isDark ? AppColors.darkPrimaryButton : const Color(0xFF1D64EC),
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(20.0),
                  topRight: Radius.circular(20.0),
                  bottomLeft: Radius.circular(20.0),
                  bottomRight: Radius.circular(4.0),
                ),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x101D64EC),
                    blurRadius: 4.0,
                    offset: Offset(0, 1),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (repliedMessage != null || message.replyToText != null)
                    _buildQuotedReply(context, true),
                  if (hasImages) ...[
                    _buildMediaContent(context, effectiveImages),
                    if (showText) const SizedBox(height: 6.0),
                  ],
                  if (showText)
                    Text.rich(
                      TextSpan(
                        children: MentionTextSpanHelper.buildSpans(
                          context: context,
                          text: message.text,
                          accentColor: const Color(0xFFBAE6FD),
                          defaultStyle: const TextStyle(
                            fontFamily: 'SFPro',
                            fontSize: 14.5,
                            color: Colors.white,
                            height: 1.38,
                            letterSpacing: -0.1,
                          ),
                        ),
                      ),
                    ),
                  const SizedBox(height: 3.0),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        message.isEdited ? 'Diedit · ${message.timestamp}' : message.timestamp,
                        style: TextStyle(
                          fontSize: 11.0,
                          color: Colors.white.withValues(alpha: 0.85),
                          fontWeight: FontWeight.w400,
                        ),
                      ),
                      const SizedBox(width: 4.0),
                      _buildStatusIcon(message.status),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      );
    } else {
      // Incoming message (Other user) - White compact card with subtle border
      return GestureDetector(
        onLongPress: onLongPress,
        behavior: HitTestBehavior.opaque,
        child: Padding(
        padding: const EdgeInsets.only(bottom: 8.0),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Container(
              constraints: BoxConstraints(
                minWidth: 48.0,
                maxWidth: MediaQuery.of(context).size.width * 0.72,
              ),
              padding: const EdgeInsets.symmetric(horizontal: 13.0, vertical: 9.0),
              decoration: BoxDecoration(
                color: isDark ? AppColors.darkSurface : Colors.white,
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(20.0),
                  topRight: Radius.circular(20.0),
                  bottomRight: Radius.circular(20.0),
                  bottomLeft: Radius.circular(4.0),
                ),
                border: Border.all(
                  color: isDark ? AppColors.darkBorder : const Color(0xFFE2E8F0),
                  width: 0.8,
                ),
                boxShadow: isDark
                    ? null
                    : const [
                        BoxShadow(
                          color: Color(0x06000000),
                          blurRadius: 4.0,
                          offset: Offset(0, 1),
                        ),
                      ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (repliedMessage != null || message.replyToText != null)
                    _buildQuotedReply(context, false),
                  if (hasImages) ...[
                    _buildMediaContent(context, effectiveImages),
                    if (showText) const SizedBox(height: 6.0),
                  ],
                  Wrap(
                    alignment: WrapAlignment.end,
                    crossAxisAlignment: WrapCrossAlignment.end,
                    spacing: 8.0,
                    runSpacing: 2.0,
                    children: [
                      if (showText)
                        Text.rich(
                          TextSpan(
                            children: MentionTextSpanHelper.buildSpans(
                              context: context,
                              text: message.text,
                              accentColor: isDark ? AppColors.darkPrimaryLight : const Color(0xFF1D64EC),
                              defaultStyle: TextStyle(
                                fontFamily: 'SFPro',
                                fontSize: 14.5,
                                color: isDark ? AppColors.darkTextPrimary : const Color(0xFF0F172A),
                                height: 1.36,
                                letterSpacing: -0.1,
                              ),
                            ),
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 1.0),
                        child: Text(
                          message.isEdited ? 'Diedit · ${message.timestamp}' : message.timestamp,
                          style: TextStyle(
                            fontFamily: 'SFPro',
                            fontSize: 10.5,
                            color: isDark ? AppColors.darkTextMuted : const Color(0xFF94A3B8),
                            fontWeight: FontWeight.w400,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      );
    }
  }
  Widget _buildStatusIcon(MessageStatus status) {
    switch (status) {
      case MessageStatus.sending:
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              LucideIcons.clock,
              size: 13.0,
              color: Colors.white.withValues(alpha: 0.9),
            ),
            const SizedBox(width: 3.0),
            Text(
              'Mengirim',
              style: TextStyle(
                fontSize: 10.5,
                color: Colors.white.withValues(alpha: 0.9),
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        );
      case MessageStatus.sent:
      case MessageStatus.delivered:
        // Centang 1 (Terkirim, belum dibaca / !read)
        return Icon(
          LucideIcons.check,
          size: 14.5,
          color: Colors.white.withValues(alpha: 0.75),
        );
      case MessageStatus.read:
        // Centang 2 (Sudah dibaca / read) - WhatsApp-style blue double check
        return const Icon(
          LucideIcons.checkCheck,
          size: 16.0,
          color: Color(0xFF67E8F9),
        );
    }
  }
}
