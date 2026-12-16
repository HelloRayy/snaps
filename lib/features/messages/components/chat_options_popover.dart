import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// Astryx-style floating popover menu anchored to the top-right header action.
class ChatOptionsPopover {
  static Future<void> show({
    required BuildContext context,
    required VoidCallback onViewProfile,
    required VoidCallback onReportUser,
    required VoidCallback onClearChat,
  }) {
    final topInset = MediaQuery.paddingOf(context).top;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surface = isDark ? AppColors.darkSurface : AppColors.white;
    final border = isDark ? AppColors.darkBorder : AppColors.border;
    final ink = isDark ? AppColors.darkTextPrimary : AppColors.ink;

    return showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Tutup menu',
      barrierColor: Colors.transparent,
      transitionDuration: const Duration(milliseconds: 150),
      pageBuilder: (dialogContext, _, _) {
        return Stack(
          children: [
            Positioned(
              top: topInset + 56.0,
              right: 16.0,
              child: Material(
                color: Colors.transparent,
                child: Container(
                  width: 192.0,
                  padding: const EdgeInsets.all(6.0),
                  decoration: BoxDecoration(
                    color: surface,
                    borderRadius: BorderRadius.circular(16.0),
                    border: Border.all(color: border, width: 1.0),
                    boxShadow: isDark
                        ? null
                        : const [
                            BoxShadow(
                              color: Color(0x14000000),
                              blurRadius: 2.0,
                              offset: Offset(0, 1),
                            ),
                            BoxShadow(
                              color: Color(0x14000000),
                              blurRadius: 12.0,
                              offset: Offset(0, 2),
                            ),
                          ],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _PopoverMenuItem(
                        icon: LucideIcons.user,
                        label: 'Lihat profil',
                        color: ink,
                        onTap: () {
                          Navigator.of(dialogContext).pop();
                          onViewProfile();
                        },
                      ),
                      _PopoverMenuItem(
                        icon: LucideIcons.flag,
                        label: 'Laporkan',
                        color: ink,
                        onTap: () {
                          Navigator.of(dialogContext).pop();
                          onReportUser();
                        },
                      ),
                      _PopoverMenuItem(
                        icon: LucideIcons.trash2,
                        label: 'Hapus obrolan',
                        color: const Color(0xFFB91C1C),
                        onTap: () {
                          Navigator.of(dialogContext).pop();
                          onClearChat();
                        },
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        );
      },
      transitionBuilder: (_, anim, _, child) {
        final curved = CurvedAnimation(
          parent: anim,
          curve: const Cubic(0.24, 1.0, 0.4, 1.0),
        );
        return FadeTransition(
          opacity: curved,
          child: ScaleTransition(
            scale: Tween<double>(begin: 0.94, end: 1.0).animate(curved),
            alignment: Alignment.topRight,
            child: child,
          ),
        );
      },
    );
  }
}

class _PopoverMenuItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  const _PopoverMenuItem({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap();
      },
      borderRadius: BorderRadius.circular(10.0),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 9.0),
        child: Row(
          children: [
            Icon(icon, size: 16.0, color: color),
            const SizedBox(width: 10.0),
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w500,
                  color: color,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
