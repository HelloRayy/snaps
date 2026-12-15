import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Nested Astryx-style reply preview card inside [ChatComposerBar].
class ChatComposerReplyCard extends StatelessWidget {
  final ChatMessageModel replyingTo;
  final String? senderName;
  final VoidCallback? onCancel;

  const ChatComposerReplyCard({
    super.key,
    required this.replyingTo,
    this.senderName,
    this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.darkSurface : const Color(0xFFF8F4ED);
    final borderColor = isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4);
    final titleColor = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF15110C);
    final snippetColor = isDark ? const Color(0xFF94A3B8) : const Color(0xFF605F52);
    final closeBg = isDark ? const Color(0xFF334155) : const Color(0x0F053659);
    final iconBg = isDark ? const Color(0xFF1E3A8A) : const Color(0xFFE6F0FF);
    final iconColor = isDark ? const Color(0xFF93C5FD) : const Color(0xFF225BFF);

    final who = replyingTo.isMe ? 'Anda' : (senderName ?? 'Pengguna');
    final preview = replyingTo.text.isNotEmpty
        ? replyingTo.text
        : (replyingTo.images.isNotEmpty ? 'Foto' : 'Pesan');

    return Container(
      padding: const EdgeInsets.fromLTRB(10.0, 8.0, 8.0, 8.0),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(color: borderColor, width: 1.0),
      ),
      child: Row(
        children: [
          Container(
            width: 30.0,
            height: 30.0,
            decoration: BoxDecoration(
              color: iconBg,
              shape: BoxShape.circle,
            ),
            child: Icon(
              LucideIcons.cornerUpLeft,
              size: 14.0,
              color: iconColor,
            ),
          ),
          const SizedBox(width: 10.0),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Membalas $who',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.0,
                    fontWeight: FontWeight.w600,
                    height: 1.33,
                    color: titleColor,
                  ),
                ),
                Text(
                  preview,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w400,
                    height: 1.36,
                    color: snippetColor,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8.0),
          GestureDetector(
            onTap: onCancel,
            behavior: HitTestBehavior.opaque,
            child: Padding(
              padding: const EdgeInsets.all(6.0),
              child: Container(
                width: 28.0,
                height: 28.0,
                decoration: BoxDecoration(
                  color: closeBg,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  LucideIcons.x,
                  size: 13.0,
                  color: snippetColor,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
