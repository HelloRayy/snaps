import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/components/mascot_indicator_badge.dart';
import 'package:snapan_market/core/services/mascot_feature_notice_service.dart';
import 'package:snapan_market/core/components/mascot_flair_badge.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/ui/default_profile_avatar.dart';
import 'package:snapan_market/core/utils/mention_text_span_helper.dart';
import 'package:snapan_market/core/utils/string_utils.dart';
import 'package:snapan_market/features/profile/models/profile_user_model.dart';
import 'package:snapan_market/features/profile/components/follower_avatar_stack.dart';
import 'package:snapan_market/features/profile/components/profile_social_link_badge.dart';



/// Profile Info Header matching ProfilePage.tsx 1:1
/// Displays:
/// - Row 1: Name, Verified Badge, @handle & Class Group on Left vs 60x60 Avatar on Right
/// - Row 2: Bio Description Text
/// - Row 3: 3-Avatar Stacked Followers Count + Seller Sold Stats & Rating ⭐
/// - Row 4: Minat & Bakat Badges (Pills) with + Action
class ProfileInfoHeader extends StatelessWidget {
  final ProfileUserModel user;
  final bool isOwnProfile;
  final VoidCallback? onEditInterests;
  final VoidCallback? onAvatarTap;
  final VoidCallback? onMascotBadgeTap;
  const ProfileInfoHeader({
    super.key,
    required this.user,
    this.isOwnProfile = true,
    this.onEditInterests,
    this.onAvatarTap,
    this.onMascotBadgeTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : const Color(0xFF0F172A);
    final textSecondary = isDark ? AppColors.darkTextSecondary : const Color(0xFF64748B);
    final textMuted = isDark ? AppColors.darkTextMuted : const Color(0xFF94A3B8);
    final dotColor = isDark ? AppColors.darkTextMuted : const Color(0xFFCBD5E1);
    final chipBg = isDark ? AppColors.darkSurfaceElevated : const Color(0xFFF4F4F5);
    final chipBorder = isDark ? AppColors.darkBorder : const Color(0xFFE4E4E7);
    final chipText = isDark ? AppColors.darkTextPrimary : const Color(0xFF1E293B);
    final hasIncompleteAvatar =
        isOwnProfile && (user.avatar.trim().isEmpty || user.avatar.startsWith('assets/'));

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 8.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Row 1: Name + Handle on Left vs Avatar on Right (60x60px)
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // Left Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            user.name,
                            style: TextStyle(
                              fontSize: 22.0,
                              fontWeight: FontWeight.w700,
                              color: textPrimary,
                              letterSpacing: -0.4,
                              height: 1.2,
                            ),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        if (user.isVerified) ...[
                          const SizedBox(width: 4.5),
                          Icon(
                            CupertinoIcons.checkmark_seal_fill,
                            size: 19.0,
                            color: isDark ? AppColors.darkPrimary : AppColors.verifiedBlue,
                          ),
                        ],
                        // Mascot Flair Badge right next to Verified icon (SNAPS-13)
                        if (user.mascotFlair != null) ...[
                          const SizedBox(width: 6.0),
                          MascotFlairBadge(
                            flair: user.mascotFlair!,
                            size: 32.0,
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2.5),
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            '@${user.username.replaceAll('@', '')} · ${user.classGroup}',
                            style: TextStyle(
                              fontSize: 14.0,
                              fontWeight: FontWeight.normal,
                              color: textSecondary,
                              letterSpacing: -0.1,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),

                  ],
                ),
              ),

              const SizedBox(width: 14.0),

