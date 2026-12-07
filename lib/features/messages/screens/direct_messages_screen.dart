import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:flutter/services.dart';
import 'package:snapan_market/core/components/glass_toolbar_top.dart';
import 'package:snapan_market/core/components/snaps_skeleton.dart';
import 'package:snapan_market/core/navigation/app_slide_page_route.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/features/messages/components/conversation_list_item.dart';
import 'package:snapan_market/features/messages/components/direct_messages_empty_state.dart';
import 'package:snapan_market/features/messages/components/direct_messages_filter_tabs.dart';
import 'package:snapan_market/features/messages/components/direct_messages_invite_tile.dart';
import 'package:snapan_market/features/messages/components/direct_messages_new_chat_sheet.dart';
import 'package:snapan_market/features/messages/models/conversation_model.dart';
import 'package:snapan_market/features/messages/screens/chat_conversation_screen.dart';
import 'package:snapan_market/features/messages/services/direct_messages_service.dart';

/// Halaman Inbox Direct Messages 1:1 matching DirectMessagesPage.tsx
class DirectMessagesScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final bool showBackButton;
  final bool showAppBar;

  const DirectMessagesScreen({
    super.key,
    this.onBack,
    this.showBackButton = false,
    this.showAppBar = true,
  });

  @override
  State<DirectMessagesScreen> createState() => _DirectMessagesScreenState();
}

