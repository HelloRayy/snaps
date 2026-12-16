import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// Top header bar for Profile screen matching Pesan & Aktivitas large left-aligned style.
class ProfileTopHeader extends StatelessWidget {
  final String title;
  final VoidCallback? onBack;
  final VoidCallback? onOpenMenu;
  final VoidCallback? onSearchTap;

  const ProfileTopHeader({
    super.key,
    this.title = 'Profil',
    this.onBack,
    this.onOpenMenu,
    this.onSearchTap,
  });

  @override
  Widget build(BuildContext context) {
    final textColor = AppColors.adaptiveText(context);

    return Container(
      padding: const EdgeInsets.fromLTRB(16.0, 4.0, 8.0, 4.0),
      color: AppColors.adaptiveCanvas(context),
      child: SafeArea(
        bottom: false,
        child: SizedBox(
          height: 54.0,
          child: Row(
            children: [
              if (onBack != null) ...[
                IconButton(
                  onPressed: onBack,
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 36.0, minHeight: 36.0),
                  tooltip: 'Kembali',
                  icon: Icon(
                    CupertinoIcons.chevron_back,
                    size: 22.0,
                    color: textColor,
                  ),
                ),
                const SizedBox(width: 4.0),
              ],
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 26.0,
                    fontWeight: FontWeight.w700,
                    color: textColor,
                    letterSpacing: -0.65,
                    height: 1.15,
                  ),
                ),
              ),
              if (onSearchTap != null)
                IconButton(
                  onPressed: onSearchTap,
                  tooltip: 'Cari postingan',
                  icon: Icon(
                    CupertinoIcons.search,
                    size: 21.0,
                    color: textColor,
                  ),
                ),
              if (onOpenMenu != null)
                IconButton(
                  onPressed: onOpenMenu,
                  tooltip: 'Menu',
                  icon: Icon(
                    CupertinoIcons.bars,
                    size: 22.0,
                    color: textColor,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
