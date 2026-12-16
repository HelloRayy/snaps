import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/components/avatar/avatar_viewer_dialog.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/ui/default_profile_avatar.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';

/// Floating iOS x Astryx DM roomchat header with bottom fade gradient.
class ChatFloatingHeader extends StatelessWidget {
  final ConversationUser user;
  final Color backgroundColor;
  final VoidCallback onBack;
  final VoidCallback onTapProfile;
  final VoidCallback onTapMore;

  const ChatFloatingHeader({
    super.key,
    required this.user,
    required this.backgroundColor,
    required this.onBack,
    required this.onTapProfile,
    required this.onTapMore,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surface = isDark ? AppColors.darkSurface : AppColors.white;
    final border = isDark ? AppColors.darkBorder : AppColors.border;
    final ink = isDark ? AppColors.darkTextPrimary : AppColors.ink;
    final muted = isDark ? AppColors.darkTextMuted : AppColors.muted;
    final displayName = user.name.isNotEmpty
        ? user.name
        : (user.username.isNotEmpty ? '@${user.username.replaceAll('@', '')}' : 'Pengguna');
    final heroTag = (user.id != null && user.id!.isNotEmpty) ? 'chat_avatar_${user.id}' : null;

    return SafeArea(
      bottom: false,
      child: Padding(
          padding: const EdgeInsets.fromLTRB(16.0, 6.0, 16.0, 14.0),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _HeaderCircleButton(
                icon: CupertinoIcons.chevron_back,
                tooltip: 'Kembali',
                surface: surface,
                border: border,
                iconColor: ink,
                onTap: onBack,
              ),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    GestureDetector(
                      onTap: () {
                        if (!kForceDefaultProfileAvatar && user.avatar.isNotEmpty) {
                          AvatarViewerDialog.show(
                            context: context,
                            imageUrl: user.avatar,
                            title: user.name,
                            subtitle: user.username.isNotEmpty ? '@${user.username.replaceAll('@', '')}' : null,
                            heroTag: heroTag,
                          );
                        } else {
                          onTapProfile();
                        }
                      },
                      child: heroTag != null
                          ? Hero(
                              tag: heroTag,
                              child: AppAvatar(
                                avatarUrl: user.avatar,
                                size: 64.0,
                                border: Border.all(color: surface, width: 2.0),
                              ),
                            )
                          : AppAvatar(
                              avatarUrl: user.avatar,
                              size: 64.0,
                              border: Border.all(color: surface, width: 2.0),
                            ),
                    ),
                    Transform.translate(
                      offset: const Offset(0, -10.0),
                      child: GestureDetector(
                        onTap: () {
                          HapticFeedback.selectionClick();
                          onTapProfile();
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 3.5),
                          decoration: BoxDecoration(
                            color: surface,
                            borderRadius: BorderRadius.circular(9999.0),
                            boxShadow: isDark
                                ? null
                                : const [
                                    BoxShadow(
                                      color: Color(0x0A000000),
                                      blurRadius: 4.0,
                                      offset: Offset(0, 1),
                                    ),
                                  ],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Flexible(
                                child: Text(
                                  displayName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                    color: ink,
                                    height: 1.25,
                                  ),
                                ),
                              ),
                              if (user.isVerified) ...[
                                const SizedBox(width: 3.5),
                                const Icon(
                                  Icons.verified_rounded,
                                  size: 13.0,
                                  color: AppColors.verifiedBlue,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              _HeaderCircleButton(
                icon: CupertinoIcons.ellipsis,
                tooltip: 'Menu lainnya',
                surface: surface,
                border: border,
                iconColor: ink,
                onTap: onTapMore,
              ),
            ],
          ),
        ),
      );
}
}

class _HeaderCircleButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final Color surface;
  final Color border;
  final Color iconColor;
  final VoidCallback onTap;

  const _HeaderCircleButton({
    required this.icon,
    required this.tooltip,
    required this.surface,
    required this.border,
    required this.iconColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: tooltip,
      child: GestureDetector(
        onTap: () {
          HapticFeedback.lightImpact();
          onTap();
        },
        child: Container(
          width: 40.0,
          height: 40.0,
          decoration: BoxDecoration(
            color: surface,
            shape: BoxShape.circle,
            border: Border.all(color: border, width: 1.0),
          ),
          child: Center(
            child: Icon(icon, size: 18.0, color: iconColor),
          ),
        ),
      ),
    );
  }
}
