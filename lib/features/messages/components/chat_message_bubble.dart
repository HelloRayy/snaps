import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/mention_text_span_helper.dart';
import 'package:snapan_market/features/messages/components/chat_bubble_media_grid.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Astryx-styled DM message bubble (incoming, outgoing & quoted reply).
class ChatMessageBubble extends StatelessWidget {
  static const Color _astryxBlue = Color(0xFF225BFF);
  static const Color _astryxInk = Color(0xFF15110C);
  static const Color _astryxSoftInk = Color(0xFF605F52);
  static const Color _astryxSlate = Color(0xFF445564);
  static const Color _astryxLine = Color(0xFFE5E3D4);
  static const Color _astryxTint = Color(0xFFE6F0FF);

  final ChatMessageModel message;
  final VoidCallback? onLongPress;
  final ValueChanged<Rect>? onLongPressRect;
  final ChatMessageModel? repliedMessage;
  final String? repliedSenderName;
  final double bottomSpacing;

  const ChatMessageBubble({
    super.key,
    required this.message,
    this.onLongPress,
    this.onLongPressRect,
    this.repliedMessage,
    this.repliedSenderName,
    this.bottomSpacing = 8.0,
  });

  void _triggerLongPress(BuildContext ctx) {
    HapticFeedback.mediumImpact();
    if (onLongPressRect != null) {
      final box = ctx.findRenderObject() as RenderBox?;
      if (box != null && box.hasSize) {
        final offset = box.localToGlobal(Offset.zero);
        onLongPressRect!(offset & box.size);
        return;
      }
    }
    onLongPress?.call();
  }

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