              // Right Avatar (60x60px Apple HIG Standard with Zoom Viewer / Incomplete Badge)
              GestureDetector(
                onTap: onAvatarTap,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    SizedBox(
                      width: 60.0,
                      height: 60.0,
                      child: Hero(
                        tag: 'profile_avatar_${user.id}',
                        child: AppAvatar(
                          avatarUrl: user.avatar,
                          size: 60.0,
                        ),
                      ),
                    ),
                    if (hasIncompleteAvatar)
                      Positioned(
                        right: -2.0,
                        bottom: -2.0,
                        child: Container(
                          width: 18.0,
                          height: 18.0,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF59E0B), // Warm amber yellow
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: isDark ? AppColors.darkCanvas : Colors.white,
                              width: 2.0,
                            ),
                          ),
                          alignment: Alignment.center,
                          child: const Text(
                            '!',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                              height: 1.0,
                            ),
                          ),
                        ),
                      ),
                    if (isOwnProfile && user.mascotFlair == null)
                      ValueListenableBuilder<bool>(
                        valueListenable: MascotFeatureNoticeService.instance.shouldShowMascotBadge,
                        builder: (context, shouldShow, _) {
                          if (!shouldShow) return const SizedBox.shrink();
                          return Positioned(
                            right: -2.0,
                            top: hasIncompleteAvatar ? -2.0 : null,
                            bottom: hasIncompleteAvatar ? null : -2.0,
                            child: MascotIndicatorBadge(
                              size: 20.0,
                              onTap: onMascotBadgeTap ?? onAvatarTap,
                            ),
                          );
                        },
                      ),
                  ],
                ),
              ),
            ],
          ),

          if (user.bio.isNotEmpty) ...[
            const SizedBox(height: 10.0),
            Text.rich(
              TextSpan(
                children: MentionTextSpanHelper.buildSpans(
                  context: context,
                  text: user.bio,
                  accentColor: AppColors.adaptivePrimary(context),
                  defaultStyle: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.normal,
                    color: textPrimary,
                    height: 1.35,
                    letterSpacing: -0.1,
                  ),
                ),
              ),
            ),
          ] else if (isOwnProfile) ...[
            const SizedBox(height: 8.0),
            Text(
              (user.avatar.trim().isEmpty || user.avatar.startsWith('assets/'))
                  ? 'Sentuh foto untuk menambahkan foto profil Anda...'
                  : 'Ketuk Edit Profil untuk menambahkan bio Anda...',
              style: TextStyle(
                fontSize: 13.5,
                fontStyle: FontStyle.italic,
                color: textMuted,
                height: 1.35,
              ),
            ),
          ],

          if ((user.link ?? '').trim().isNotEmpty)
            ProfileSocialLinkBadge(rawLink: user.link!),

          const SizedBox(height: 10.0),

          // Row 3: Follower & Market Stats
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                if (user.followerAvatars.isNotEmpty) ...[
                  FollowerAvatarStack(
                    avatars: user.followerAvatars,
                    size: 28.0,
                  ),
                  const SizedBox(width: 8.0),
                ],
                Text(
                  '${user.followersCount} pengikut',
                  style: TextStyle(
                    fontSize: 14.0,
                    color: textSecondary,
                    fontWeight: FontWeight.normal,
                  ),
                ),

                // Sold & Rating stats if applicable
                if (user.soldCount > 0) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 5.0),
                    child: Text('·', style: TextStyle(color: dotColor)),
                  ),
                  RichText(
                    text: TextSpan(
                      style: TextStyle(
                        fontSize: 14.0,
                        color: textSecondary,
                      ),
                      children: [
                        TextSpan(
                          text: '${user.soldCount} ',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: textPrimary,
                          ),
                        ),
                        const TextSpan(text: 'terjual'),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 5.0),
                    child: Text('·', style: TextStyle(color: dotColor)),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        CupertinoIcons.star_fill,
                        size: 15.0,
                        color: Color(0xFFEAB308),
                      ),
                      const SizedBox(width: 2.0),
                      RichText(
                        text: TextSpan(
                          style: TextStyle(
                            fontSize: 14.0,
                            color: textSecondary,
                          ),
                          children: [
                            TextSpan(
                              text: '${user.rating} ',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: textPrimary,
                              ),
                            ),
                            TextSpan(text: '(${user.reviewsCount})'),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),


          const SizedBox(height: 12.0),

          // Row 4: Bakat & Minat Badges (Chips)
          Wrap(
            spacing: 6.0,
            runSpacing: 6.0,
            children: [
              ...user.tags.map((rawTag) {
                final tag = StringUtils.cleanTag(rawTag);
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 11.0, vertical: 4.0),
                  decoration: BoxDecoration(
                    color: chipBg,
                    borderRadius: BorderRadius.circular(20.0),
                    border: Border.all(color: chipBorder, width: 0.8),
                  ),
                  child: Text(
                    tag,
                    style: TextStyle(
                      fontSize: 13.0,
                      fontWeight: FontWeight.w500,
                      color: chipText,
                    ),
                  ),
                );
              }),

              if (isOwnProfile)
                GestureDetector(
                  onTap: onEditInterests,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 4.0),
                    decoration: BoxDecoration(
                      color: chipBg,
                      borderRadius: BorderRadius.circular(20.0),
                      border: Border.all(color: chipBorder, width: 0.8),
                    ),
                    child: Text(
                      '+',
                      style: TextStyle(
                        fontSize: 13.0,
                        fontWeight: FontWeight.w700,
                        color: textSecondary,
                      ),
                    ),
                  ),
                ),
            ],
          ),


        ],
      ),
    );
  }
}
