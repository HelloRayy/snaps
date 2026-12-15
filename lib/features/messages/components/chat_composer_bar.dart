import 'dart:io';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/core/services/snaps_asset_picker.dart';
import 'package:snapan_market/core/theme/app_colors.dart';
import 'package:snapan_market/features/messages/components/chat_composer_reply_card.dart';
import 'package:snapan_market/features/messages/models/chat_message_model.dart';

/// Astryx-styled stacked DM composer with nested reply card and attachment bar.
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
    this.placeholder = 'Tulis pesan...',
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
  static const Color _astryxBlue = Color(0xFF225BFF);
  static const Cubic _astryxEase = Cubic(0.24, 1.0, 0.4, 1.0);

  late final TextEditingController _controller;
  late final FocusNode _focusNode;
  bool _internalFocusNode = false;
  bool _canSend = false;
  bool _isFocused = false;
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
    _isFocused = _focusNode.hasFocus;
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
    if (_isFocused != _focusNode.hasFocus && mounted) {
      setState(() => _isFocused = _focusNode.hasFocus);
    }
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
    if (_internalFocusNode) _focusNode.dispose();
    _controller.removeListener(_handleTextChanged);
    _controller.dispose();
    super.dispose();
  }

  Future<void> _pickImages() async {
    HapticFeedback.lightImpact();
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
          if (_attachedImages.length < 5) _attachedImages.add(file.path);
        }
        _canSend = _controller.text.trim().isNotEmpty || _attachedImages.isNotEmpty;
      });
    }
  }

  void _handleSend() {
    final text = _controller.text.trim();
    if (text.isEmpty && _attachedImages.isEmpty) return;

    HapticFeedback.lightImpact();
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

  Widget _buildAttachmentsStrip(bool isDark) {
    return SizedBox(
      height: 60.0,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _attachedImages.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8.0),
        itemBuilder: (context, index) {
          return Stack(
            clipBehavior: Clip.none,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(12.0),
                child: Image.file(
                  File(_attachedImages[index]),
                  width: 56.0,
                  height: 56.0,
                  fit: BoxFit.cover,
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
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white : const Color(0xFF15110C),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      CupertinoIcons.xmark,
                      size: 11.0,
                      color: isDark ? const Color(0xFF15110C) : Colors.white,
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.paddingOf(context).bottom;
    final isKeyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final cardBg = isDark ? AppColors.darkSurfaceElevated : Colors.white;
    final restBorder = isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4);
    final inkColor = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF15110C);
    final mutedInk = isDark ? const Color(0xFF94A3B8) : const Color(0xFF605F52);
    final toolBg = isDark ? const Color(0xFF334155) : const Color(0x12053659);
    final sendIdleBg = isDark ? const Color(0xFF334155) : const Color(0x14053659);

    return Padding(
      padding: EdgeInsets.fromLTRB(
        14.0,
        6.0,
        14.0,
        isKeyboardOpen ? 8.0 : (bottomPadding > 0 ? bottomPadding + 4.0 : 12.0),
      ),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 125),
        curve: _astryxEase,
        padding: const EdgeInsets.all(8.0),
        decoration: BoxDecoration(
          color: cardBg,
          borderRadius: BorderRadius.circular(24.0),
          border: Border.all(
            color: _isFocused ? _astryxBlue : restBorder,
            width: 1.0,
          ),
          boxShadow: [
            if (_isFocused)
              const BoxShadow(
                color: Color(0x2E225BFF),
                blurRadius: 0.0,
                spreadRadius: 2.0,
              ),
            BoxShadow(
              color: isDark ? const Color(0x33000000) : const Color(0x14000000),
              blurRadius: 2.0,
              offset: const Offset(0, 1),
            ),
            BoxShadow(
              color: isDark ? const Color(0x3D000000) : const Color(0x14000000),
              blurRadius: 12.0,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (widget.replyingTo != null) ...[
              ChatComposerReplyCard(
                replyingTo: widget.replyingTo!,
                senderName: widget.replyingToSenderName,
                onCancel: widget.onCancelReply,
              ),
              const SizedBox(height: 8.0),
            ],
            if (_attachedImages.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4.0),
                child: _buildAttachmentsStrip(isDark),
              ),
              const SizedBox(height: 6.0),
            ],
            Padding(
              padding: const EdgeInsets.fromLTRB(10.0, 6.0, 10.0, 2.0),
              child: TextField(
                controller: _controller,
                focusNode: _focusNode,
                onTap: widget.onTap,
                textInputAction: TextInputAction.newline,
                keyboardType: TextInputType.multiline,
                minLines: 1,
                maxLines: 4,
                style: TextStyle(
                  fontSize: 14.5,
                  height: 1.45,
                  color: inkColor,
                ),
                decoration: InputDecoration(
                  hintText: widget.placeholder,
                  hintStyle: TextStyle(
                    fontSize: 14.5,
                    height: 1.45,
                    color: mutedInk,
                  ),
                  border: InputBorder.none,
                  isDense: true,
                  contentPadding: EdgeInsets.zero,
                ),
              ),
            ),
            const SizedBox(height: 8.0),
            Padding(
              padding: const EdgeInsets.fromLTRB(2.0, 2.0, 2.0, 0.0),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  GestureDetector(
                    onTap: _pickImages,
                    behavior: HitTestBehavior.opaque,
                    child: Padding(
                      padding: const EdgeInsets.all(4.0),
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: [
                          Container(
                            width: 34.0,
                            height: 34.0,
                            decoration: BoxDecoration(
                              color: _attachedImages.isNotEmpty
                                  ? const Color(0xFFE6F0FF)
                                  : toolBg,
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              LucideIcons.plus,
                              size: 16.0,
                              color: _attachedImages.isNotEmpty ? _astryxBlue : inkColor,
                            ),
                          ),
                          if (_attachedImages.isNotEmpty)
                            Positioned(
                              top: -2.0,
                              right: -2.0,
                              child: Container(
                                width: 16.0,
                                height: 16.0,
                                decoration: const BoxDecoration(
                                  color: _astryxBlue,
                                  shape: BoxShape.circle,
                                ),
                                alignment: Alignment.center,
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
                        ],
                      ),
                    ),
                  ),
                  GestureDetector(
                    onTapDown: (_) => setState(() => _isSendPressed = true),
                    onTapUp: (_) => setState(() => _isSendPressed = false),
                    onTapCancel: () => setState(() => _isSendPressed = false),
                    onTap: _canSend ? _handleSend : null,
                    behavior: HitTestBehavior.opaque,
                    child: Padding(
                      padding: const EdgeInsets.all(4.0),
                      child: AnimatedScale(
                        scale: _isSendPressed && _canSend ? 0.92 : 1.0,
                        duration: const Duration(milliseconds: 125),
                        curve: _astryxEase,
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 175),
                          curve: _astryxEase,
                          width: 36.0,
                          height: 36.0,
                          decoration: BoxDecoration(
                            color: _canSend ? _astryxBlue : sendIdleBg,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            LucideIcons.arrowUp,
                            size: 17.0,
                            color: _canSend ? Colors.white : mutedInk,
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
      ),
    );
  }
}