  Widget _buildQuotedReply(BuildContext context, bool isMe, bool isDark) {
    final target = repliedMessage;
    final previewText = target != null
        ? (target.text.isNotEmpty ? target.text : (target.images.isNotEmpty ? 'Foto' : 'Pesan'))
        : (message.replyToText ?? 'Pesan yang dibalas');
    final senderLabel = target != null
        ? (target.isMe ? 'Anda' : (repliedSenderName ?? 'Pengguna'))
        : (message.replyToSenderName ?? 'Pengguna');

    return Container(
      margin: const EdgeInsets.only(bottom: 7.0),
      padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 6.0),
      decoration: BoxDecoration(
        color: isMe
            ? Colors.white.withValues(alpha: 0.16)
            : (isDark ? AppColors.darkSurfaceElevated : _astryxTint),
        borderRadius: BorderRadius.circular(10.0),
        border: Border(
          left: BorderSide(
            color: isMe
                ? Colors.white.withValues(alpha: 0.72)
                : (isDark ? AppColors.darkPrimaryLight : _astryxBlue),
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
                  ? const Color(0xFFDBEAFE)
                  : (isDark ? AppColors.darkPrimaryLight : _astryxBlue),
            ),
          ),
          const SizedBox(height: 1.0),
          Text(
            previewText,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12.5,
              height: 1.36,
              color: isMe
                  ? Colors.white.withValues(alpha: 0.88)
                  : (isDark ? AppColors.darkTextSecondary : _astryxSlate),
            ),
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
                  ? const Color(0xFFBFDBFE)
                  : Colors.white,
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStatusIcon(MessageStatus status) {
    switch (status) {
      case MessageStatus.sending:
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              LucideIcons.clock,
              size: 12.5,
              color: Colors.white.withValues(alpha: 0.88),
            ),
            const SizedBox(width: 3.0),
            Text(
              'Mengirim',
              style: TextStyle(
                fontSize: 10.5,
                color: Colors.white.withValues(alpha: 0.88),
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        );
      case MessageStatus.sent:
      case MessageStatus.delivered:
        return Icon(
          LucideIcons.check,
          size: 14.0,
          color: Colors.white.withValues(alpha: 0.78),
        );
      case MessageStatus.read:
        return const Icon(
          LucideIcons.checkCheck,
          size: 14.5,
          color: Color(0xFFBFDBFE),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final effectiveImages = message.images.isNotEmpty
        ? message.images
        : (_isImageUrl(message.text) ? [message.text.trim()] : <String>[]);
    final hasImages = effectiveImages.isNotEmpty;
    final showText = message.text.isNotEmpty && !_isImageUrl(message.text);
    final isMediaOnly = hasImages &&
        !showText &&
        repliedMessage == null &&
        message.replyToText == null;

    if (isMediaOnly) {
      return Padding(
        padding: EdgeInsets.only(bottom: bottomSpacing),
        child: Align(
          alignment: message.isMe ? Alignment.centerRight : Alignment.centerLeft,
          child: Builder(
            builder: (bubbleCtx) => GestureDetector(
              onLongPress: () => _triggerLongPress(bubbleCtx),
              behavior: HitTestBehavior.opaque,
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: MediaQuery.of(context).size.width * 0.76,
                ),
                child: ChatBubbleMediaGrid(
                  images: effectiveImages,
                  timestampOverlay: _buildOverlayTimestamp(message.isMe),
                ),
              ),
            ),
          ),
        ),
      );
    }

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isMe = message.isMe;

    final bubbleColor = isMe
        ? (isDark ? AppColors.darkPrimaryButton : _astryxBlue)
        : (isDark ? AppColors.darkSurface : Colors.white);
    final textColor = isMe
        ? Colors.white
        : (isDark ? AppColors.darkTextPrimary : _astryxInk);
    final metaColor = isMe
        ? Colors.white.withValues(alpha: 0.82)
        : (isDark ? AppColors.darkTextMuted : _astryxSoftInk);
    final mentionColor = isMe
        ? const Color(0xFFDBEAFE)
        : (isDark ? AppColors.darkPrimaryLight : _astryxBlue);
    final hasReply = repliedMessage != null || message.replyToText != null;
    final showTextBubble = showText || hasReply;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomSpacing),
      child: Align(
        alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
        child: Builder(
          builder: (bubbleCtx) => GestureDetector(
            onLongPress: () => _triggerLongPress(bubbleCtx),
            behavior: HitTestBehavior.opaque,
            child: Column(
              crossAxisAlignment:
                  isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (hasImages) ...[
                  ConstrainedBox(
                    constraints: BoxConstraints(
                      maxWidth: MediaQuery.of(context).size.width * 0.76,
                    ),
                    child: ChatBubbleMediaGrid(
                      images: effectiveImages,
                      timestampOverlay:
                          showTextBubble ? null : _buildOverlayTimestamp(isMe),
                    ),
                  ),
                  if (showTextBubble) const SizedBox(height: 4.0),
                ],
                if (showTextBubble)
                  Container(
                    constraints: BoxConstraints(
                      minWidth: 48.0,
                      maxWidth: MediaQuery.of(context).size.width * 0.78,
                    ),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14.0,
                      vertical: 10.0,
                    ),
                    decoration: BoxDecoration(
                      color: bubbleColor,
                      borderRadius: BorderRadius.circular(20.0),
                      border: isMe
                          ? null
                          : Border.all(
                              color: isDark ? AppColors.darkBorder : _astryxLine,
                              width: 1.0,
                            ),
                    ),
                    child: hasReply
                        ? IntrinsicWidth(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _buildQuotedReply(context, isMe, isDark),
                                if (showText)
                                  Text.rich(
                                    TextSpan(
                                      children: MentionTextSpanHelper.buildSpans(
                                        context: context,
                                        text: message.text,
                                        accentColor: mentionColor,
                                        defaultStyle: TextStyle(
                                          fontSize: 14.5,
                                          color: textColor,
                                          height: 1.38,
                                        ),
                                      ),
                                    ),
                                  ),

                              ],
                            ),
                          )
                        : (showText
                            ? Text.rich(
                                TextSpan(
                                  children: MentionTextSpanHelper.buildSpans(
                                    context: context,
                                    text: message.text,
                                    accentColor: mentionColor,
                                    defaultStyle: TextStyle(
                                      fontSize: 14.5,
                                      color: textColor,
                                      height: 1.38,
                                    ),
                                  ),
                                ),
                              )
                            : const SizedBox.shrink()),
                                    ),
                                  ),
                                ),
                              Padding(
                                padding: const EdgeInsets.only(bottom: 1.5),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment: CrossAxisAlignment.center,
                                  children: [
                                    Text(
                                      message.isEdited
                                          ? 'Diedit · ${message.timestamp}'
                                          : message.timestamp,
                                      style: TextStyle(
                                        fontSize: 11.0,
                                        color: metaColor,
                                        fontWeight: FontWeight.w400,
                                      ),
                                    ),
                                    if (isMe) ...[
                                      const SizedBox(width: 4.0),
                                      _buildStatusIcon(message.status),
                                    ],
                                  ],
                                ),
                              ),
                            ],
                          ),
                  ),
                if (showTextBubble || hasImages) ...[
                  const SizedBox(height: 4.0),
                  Padding(
                    padding: EdgeInsets.only(left: isMe ? 0 : 4.0, right: isMe ? 4.0 : 0),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (isMe) ...[
                          _buildStatusIcon(message.status),
                          const SizedBox(width: 4.0),
                          Text(
                            '${message.status == MessageStatus.read ? "Dibaca" : (message.status == MessageStatus.sending ? "Mengirim" : "Terkirim")} · ${message.isEdited ? "Diedit ${message.timestamp}" : message.timestamp}',
                            style: TextStyle(
                              fontSize: 11.5,
                              color: isDark ? AppColors.darkTextMuted : _astryxSoftInk,
                              fontWeight: FontWeight.w400,
                            ),
                          ),
                        ] else
                          Text(
                            message.isEdited ? 'Diedit · ${message.timestamp}' : message.timestamp,
                            style: TextStyle(
                              fontSize: 11.5,
                              color: isDark ? AppColors.darkTextMuted : _astryxSoftInk,
                              fontWeight: FontWeight.w400,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
