import 'package:flutter/material.dart';
import 'package:snapan_market/core/components/snaps_glass_tabs.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';

/// Horizontal segmented GlassTabs ("Obrolan", "Belum Dibaca") for Direct Messages.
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

    return Padding(
      padding: const EdgeInsets.fromLTRB(16.0, 2.0, 16.0, 10.0),
      child: Align(
        alignment: Alignment.centerLeft,
        child: SnapsGlassTabs<String>(
          size: SnapsGlassTabsSize.md,
          value: activeFilter,
          onValueChange: onSelectFilter,
          options: [
            const SnapsGlassTabOption(value: 'inbox', label: 'Obrolan'),
            SnapsGlassTabOption(
              value: 'unread',
              label: 'Belum Dibaca',
              badgeCount: totalUnreadCount > 0 ? totalUnreadCount : null,
            ),
          ],
        ),
      ),
    );
  }
}
