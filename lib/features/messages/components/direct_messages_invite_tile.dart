import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// "Undang temanmu" action tile matching iOS pen.dev specs.
class DirectMessagesInviteTile extends StatelessWidget {
  final VoidCallback onTap;

  const DirectMessagesInviteTile({
    super.key,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.adaptiveCanvas(context),
      child: InkWell(
        onTap: onTap,
        highlightColor: AppColors.adaptiveSurfaceElevated(context),
        splashColor: AppColors.adaptiveSurfaceElevated(context),
        child: Container(
          height: 72.0,
          padding: const EdgeInsets.symmetric(horizontal: 16.0),
          child: Row(
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 12.0),
                child: Container(
                  width: 48.0,
                  height: 48.0,
                  decoration: BoxDecoration(
                    color: Theme.of(context).brightness == Brightness.dark
                        ? const Color(0xFF1E3A8A)
                        : const Color(0xFFE6F0FF),
                    shape: BoxShape.circle,
                  ),
                  child: Center(
                    child: Icon(
                      CupertinoIcons.person_badge_plus,
                      color: Theme.of(context).brightness == Brightness.dark
                          ? const Color(0xFF93C5FD)
                          : const Color(0xFF225BFF),
                      size: 22.0,
                    ),
                  ),
                ),
              ),
              Expanded(
                child: Text(
                  'Undang temanmu',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 16.0,
                    fontWeight: FontWeight.w500,
                    color: AppColors.adaptiveText(context),
                    letterSpacing: -0.3,
                  ),
                ),
              ),
              Icon(
                CupertinoIcons.chevron_forward,
                size: 16.0,
                color: AppColors.adaptiveMuted(context),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