class _DirectMessagesScreenState extends State<DirectMessagesScreen> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';
  String _activeFilter = 'inbox'; // 'inbox' | 'requests' | 'unread'
  bool _showSearchBar = false;
  bool _isInitialLoading = true;

  @override
  void initState() {
    super.initState();
    _isInitialLoading = DirectMessagesService.instance.conversations.isEmpty;
    DirectMessagesService.instance.addListener(_onServiceUpdate);
    Future.delayed(const Duration(milliseconds: 280), () async {
      if (!mounted) return;
      await DirectMessagesService.instance.loadConversations();
      if (mounted && _isInitialLoading) {
        setState(() => _isInitialLoading = false);
      }
    });
    _searchController.addListener(() {
      setState(() {
        _searchQuery = _searchController.text.trim();
      });
    });
  }

  void _onServiceUpdate() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    DirectMessagesService.instance.removeListener(_onServiceUpdate);
    _searchController.dispose();
    super.dispose();
  }

  List<ConversationModel> get _filteredConversations {
    return DirectMessagesService.instance.conversations.where((conv) {
      if (_searchQuery.isNotEmpty) {
        final query = _searchQuery.toLowerCase();
        final matchesName = conv.user.name.toLowerCase().contains(query);
        final matchesUsername = conv.user.username.toLowerCase().contains(query);
        final matchesMessage = conv.lastMessage.toLowerCase().contains(query);
        final matchesProduct = conv.productContext?.title.toLowerCase().contains(query) ?? false;

        if (!matchesName && !matchesUsername && !matchesMessage && !matchesProduct) {
          return false;
        }
      }

      if (_activeFilter == 'requests') {
        return conv.isRequest == true;
      } else if (_activeFilter == 'unread') {
        return conv.unreadCount > 0;
      }
      return true;
    }).toList();
  }

  void _handleOpenChat(ConversationModel conversation) {
    Navigator.of(context).push(
      AppSlidePageRoute(
        builder: (_) => ChatConversationScreen(conversation: conversation),
      ),
    );
  }

  void _handleNewChat() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.adaptiveSurface(context),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.0)),
      ),
      builder: (sheetContext) {
        return DirectMessagesNewChatSheet(
          onUserSelected: (user) async {
            Navigator.of(sheetContext).pop();
            final targetUserId = user['id'] as String?;
            String convId = 'conv_${targetUserId ?? user['username']}';
            if (targetUserId != null) {
              final realConvId = await SupabaseService.instance.getOrCreateConversation(otherUserId: targetUserId);
              if (realConvId != null) {
                convId = realConvId;
              }
            }
            final conv = ConversationModel(
              id: convId,
              user: ConversationUser(
                id: targetUserId,
                name: user['full_name'] as String? ?? user['username'] as String? ?? 'Siswa SMKN 8 Semarang',
                username: user['username'] as String? ?? 'user',
                avatar: user['avatar_url'] as String? ?? '',
                classGroup: user['class_group'] as String? ?? 'SMKN 8 Semarang',
                isVerified: user['is_verified'] as bool? ?? false,
              ),
              lastMessage: '',
              timestamp: 'Baru saja',
              unreadCount: 0,
              isSender: true,
            );
            DirectMessagesService.instance.addOrUpdateConversation(conv);
            _handleOpenChat(conv);
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredConversations;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final searchBg = isDark ? AppColors.darkSurface : const Color(0xFFF4F5F7);
    final searchBorder = isDark ? AppColors.darkBorder : Colors.transparent;
    final searchIconColor = isDark ? AppColors.darkTextSecondary : const Color(0xFF94A3B8);
    final searchTextColor = AppColors.adaptiveText(context);
    final searchHintColor = isDark ? AppColors.darkTextSecondary : const Color(0xFF94A3B8);

    final content = Column(
      children: [
        Container(
          decoration: BoxDecoration(
            color: AppColors.adaptiveCanvas(context),
            border: Border(
              bottom: BorderSide(
                color: AppColors.adaptiveBorder(context),
                width: 0.8,
              ),
            ),
          ),
          child: Column(
            children: [
              if (widget.showAppBar)
                Padding(
                  padding: const EdgeInsets.fromLTRB(8.0, 8.0, 16.0, 10.0),
                  child: Row(
                    children: [
                      IconButton(
                        onPressed: () {
                          if (widget.onBack != null) {
                            widget.onBack!();
                          } else if (widget.showBackButton) {
                            Navigator.of(context).pop();
                          }
                        },
                        icon: Icon(
                          CupertinoIcons.back,
                          size: 22.0,
                          color: isDark ? Colors.white : const Color(0xFF0F172A),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          height: 38.0,
                          decoration: BoxDecoration(
                            color: searchBg,
                            borderRadius: BorderRadius.circular(19.0),
                            border: Border.all(color: searchBorder, width: 0.8),
                          ),
                          padding: const EdgeInsets.symmetric(horizontal: 12.0),
                          child: Row(
                            children: [
                              Icon(CupertinoIcons.search, size: 18.0, color: searchIconColor),
                              const SizedBox(width: 8.0),
                              Expanded(
                                child: TextField(
                                  controller: _searchController,
                                  style: TextStyle(
                                    fontFamily: 'SFPro',
                                    fontSize: 13.5,
                                    color: isDark ? Colors.white : const Color(0xFF0F172A),
                                  ),
                                  decoration: InputDecoration(
                                    hintText: 'Cari obrolan atau produk...',
                                    hintStyle: TextStyle(
                                      fontFamily: 'SFPro',
                                      fontSize: 13.5,
                                      color: searchIconColor,
                                    ),
                                    border: InputBorder.none,
                                    isDense: true,
                                    contentPadding: EdgeInsets.zero,
                                  ),
                                  onChanged: (val) => setState(() => _searchQuery = val),
                                ),
                              ),
                              if (_searchQuery.isNotEmpty)
                                GestureDetector(
                                  onTap: () {
                                    _searchController.clear();
                                    setState(() => _searchQuery = '');
                                  },
                                  child: Icon(CupertinoIcons.clear_circled_solid, size: 16.0, color: searchIconColor),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              if (!widget.showAppBar)
                SafeArea(
                  bottom: false,
                  child: SizedBox(
                    height: 52.0,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 6.0),
                      child: Row(
                        children: [
                          GestureDetector(
                            onTap: () => Navigator.of(context).maybePop(),
                            behavior: HitTestBehavior.opaque,
                            child: ClipOval(
                              child: LiquidGlassLens(
                                style: LiquidGlassStyle(
                                  shape: LiquidGlassShape.continuousRoundedRectangle(
                                    cornerRadius: 20.0,
                                  ),
                                  specular: const LiquidGlassLight.specular(thickness: 2.0, angle: 39),
                                  glow: const LiquidGlassLight.glow(angle: 129),
                                  refractionIndex: 1.08,
                                  refractionWidth: 12.0,
                                ),
                                child: Container(
                                  width: 40.0,
                                  height: 40.0,
                                  color: searchBg.withValues(alpha: 0.68),
                                  child: Icon(
                                    CupertinoIcons.chevron_back,
                                    size: 20.0,
                                    color: isDark ? Colors.white : const Color(0xFF1A1A1A),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10.0),
                          Expanded(
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(20.0),
                              child: LiquidGlassLens(
                                style: LiquidGlassStyle(
                                  shape: LiquidGlassShape.continuousRoundedRectangle(
                                    cornerRadius: 20.0,
                                  ),
                                  specular: const LiquidGlassLight.specular(thickness: 2.0, angle: 39),
                                  glow: const LiquidGlassLight.glow(angle: 129),
                                  refractionIndex: 1.08,
                                  refractionWidth: 12.0,
                                ),
                                child: Container(
                                  height: 40.0,
                                  decoration: BoxDecoration(
                                    color: searchBg.withValues(alpha: 0.68),
                                    borderRadius: BorderRadius.circular(20.0),
                                  ),
                                  padding: const EdgeInsets.symmetric(horizontal: 14.0),
                    child: Row(
                      children: [
                        Icon(CupertinoIcons.search, size: 18.0, color: searchIconColor),
                        const SizedBox(width: 8.0),
                        Expanded(
                          child: TextField(
                            controller: _searchController,
                            style: TextStyle(
                              fontFamily: 'SFPro',
                              fontSize: 13.5,
                              color: searchTextColor,
                            ),
                            decoration: InputDecoration(
                              hintText: 'Cari pesan...',
                              hintStyle: TextStyle(
                                fontFamily: 'SFPro',
                                fontSize: 13.5,
                                color: searchHintColor,
                              ),
                              border: InputBorder.none,
                              isDense: true,
                              contentPadding: EdgeInsets.zero,
                            ),
                          ),
                        ),
                        if (_searchQuery.isNotEmpty)
                          GestureDetector(
                            onTap: () => _searchController.clear(),
                            child: Icon(CupertinoIcons.clear_thick_circled, size: 16.0, color: searchIconColor),
                          ),
                      ],
                    ),
                  ),
                ),
                  ),
                ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              DirectMessagesFilterTabs(
                activeFilter: _activeFilter,
                onSelectFilter: (key) => setState(() => _activeFilter = key),
              ),
            ],
          ),
        ),
        Expanded(
          child: filtered.isNotEmpty
              ? ListView.separated(
                  padding: const EdgeInsets.only(top: 4.0, bottom: 120.0),
                  itemCount: (_searchQuery.isEmpty && _activeFilter == 'inbox')
                      ? filtered.length + 1
                      : filtered.length,
                  separatorBuilder: (context, index) => Divider(
                    height: 1.0,
                    thickness: 0.6,
                    color: AppColors.adaptiveDivider(context),
                    indent: 76.0,
                  ),
                  itemBuilder: (ctx, index) {
                    if (_searchQuery.isEmpty && _activeFilter == 'inbox' && index == 0) {
                      return DirectMessagesInviteTile(onTap: _handleNewChat);
                    }
                    final dataIndex = (_searchQuery.isEmpty && _activeFilter == 'inbox')
                        ? index - 1
                        : index;
                    final conv = filtered[dataIndex];
                    return ConversationListItem(
                      conversation: conv,
                      onTap: () => _handleOpenChat(conv),
                    );
                  },
                )
              : (_isInitialLoading || DirectMessagesService.instance.isFetchingConversations)
                  ? const SingleChildScrollView(
                      child: ConversationListSkeleton(itemCount: 6),
                    )
                  : DirectMessagesEmptyState(
                      activeFilter: _activeFilter,
                      searchQuery: _searchQuery,
                    ),
        ),
      ],
    );

    if (widget.showAppBar) {
      return Scaffold(
        backgroundColor: AppColors.adaptiveCanvas(context),
        body: SafeArea(bottom: false, child: content),
      );
    }

    return Container(color: AppColors.adaptiveCanvas(context), child: content);
  }
}
