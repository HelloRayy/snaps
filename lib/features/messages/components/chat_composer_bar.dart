import 'dart:io';
import 'dart:ui';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:liquid_glass_easy/liquid_glass_easy.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/services/snaps_asset_picker.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// ChatComposerBar - Modern Unified Pill (Instagram & Threads style)
///
/// Architecture:
/// - Unified pill container (radius 24dp) wrapping integrated media button, text input, and send action
/// - Brand primary action color (#3D38F5 / AppColors.primary)
/// - Adaptive dark & light mode support
/// - Smooth multiline auto-expansion up to 5 lines
class ChatComposerBar extends StatefulWidget {
  final ValueChanged<String> onSendMessage;
  final void Function(String text, List<String> images)? onSendMessageWithMedia;
  final VoidCallback? onAttachmentTap;
  final String placeholder;
  final VoidCallback? onTap;
  final FocusNode? focusNode;
  final String? initialText;
  final ChatMessageModel? replyingTo;
  final String? replyingToSenderName;
  final VoidCallback? onCancelReply;

  const ChatComposerBar({
    super.key,
    required this.onSendMessage,
    this.onSendMessageWithMedia,
    this.onAttachmentTap,
    this.placeholder = 'Message',
    this.onTap,
    this.focusNode,
    this.initialText,
    this.replyingTo,
    this.replyingToSenderName,
    this.onCancelReply,
  });

  @override
  State<ChatComposerBar> createState() => _ChatComposerBarState();
}

