import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/ui/default_profile_avatar.dart';

/// Bottom sheet dialog to search SMKN 8 students and initiate a new direct chat.
class DirectMessagesNewChatSheet extends StatefulWidget {
  final ValueChanged<Map<String, dynamic>> onUserSelected;

  const DirectMessagesNewChatSheet({
    super.key,
    required this.onUserSelected,
  });

  @override
  State<DirectMessagesNewChatSheet> createState() => _DirectMessagesNewChatSheetState();
}

class _DirectMessagesNewChatSheetState extends State<DirectMessagesNewChatSheet> {
  final TextEditingController _controller = TextEditingController();
  List<Map<String, dynamic>> _results = [];
  bool _isLoading = false;

  void _search(String query) async {
    final clean = query.trim();
    if (clean.isEmpty) {
      setState(() => _results = []);
      return;
    }
    setState(() => _isLoading = true);
    try {
      final res = await SupabaseService.instance.searchProfiles(clean);
      if (mounted) {
        setState(() {
          _results = res;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final inkColor = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF15110C);
    final mutedColor = isDark ? const Color(0xFF94A3B8) : const Color(0xFF605F52);
    final borderColor = isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4);
    final fieldBg = isDark ? AppColors.darkSurface : const Color(0xFFF8F4ED);

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Container(
        height: 480.0,
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
        child: Column(
          children: [
            Container(
              width: 36.0,
              height: 4.0,
              decoration: BoxDecoration(
                color: borderColor,
                borderRadius: BorderRadius.circular(9999.0),
              ),
            ),
            const SizedBox(height: 12.0),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Kirim Pesan Baru',
                  style: TextStyle(
                    fontSize: 17.0,
                    fontWeight: FontWeight.w700,
                    color: inkColor,
                    letterSpacing: -0.3,
                  ),
                ),
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: Icon(CupertinoIcons.xmark, size: 20.0, color: mutedColor),
                ),
              ],
            ),
            const SizedBox(height: 12.0),
            Container(
              height: 42.0,
              decoration: BoxDecoration(
                color: fieldBg,
                borderRadius: BorderRadius.circular(12.0),
                border: Border.all(color: borderColor, width: 1.0),
              ),
              child: Row(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10.0),
                    child: Icon(CupertinoIcons.search, size: 18.0, color: mutedColor),
                  ),
                  Expanded(
                    child: TextField(
                      controller: _controller,
                      autofocus: true,
                      onChanged: _search,
                      style: TextStyle(
                        fontSize: 14.0,
                        color: inkColor,
                      ),
                      decoration: InputDecoration(
                        hintText: 'Cari nama atau username siswa SMKN 8...',
                        hintStyle: TextStyle(
                          fontSize: 13.5,
                          color: mutedColor,
                        ),
                        border: InputBorder.none,
                        isDense: true,
                      ),
                    ),
                  ),
                  if (_controller.text.isNotEmpty)
                    GestureDetector(
                      onTap: () {
                        _controller.clear();
                        _search('');
                      },
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 10.0),
                        child: Icon(CupertinoIcons.clear_thick_circled, size: 16.0, color: mutedColor),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 10.0),
            Expanded(
              child: _isLoading
                  ? const Center(
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: Color(0xFF225BFF),
                      ),
                    )
                  : _results.isEmpty
                      ? Center(
                          child: Text(
                            _controller.text.isEmpty
                                ? 'Ketik nama siswa atau penjual untuk memulai percakapan.'
                                : 'Tidak ditemukan profil siswa dengan nama tersebut.',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 13.0, color: mutedColor),
                          ),
                        )
                      : ListView.separated(
                          itemCount: _results.length,
                          separatorBuilder: (context, index) => Divider(
                            height: 1.0,
                            color: borderColor,
                          ),
                          itemBuilder: (context, index) {
                            final user = _results[index];
                            final rawDisplayName = (user['display_name'] as String?)?.trim();
                            final rawUsername = (user['username'] as String?)?.trim();
                            final name = (rawDisplayName != null && rawDisplayName.isNotEmpty)
                                ? rawDisplayName
                                : ((rawUsername != null && rawUsername.isNotEmpty) ? '@$rawUsername' : 'Siswa');
                            final username = rawUsername ?? '';
                            final avatar = user['avatar_url'] as String? ?? '';
                            final classGroup = user['class_group'] as String? ?? 'SMKN 8 Semarang';

                            return ListTile(
                              contentPadding: const EdgeInsets.symmetric(vertical: 4.0),
                              leading: AppAvatar(
                                avatarUrl: avatar,
                                size: 40.0,
                                name: name,
                                username: username,
                              ),
                              title: Text(
                                name,
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  fontSize: 14.5,
                                  color: inkColor,
                                ),
                              ),
                              subtitle: Text(
                                '@$username · $classGroup',
                                style: TextStyle(
                                  fontSize: 12.0,
                                  color: mutedColor,
                                ),
                              ),
                              onTap: () => widget.onUserSelected(user),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
