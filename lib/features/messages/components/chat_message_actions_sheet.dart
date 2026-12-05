import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Bottom sheet aksi pesan DM (Salin, Balas, Edit, Hapus) yang modular.
class ChatMessageActionsSheet {
  static Future<void> show({
    required BuildContext context,
    required ChatMessageModel message,
    required VoidCallback onReply,
    required ValueChanged<String> onEdit,
    required VoidCallback onDelete,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (message.text.isNotEmpty)
              ListTile(
                leading: const Icon(LucideIcons.copy),
                title: const Text('Salin Pesan'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: message.text));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Pesan disalin'),
                      behavior: SnackBarBehavior.floating,
                    ),
                  );
                },
              ),
            ListTile(
              leading: const Icon(LucideIcons.reply),
              title: const Text('Balas Pesan'),
              onTap: () {
                Navigator.pop(ctx);
                onReply();
              },
            ),
            if (message.isMe && message.text.isNotEmpty)
              ListTile(
                leading: const Icon(LucideIcons.pencil),
                title: const Text('Edit Pesan'),
                onTap: () async {
                  Navigator.pop(ctx);
                  final ctrl = TextEditingController(text: message.text);
                  final updated = await showDialog<String>(
                    context: context,
                    builder: (dCtx) => AlertDialog(
                      title: const Text('Edit Pesan'),
                      content: TextField(
                        controller: ctrl,
                        autofocus: true,
                        maxLines: 4,
                        minLines: 1,
                        decoration: const InputDecoration(
                          hintText: 'Tulis pesan baru...',
                        ),
                      ),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(dCtx),
                          child: const Text('Batal'),
                        ),
                        TextButton(
                          onPressed: () => Navigator.pop(dCtx, ctrl.text.trim()),
                          child: const Text('Simpan'),
                        ),
                      ],
                    ),
                  );
                  if (updated != null && updated.isNotEmpty && updated != message.text) {
                    onEdit(updated);
                  }
                },
              ),
            if (message.isMe)
              ListTile(
                leading: const Icon(LucideIcons.trash2, color: Colors.red),
                title: const Text('Hapus Pesan', style: TextStyle(color: Colors.red)),
                onTap: () async {
                  Navigator.pop(ctx);
                  final confirmed = await showDialog<bool>(
                    context: context,
                    builder: (dCtx) => AlertDialog(
                      title: const Text('Hapus Pesan?'),
                      content: const Text('Pesan ini akan dihapus permanen untuk kamu dan lawan bicara.'),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(dCtx, false),
                          child: const Text('Batal'),
                        ),
                        TextButton(
                          onPressed: () => Navigator.pop(dCtx, true),
                          style: TextButton.styleFrom(foregroundColor: Colors.red),
                          child: const Text('Hapus'),
                        ),
                      ],
                    ),
                  );
                  if (confirmed == true) {
                    onDelete();
                  }
                },
              ),
          ],
        ),
      ),
    );
  }
}
