import 'dart:io';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:snapan_market/core/models/mascot_flair_model.dart';
import 'package:snapan_market/core/services/supabase_service.dart';
import 'package:snapan_market/core/services/mascot_feature_notice_service.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/core/utils/snaps_toast.dart';
import 'package:snapan_market/features/auth/models/auth_constants.dart';
import 'package:snapan_market/features/profile/components/discard_changes_dialog.dart';
import 'package:snapan_market/features/profile/components/edit_profile_avatar_section.dart';
import 'package:snapan_market/features/profile/components/edit_profile_bottom_bar.dart';
import 'package:snapan_market/features/profile/components/edit_profile_form_fields.dart';
import 'package:snapan_market/features/profile/models/profile_user_model.dart';

/// Full Edit Profile Screen (<250 lines orchestrator).
class EditProfileScreen extends StatefulWidget {
  final ProfileUserModel initialUser;
  final ValueChanged<ProfileUserModel> onSave;

  const EditProfileScreen({
    super.key,
    required this.initialUser,
    required this.onSave,
  });

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  late final TextEditingController _nameController;
  late final TextEditingController _usernameController;
  late final TextEditingController _passwordController;
  late final TextEditingController _bioController;
  late final TextEditingController _linkController;
  String _initialPassword = '';
  bool _showPassword = false;

  String? _selectedGrade;
  String? _selectedMajor;
  String? _selectedClassNum;

  late String _avatar;
  MascotFlairModel? _mascotFlair;
  late List<String> _tags;
  late bool _showSalesStats;
  bool _isSaving = false;
  bool _showClassError = false;

  @override
  void initState() {
    super.initState();
    MascotFeatureNoticeService.instance.markSeen();
    final initialDisplayName = (widget.initialUser.displayName ?? '').trim();
    _nameController = TextEditingController(text: initialDisplayName);
    _usernameController = TextEditingController(text: widget.initialUser.username.replaceAll('@', ''));
    _passwordController = TextEditingController();
    _loadInitialPassword();
    _bioController = TextEditingController(text: widget.initialUser.bio);
    _linkController = TextEditingController(text: widget.initialUser.link ?? '');

    _nameController.addListener(_onFieldChanged);
    _usernameController.addListener(_onFieldChanged);
    _passwordController.addListener(_onFieldChanged);
    _bioController.addListener(_onFieldChanged);
    _linkController.addListener(_onFieldChanged);

    final parsedClass = AuthConstants.parseClassGroup(widget.initialUser.classGroup);
    _selectedGrade = parsedClass.grade;
    _selectedMajor = parsedClass.major;
    _selectedClassNum = parsedClass.classNum;

    _avatar = widget.initialUser.avatar;
    _mascotFlair = widget.initialUser.mascotFlair;
    _tags = List<String>.from(widget.initialUser.tags);
    _showSalesStats = widget.initialUser.showSalesStats;
  }

  void _onFieldChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _loadInitialPassword() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString('last_login_password') ?? '';
    if (saved.isNotEmpty && mounted) {
      setState(() {
        _initialPassword = saved;
        _passwordController.text = saved;
      });
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _usernameController.dispose();
    _passwordController.dispose();
    _bioController.dispose();
    _linkController.dispose();
    super.dispose();
  }

  void _updateClass({String? grade, String? major, String? classNum}) {
    setState(() {
      if (grade != null) _selectedGrade = grade;
      if (major != null) _selectedMajor = major;
      if (classNum != null) _selectedClassNum = classNum;
      if (_selectedGrade != null && _selectedMajor != null && _selectedClassNum != null) {
        _showClassError = false;
      }
    });
  }

  String get _currentClassGroup {
    if (_selectedGrade != null && _selectedMajor != null && _selectedClassNum != null) {
      return '$_selectedGrade $_selectedMajor $_selectedClassNum';
    }
    return widget.initialUser.classGroup;
  }

  bool get _hasChanges {
    final cleanInitialUsername = widget.initialUser.username.replaceAll('@', '').toLowerCase();
    final cleanCurrentUsername = _usernameController.text.trim().toLowerCase();
    final initialDisplayName = (widget.initialUser.displayName ?? '').trim();

    return _nameController.text.trim() != initialDisplayName ||
        cleanCurrentUsername != cleanInitialUsername ||
        _bioController.text.trim() != widget.initialUser.bio.trim() ||
        ((widget.initialUser.nis == null || widget.initialUser.nis!.isEmpty) &&
            _currentClassGroup.trim() != widget.initialUser.classGroup.trim()) ||
        _linkController.text.trim() != (widget.initialUser.link ?? '').trim() ||
        _avatar != widget.initialUser.avatar ||
        _mascotFlair?.toJson().toString() != widget.initialUser.mascotFlair?.toJson().toString() ||
        _showSalesStats != widget.initialUser.showSalesStats ||
        _tags.join(',') != widget.initialUser.tags.join(',') ||
        (_passwordController.text.isNotEmpty && _passwordController.text != _initialPassword);
  }

