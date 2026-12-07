import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';

/// Clean underline text tabs ("Obrolan", "Belum Dibaca") for Direct Messages.
class DirectMessagesFilterTabs extends StatelessWidget {
  final String activeFilter;
  final ValueChanged<String> onSelectFilter;
  final List<ConversationModel>? conversations;

  const DirectMessagesFilterTabs({
    super.key,
    required this.activeFilter,
    required this.onSelectFilter,
    this.conversations,
  });

  @override
  Widget build(BuildContext context) {
    final allConversations = conversations ?? DirectMessagesService.instance.conversations;
    final totalUnreadCount = allConversations
        .where((c) => c.unreadCount > 0)
        .fold<int>(0, (int acc, ConversationModel c) => acc + c.unreadCount);

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final dividerColor = isDark
        ? Colors.white.withValues(alpha: 0.08)
        : Colors.black.withValues(alpha: 0.08);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16.0),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(color: dividerColor, width: 0.8),
        ),
      ),
      child: Row(
        children: [
          _UnderlineTabItem(
            label: 'Obrolan',
            isActive: activeFilter == 'inbox',
            onTap: () => onSelectFilter('inbox'),
          ),
          const SizedBox(width: 24.0),
          _UnderlineTabItem(
            label: 'Belum Dibaca',
            badgeCount: totalUnreadCount > 0 ? totalUnreadCount : null,
            isActive: activeFilter == 'unread',
            onTap: () => onSelectFilter('unread'),
          ),
        ],
      ),
    );
  }
}

class _UnderlineTabItem extends StatelessWidget {
  final String label;
  final int? badgeCount;
  final bool isActive;
  final VoidCallback onTap;

  const _UnderlineTabItem({
    required this.label,
    this.badgeCount,
    required this.isActive,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeColor = isDark ? Colors.white : const Color(0xFF111827);
    final inactiveColor = isDark ? const Color(0xFF9CA3AF) : const Color(0xFF6B7280);
    final indicatorColor = isDark ? Colors.white : AppColors.primary;

    return GestureDetector(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap();
      },
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.only(top: 6.0, bottom: 10.0),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: isActive ? indicatorColor : Colors.transparent,
              width: 2.0,
            ),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontFamily: 'SFPro',
                fontSize: 14.0,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
                color: isActive ? activeColor : inactiveColor,
              ),
            ),
            if (badgeCount != null && badgeCount! > 0) ...[
              const SizedBox(width: 6.0),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 1.5),
                decoration: BoxDecoration(
                  color: isActive ? indicatorColor : inactiveColor.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(10.0),
                ),
                child: Text(
                  badgeCount! > 99 ? '99+' : '$badgeCount',
                  style: TextStyle(
                    fontFamily: 'SFPro',
                    fontSize: 11.0,
                    fontWeight: FontWeight.w600,
                    color: isActive ? Colors.white : inactiveColor,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