class _ChatComposerBarState extends State<ChatComposerBar> {
  late final TextEditingController _controller;
  late final FocusNode _focusNode;
  bool _internalFocusNode = false;
  bool _canSend = false;
  bool _isSendPressed = false;
  final List<String> _attachedImages = [];

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.initialText ?? '');
    _canSend = _controller.text.trim().isNotEmpty;
    _controller.addListener(_handleTextChanged);
    if (widget.focusNode != null) {
      _focusNode = widget.focusNode!;
    } else {
      _focusNode = FocusNode();
      _internalFocusNode = true;
    }
    _focusNode.addListener(_handleFocusChanged);
  }

  @override
  void didUpdateWidget(covariant ChatComposerBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.replyingTo != null && widget.replyingTo?.id != oldWidget.replyingTo?.id) {
      _focusNode.requestFocus();
    }
  }

  void _handleFocusChanged() {
    if (_focusNode.hasFocus) {
      widget.onTap?.call();
    }
  }

  void _handleTextChanged() {
    final canSend = _controller.text.trim().isNotEmpty || _attachedImages.isNotEmpty;
    if (canSend != _canSend) {
      setState(() => _canSend = canSend);
    }
  }

  @override
  void dispose() {
    _focusNode.removeListener(_handleFocusChanged);
    if (_internalFocusNode) {
      _focusNode.dispose();
    }
    _controller.removeListener(_handleTextChanged);
    _controller.dispose();
    super.dispose();
  }

  void _pickImages() async {
    if (widget.onAttachmentTap != null) {
      widget.onAttachmentTap!();
      return;
    }
    final remaining = 5 - _attachedImages.length;
    if (remaining <= 0) return;
    final picked = await SnapsAssetPicker.pickImages(context, maxImages: remaining);
    if (picked != null && picked.isNotEmpty && mounted) {
      setState(() {
        for (final file in picked) {
          if (_attachedImages.length < 5) {
            _attachedImages.add(file.path);
          }
        }
        _canSend = _controller.text.trim().isNotEmpty || _attachedImages.isNotEmpty;
      });
    }
  }

  void _handleSend() {
    final text = _controller.text.trim();
    if (text.isEmpty && _attachedImages.isEmpty) return;

    final imagesToSend = List<String>.from(_attachedImages);
    if (imagesToSend.isNotEmpty && widget.onSendMessageWithMedia != null) {
      widget.onSendMessageWithMedia!(text, imagesToSend);
    } else {
      widget.onSendMessage(text);
    }
    _controller.clear();
    setState(() {
      _attachedImages.clear();
      _canSend = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.paddingOf(context).bottom;
    final isKeyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final pillBgColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final pillBorderColor = isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textColor = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF0F172A);
    final hintColor = isDark ? const Color(0xFF64748B) : const Color(0xFF94A3B8);
    final iconColor = isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

    return Container(
      color: Colors.transparent,
      padding: EdgeInsets.only(
        left: 14.0,
        right: 14.0,
        top: 6.0,
        bottom: isKeyboardOpen
            ? 8.0
            : (bottomPadding > 0 ? bottomPadding + 4.0 : 12.0),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 0. REPLY PREVIEW BANNER (Gaya CommentInputBar)
          if (widget.replyingTo != null) ...[
            Container(
              margin: const EdgeInsets.only(bottom: 6.0),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16.0),
                border: Border.all(
                  color: isDark ? AppColors.darkBorder : const Color(0xFFE2E8F0),
                  width: 0.8,
                ),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16.0),
                child: LiquidGlassLens(
                  style: LiquidGlassStyle(
                    shape: const LiquidGlassShape.continuousRoundedRectangle(cornerRadius: 16),
                    specular: const LiquidGlassLight.specular(thickness: 3.2, angle: 39),
                    glow: const LiquidGlassLight.glow(angle: 129),
                    refractionIndex: 1.12,
                    refractionWidth: 14.0,
                    magnification: 1.03,
                    blur: 12.0,
                    color: isDark
                        ? AppColors.darkSurfaceElevated.withValues(alpha: 0.68)
                        : Colors.white.withValues(alpha: 0.68),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 6.0),
                    child: Row(
                      children: [
                        Container(
                          width: 2.5,
                          height: 26.0,
                          decoration: BoxDecoration(
                            color: AppColors.primary,
                            borderRadius: BorderRadius.circular(2.0),
                          ),
                        ),
                        const SizedBox(width: 8.0),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'Membalas ${widget.replyingTo!.isMe ? 'Anda' : (widget.replyingToSenderName ?? 'Pengguna')}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.primary,
                                ),
                              ),
                              Text(
                                widget.replyingTo!.text.isNotEmpty
                                    ? widget.replyingTo!.text
                                    : (widget.replyingTo!.images.isNotEmpty ? 'Foto' : 'Pesan'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12.0,
                                  color: AppColors.adaptiveMuted(context),
                                ),
                              ),
                            ],
                          ),
                        ),
                        GestureDetector(
                          onTap: widget.onCancelReply,
                          behavior: HitTestBehavior.opaque,
                          child: Padding(
                            padding: const EdgeInsets.all(6.0),
                            child: Icon(
                              LucideIcons.x,
                              size: 16.0,
                              color: iconColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],

          // 1. ATTACHED IMAGES PREVIEW STRIP
          if (_attachedImages.isNotEmpty) ...[
            Container(
              height: 64.0,
              margin: const EdgeInsets.only(bottom: 8.0),
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _attachedImages.length + (_attachedImages.length < 5 ? 1 : 0),
                separatorBuilder: (_, _) => const SizedBox(width: 8.0),
                itemBuilder: (context, index) {
                  if (index == _attachedImages.length) {
                    return GestureDetector(
                      onTap: _pickImages,
                      child: Container(
                        width: 60.0,
                        height: 60.0,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12.0),
                          border: Border.all(
                            color: isDark ? const Color(0xFF334155) : const Color(0xFFCBD5E1),
                            width: 1.0,
                          ),
                          color: isDark ? const Color(0xFF1E293B) : const Color(0xFFF1F5F9),
                        ),
                        child: Center(
                          child: Icon(
                            CupertinoIcons.plus,
                            size: 20.0,
                            color: iconColor,
                          ),
                        ),
                      ),
                    );
                  }

                  final imagePath = _attachedImages[index];
                  return Stack(
                    clipBehavior: Clip.none,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12.0),
                        child: Container(
                          width: 60.0,
                          height: 60.0,
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
                              width: 0.8,
                            ),
                          ),
                          child: Image.file(
                            File(imagePath),
                            width: 60.0,
                            height: 60.0,
                            fit: BoxFit.cover,
                          ),
                        ),
                      ),
                      Positioned(
                        top: -4.0,
                        right: -4.0,
                        child: GestureDetector(
                          onTap: () {
                            setState(() {
                              _attachedImages.removeAt(index);
                              _canSend = _controller.text.trim().isNotEmpty || _attachedImages.isNotEmpty;
                            });
                          },
                          child: Container(
                            width: 20.0,
                            height: 20.0,
                            decoration: const BoxDecoration(
                              color: Color(0xCC000000),
                              shape: BoxShape.circle,
                            ),
                            child: const Center(
                              child: Icon(
                                CupertinoIcons.xmark,
                                size: 11.0,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ],

          // 2. UNIFIED FLOATING COMPOSER BOX (Integrated Media, Input, & Send in ONE card)
          Container(
            constraints: const BoxConstraints(
              minHeight: 52.0,
              maxHeight: 124.0,
            ),
            decoration: BoxDecoration(
              color: pillBgColor,
              borderRadius: BorderRadius.circular(24.0),
              border: Border.all(
                color: pillBorderColor,
                width: 1.0,
              ),
              boxShadow: [
                BoxShadow(
                  color: isDark ? const Color(0x3D000000) : const Color(0x0F0F172A),
                  blurRadius: 12.0,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 4.0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                // A. Direct Attachment Icon (Inside unified pill)
                Padding(
                  padding: const EdgeInsets.only(bottom: 2.0, left: 2.0),
                  child: GestureDetector(
                    onTap: _pickImages,
                    behavior: HitTestBehavior.opaque,
                    child: SizedBox(
                      width: 42.0,
                      height: 42.0,
                      child: Stack(
                        clipBehavior: Clip.none,
                        alignment: Alignment.center,
                        children: [
                          Icon(
                            LucideIcons.image,
                            size: 21.0,
                            color: _attachedImages.isNotEmpty
                                ? AppColors.primary
                                : iconColor,
                          ),
                          if (_attachedImages.isNotEmpty)
                            Positioned(
                              top: 2.0,
                              right: 2.0,
                              child: Container(
                                width: 16.0,
                                height: 16.0,
                                decoration: const BoxDecoration(
                                  color: AppColors.primary,
                                  shape: BoxShape.circle,
                                ),
                                child: Center(
                                  child: Text(
                                    '${_attachedImages.length}',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 9.0,
                                      fontWeight: FontWeight.w700,
                                      height: 1.0,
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
                const SizedBox(width: 4.0),

                // B. Multiline Text Input Field (auto-expanding up to 4 lines, scrollable when long)
                Expanded(
                  child: TextField(
                    controller: _controller,
                    focusNode: _focusNode,
                    onTap: widget.onTap,
                    textAlignVertical: TextAlignVertical.center,
                    textInputAction: TextInputAction.newline,
                    keyboardType: TextInputType.multiline,
                    minLines: 1,
                    maxLines: 4,
                    style: TextStyle(
                      fontFamily: 'SFPro',
                      fontSize: 15.5,
                      color: textColor,
                      letterSpacing: -0.2,
                    ),
                    decoration: InputDecoration(
                      hintText: widget.placeholder,
                      hintStyle: TextStyle(
                        fontFamily: 'SFPro',
                        fontSize: 15.5,
                        color: hintColor,
                        letterSpacing: -0.2,
                      ),
                      border: InputBorder.none,
                      isDense: true,
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                ),
                const SizedBox(width: 4.0),

                // C. Trailing Action: Send Button or Universal Naked Emoji Icon
                Padding(
                  padding: const EdgeInsets.only(bottom: 2.0, right: 2.0),
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 180),
                    transitionBuilder: (child, anim) => ScaleTransition(scale: anim, child: child),
                    child: _canSend
                        ? GestureDetector(
                            key: const ValueKey('send_button'),
                            onTapDown: (_) => setState(() => _isSendPressed = true),
                            onTapUp: (_) => setState(() => _isSendPressed = false),
                            onTapCancel: () => setState(() => _isSendPressed = false),
                            onTap: _handleSend,
                            child: AnimatedScale(
                              scale: _isSendPressed ? 0.90 : 1.0,
                              duration: const Duration(milliseconds: 90),
                              curve: Curves.easeOutCubic,
                              child: Container(
                                width: 40.0,
                                height: 40.0,
                                decoration: const BoxDecoration(
                                  color: AppColors.primary,
                                  shape: BoxShape.circle,
                                ),
                                child: const Center(
                                  child: Icon(
                                    LucideIcons.arrowUp,
                                    size: 19.0,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ),
                          )
                        : GestureDetector(
                            key: const ValueKey('emoji_button'),
                            onTap: () => HapticFeedback.selectionClick(),
                            behavior: HitTestBehavior.opaque,
                            child: SizedBox(
                              width: 42.0,
                              height: 42.0,
                              child: Center(
                                child: Icon(
                                  LucideIcons.smile,
                                  color: iconColor,
                                  size: 22.0,
                                ),
                              ),
                            ),
                          ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