  Future<void> _handleAttemptExit() async {
    if (_isSaving) return;
    if (!_hasChanges) {
      Navigator.of(context).pop();
      return;
    }
    final shouldDiscard = await DiscardChangesDialog.show(context);
    if (shouldDiscard == true && mounted) Navigator.of(context).pop();
  }

  Future<void> _handleSave() async {
    if (_isSaving) return;

    final hasAnyClassSelected = _selectedGrade != null || _selectedMajor != null || _selectedClassNum != null;
    final isClassComplete = _selectedGrade != null && _selectedMajor != null && _selectedClassNum != null;

    if (hasAnyClassSelected && !isClassComplete) {
      setState(() => _showClassError = true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Lengkapi semua data kelas (Tingkat, Jurusan, dan Ruang)'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final rawName = _nameController.text.trim();
    if (rawName.isNotEmpty && rawName.length < 3) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Nama tampilan minimal 3 karakter (atau kosongkan)'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    if (rawName.isNotEmpty && AuthConstants.isProfane(rawName)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Nama mengandung kata yang tidak diperbolehkan'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final cleanName = rawName.isEmpty ? widget.initialUser.name : rawName;
    final rawUsername = _usernameController.text.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
    final cleanUsername = rawUsername.isEmpty ? widget.initialUser.username.replaceAll('@', '').toLowerCase() : rawUsername;

    if (cleanUsername.length < 3 || cleanUsername.length > 20) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Username harus berupa 3-20 karakter alfanumerik'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    if (AuthConstants.isReservedUsername(cleanUsername)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Username ini dilindungi dan tidak dapat digunakan'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    if (AuthConstants.isProfane(cleanUsername)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Nama mengandung kata yang tidak diperbolehkan'),
          backgroundColor: Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final isClassLocked = widget.initialUser.nis != null && widget.initialUser.nis!.trim().isNotEmpty;
    final cleanClass = isClassLocked ? widget.initialUser.classGroup : (_currentClassGroup.isEmpty ? widget.initialUser.classGroup : _currentClassGroup);
    final cleanInitialUsername = widget.initialUser.username.replaceAll('@', '').toLowerCase();

    setState(() => _isSaving = true);

    try {
      if (cleanUsername != cleanInitialUsername) {
        final isTaken = await SupabaseService.instance.isUsernameTaken(cleanUsername);
        if (isTaken) {
          if (mounted) {
            setState(() => _isSaving = false);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('Username @$cleanUsername sudah digunakan oleh akun lain.'),
                backgroundColor: const Color(0xFFEF4444),
                behavior: SnackBarBehavior.floating,
              ),
            );
          }
          return;
        }
      }

      String finalAvatarUrl = _avatar;
      if (finalAvatarUrl.isNotEmpty &&
          !finalAvatarUrl.startsWith('http://') &&
          !finalAvatarUrl.startsWith('https://') &&
          !finalAvatarUrl.startsWith('assets/')) {
        final file = File(finalAvatarUrl);
        if (await file.exists()) {
          final bytes = await file.readAsBytes();
          final fileName = finalAvatarUrl.split(Platform.pathSeparator).last;
          var uploaded = await SupabaseService.instance.uploadImage(
            bytes: bytes,
            fileName: fileName,
            bucket: 'avatars',
          );
          if (uploaded == null || uploaded.isEmpty) {
            uploaded = await SupabaseService.instance.uploadImage(
              bytes: bytes,
              fileName: fileName,
              bucket: 'market-media',
            );
          }
          if (uploaded != null && uploaded.isNotEmpty) {
            finalAvatarUrl = uploaded;
          } else {
            if (mounted) {
              setState(() => _isSaving = false);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Gagal mengunggah foto profil. Coba pilih ulang foto.'),
                  behavior: SnackBarBehavior.floating,
                ),
              );
            }
            return;
          }
        }
      }

      final currentUser = SupabaseService.instance.currentUser;
      final preservedFullName = widget.initialUser.name.startsWith('@')
          ? cleanName
          : widget.initialUser.name;
      if (currentUser != null) {
        await SupabaseService.instance.updateProfile(
          userId: currentUser.id,
          fullName: preservedFullName,
          displayName: cleanName,
          username: cleanUsername,
          classGroup: cleanClass,
          avatarUrl: finalAvatarUrl,
          bio: _bioController.text.trim(),
          tags: _tags,
          link: _linkController.text.trim(),
          mascotFlair: _mascotFlair?.toJson(),
        );
      }

      final updated = widget.initialUser.copyWith(
        name: preservedFullName,
        displayName: cleanName,
        username: cleanUsername,
        avatar: finalAvatarUrl,
        bio: _bioController.text.trim(),
        classGroup: cleanClass,
        link: _linkController.text.trim(),
        tags: _tags,
        showSalesStats: _showSalesStats,
        mascotFlair: _mascotFlair,
      );

      if (_passwordController.text.isNotEmpty && _passwordController.text != _initialPassword) {
        if (_passwordController.text.length < 6) {
          setState(() => _isSaving = false);
          SnapsToast.error(context, 'Kata sandi minimal 6 karakter', hasBottomNav: false);
          return;
        }
        await SupabaseService.instance.auth.updatePassword(_passwordController.text);
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('last_login_password', _passwordController.text);
      }

      widget.onSave(updated);

      if (mounted) {
        setState(() => _isSaving = false);
        Navigator.of(context).pop();
        SnapsToast.success(context, 'Profil berhasil diperbarui', hasBottomNav: false);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isSaving = false);
        SnapsToast.error(context, 'Gagal menyimpan profil: $e', hasBottomNav: false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isKeyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    return PopScope(
      canPop: !_hasChanges && !_isSaving,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _handleAttemptExit();
      },
      child: Scaffold(
        backgroundColor: AppColors.adaptiveCanvas(context),
        appBar: AppBar(
          backgroundColor: AppColors.adaptiveCanvas(context),
          elevation: 0,
          leading: IconButton(
            icon: Icon(CupertinoIcons.chevron_back, color: AppColors.adaptiveText(context)),
            onPressed: _handleAttemptExit,
          ),
          title: Text(
            'Edit Profil',
            style: TextStyle(
              fontSize: 17.0,
              fontWeight: FontWeight.w700,
              color: AppColors.adaptiveText(context),
            ),
          ),
          actions: [
            TextButton(
              onPressed: (_hasChanges && !_isSaving) ? _handleSave : null,
              child: _isSaving
                  ? const SizedBox(
                      width: 16.0,
                      height: 16.0,
                      child: CircularProgressIndicator(strokeWidth: 2.0, color: AppColors.primary),
                    )
                  : Text(
                      'Simpan',
                      style: TextStyle(
                        fontSize: 15.0,
                        fontWeight: FontWeight.w700,
                        color: _hasChanges ? AppColors.primary : const Color(0xFF94A3B8),
                      ),
                    ),
            ),
          ],
        ),
        body: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
                padding: const EdgeInsets.fromLTRB(20.0, 4.0, 20.0, 24.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    EditProfileAvatarSection(
                      nameController: _nameController,
                      currentAvatar: _avatar,
                      onAvatarChanged: (newAvatar) => setState(() => _avatar = newAvatar),
                      currentMascotFlair: _mascotFlair,
                      onMascotFlairChanged: (flair) => setState(() => _mascotFlair = flair),
                      canUseMascot: widget.initialUser.canUseMascot,
                    ),
                    EditProfileFormFields(
                      usernameController: _usernameController,
                      passwordController: _passwordController,
                      showPassword: _showPassword,
                      onTogglePassword: () => setState(() => _showPassword = !_showPassword),
                      bioController: _bioController,
                      linkController: _linkController,
                      selectedGrade: _selectedGrade,
                      selectedMajor: _selectedMajor,
                      selectedClassNum: _selectedClassNum,
                      showClassError: _showClassError,
                      isClassLocked: widget.initialUser.nis != null && widget.initialUser.nis!.trim().isNotEmpty,
                      userNis: widget.initialUser.nis,
                      onGradeChanged: (val) => _updateClass(grade: val),
                      onMajorChanged: (val) => _updateClass(major: val),
                      onClassNumChanged: (val) => _updateClass(classNum: val),
                      tags: _tags,
                      onTagsChanged: (t) => setState(() => _tags = t),
                      showSalesStats: _showSalesStats,
                      onToggleSalesStats: (v) => setState(() => _showSalesStats = v),
                    ),
                  ],
                ),
              ),
            ),
            if (!isKeyboardOpen)
              EditProfileBottomBar(
                isSaving: _isSaving,
                onDiscard: _handleAttemptExit,
                onSave: _handleSave,
              ),
          ],
        ),
      ),
    );
  }
}
