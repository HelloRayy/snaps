import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Floating Astryx-styled action popover for DM bubbles (Balas, Salin teks, Edit, Hapus).
class ChatMessageActionsSheet {
  static Future<void> show({
    required BuildContext context,
    required ChatMessageModel message,
    required VoidCallback onReply,
    required ValueChanged<String> onEdit,
    required VoidCallback onDelete,
    Rect? anchorRect,
    Widget? highlightedBubble,
  }) {
    return showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Tutup menu pesan',
      barrierColor: Colors.black.withValues(alpha: 0.28),
      transitionDuration: const Duration(milliseconds: 150),
      pageBuilder: (ctx, _, _) => _PopoverOverlay(
        rootContext: context,
        message: message,
        anchorRect: anchorRect,
        highlightedBubble: highlightedBubble,
        onReply: onReply,
        onEdit: onEdit,
        onDelete: onDelete,
      ),
      transitionBuilder: (_, anim, _, child) {
        final curved = CurvedAnimation(
          parent: anim,
          curve: const Cubic(0.24, 1.0, 0.4, 1.0),
        );
        return FadeTransition(
          opacity: curved,
          child: child,
        );
      },
    );
  }
}

class _PopoverOverlay extends StatelessWidget {
  final BuildContext rootContext;
  final ChatMessageModel message;
  final Rect? anchorRect;
  final Widget? highlightedBubble;
  final VoidCallback onReply;
  final ValueChanged<String> onEdit;
  final VoidCallback onDelete;

  const _PopoverOverlay({
    required this.rootContext,
    required this.message,
    required this.anchorRect,
    required this.highlightedBubble,
    required this.onReply,
    required this.onEdit,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final screen = MediaQuery.sizeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final hasCopy = message.text.isNotEmpty;
    final hasEdit = message.isMe && message.text.isNotEmpty;
    final hasDelete = message.isMe;
    final itemCount = 1 + (hasCopy ? 1 : 0) + (hasEdit ? 1 : 0) + (hasDelete ? 1 : 0);

    const double menuWidth = 156.0;
    final double estimatedHeight = (itemCount * 38.0) + 14.0;

    double left;
    double top;
    if (anchorRect != null) {
      left = message.isMe
          ? (anchorRect!.right - menuWidth).clamp(14.0, screen.width - menuWidth - 14.0)
          : anchorRect!.left.clamp(14.0, screen.width - menuWidth - 14.0);
      final fitsBelow = anchorRect!.bottom + 8.0 + estimatedHeight <= screen.height - pad.bottom - 16.0;
      top = fitsBelow
          ? anchorRect!.bottom + 6.0
          : (anchorRect!.top - estimatedHeight - 6.0).clamp(pad.top + 12.0, screen.height - estimatedHeight - 16.0);
    } else {
      left = (screen.width - menuWidth) / 2;
      top = (screen.height - estimatedHeight) / 2;
    }

    final bgColor = isDark ? AppColors.darkSurfaceElevated : Colors.white;
    final borderColor = isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4);
    final inkColor = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF15110C);

    return Stack(
      children: [
        if (anchorRect != null && highlightedBubble != null)
          Positioned(
            left: anchorRect!.left,
            top: anchorRect!.top,
            width: anchorRect!.width,
            height: anchorRect!.height,
            child: IgnorePointer(
              child: Material(
                type: MaterialType.transparency,
                child: highlightedBubble,
              ),
            ),
          ),
        Positioned(
          left: left,
          top: top,
          child: Material(
            color: Colors.transparent,
            child: Container(
              width: menuWidth,
              padding: const EdgeInsets.all(6.0),
              decoration: BoxDecoration(
                color: bgColor,
                borderRadius: BorderRadius.circular(16.0),
                border: Border.all(color: borderColor, width: 1.0),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: isDark ? 0.32 : 0.08),
                    blurRadius: 12.0,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _PopoverItem(
                    label: 'Balas',
                    color: inkColor,
                    onTap: () {
                      Navigator.pop(context);
                      onReply();
                    },
                  ),
                  if (hasCopy)
                    _PopoverItem(
                      label: 'Salin teks',
                      color: inkColor,
                      onTap: () {
                        Clipboard.setData(ClipboardData(text: message.text));
                        Navigator.pop(context);
                        if (rootContext.mounted) {
                          ScaffoldMessenger.of(rootContext).showSnackBar(
                            const SnackBar(
                              content: Text('Teks disalin'),
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                        }
                      },
                    ),
                  if (hasEdit)
                    _PopoverItem(
                      label: 'Edit',
                      color: inkColor,
                      onTap: () => _handleEdit(context),
                    ),
                  if (hasDelete)
                    _PopoverItem(
                      label: 'Hapus',
                      color: AppColors.error,
                      onTap: () => _handleDelete(context),
                    ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Future<void> _handleEdit(BuildContext dialogCtx) async {
    Navigator.pop(dialogCtx);
    if (!rootContext.mounted) return;
    final ctrl = TextEditingController(text: message.text);
    final updated = await showDialog<String>(
      context: rootContext,
      builder: (dCtx) => AlertDialog(
        title: const Text('Edit Pesan'),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          maxLines: 4,
          minLines: 1,
          decoration: const InputDecoration(hintText: 'Tulis pesan baru...'),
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
    ctrl.dispose();
    if (updated != null && updated.isNotEmpty && updated != message.text) {
      onEdit(updated);
    }
  }

  Future<void> _handleDelete(BuildContext dialogCtx) async {
    Navigator.pop(dialogCtx);
    if (!rootContext.mounted) return;
    final confirmed = await showDialog<bool>(
      context: rootContext,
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
            style: TextButton.styleFrom(foregroundColor: AppColors.error),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      onDelete();
    }
  }
}

class _PopoverItem extends StatelessWidget {
  final String label;
  final Color color;
  final VoidCallback onTap;

  const _PopoverItem({
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10.0),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 9.0),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13.5,
            fontWeight: FontWeight.w500,
            height: 1.3,
            color: color,
          ),
        ),
      ),
    );
  }
}
