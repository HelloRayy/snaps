import 'dart:io';
import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:snapan_market/features/feed/components/lightbox/media_lightbox_dialog.dart';

/// Media grid (1–4+ images) and overlay timestamp for [ChatMessageBubble].
class ChatBubbleMediaGrid extends StatelessWidget {
  final List<String> images;
  final Widget? timestampOverlay;

  const ChatBubbleMediaGrid({
    super.key,
    required this.images,
    this.timestampOverlay,
  });

  Widget _buildSingleTile(
    BuildContext context,
    int index, {
    double? height,
    int? extraCount,
    bool preserveAspect = false,
  }) {
    final url = images[index];
    final fit = preserveAspect ? BoxFit.contain : BoxFit.cover;
    final double? width = preserveAspect ? null : double.infinity;
    final imageWidget = url.startsWith('http')
        ? Image.network(
            url,
            height: height,
            width: width,
            fit: fit,
            loadingBuilder: (_, child, progress) {
              if (progress == null) return child;
              return Container(
                height: height ?? 180.0,
                width: preserveAspect ? 200.0 : double.infinity,
                color: const Color(0x14000000),
                child: const Center(
                  child: CircularProgressIndicator(strokeWidth: 2.0),
                ),
              );
            },
            errorBuilder: (_, _, _) => Container(
              height: height ?? 140.0,
              width: preserveAspect ? 200.0 : double.infinity,
              color: const Color(0x14000000),
              child: const Center(
                child: Icon(LucideIcons.imageOff, color: Colors.grey),
              ),
            ),
          )
        : Image.file(
            File(url),
            height: height,
            width: width,
            fit: fit,
          );

    return GestureDetector(
      onTap: () {
        MediaLightboxDialog.show(
          context: context,
          images: images,
          initialIndex: index,
        );
      },
      child: Stack(
        fit: StackFit.passthrough,
        children: [
          imageWidget,
          if (extraCount != null && extraCount > 0)
            Positioned.fill(
              child: Container(
                color: Colors.black.withValues(alpha: 0.52),
                alignment: Alignment.center,
                child: Text(
                  '+$extraCount',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22.0,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    const double gap = 3.0;
    final Widget grid;

    if (images.length == 1) {
      grid = ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 460.0),
        child: _buildSingleTile(context, 0, preserveAspect: true),
      );
    } else if (images.length == 2) {
      grid = Row(
        children: [
          Expanded(child: _buildSingleTile(context, 0, height: 165.0)),
          const SizedBox(width: gap),
          Expanded(child: _buildSingleTile(context, 1, height: 165.0)),
        ],
      );
    } else if (images.length == 3) {
      grid = Row(
        children: [
          Expanded(child: _buildSingleTile(context, 0, height: 213.0)),
          const SizedBox(width: gap),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildSingleTile(context, 1, height: 105.0),
                const SizedBox(height: gap),
                _buildSingleTile(context, 2, height: 105.0),
              ],
            ),
          ),
        ],
      );
    } else {
      final extra = images.length > 4 ? images.length - 4 : 0;
      grid = Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(child: _buildSingleTile(context, 0, height: 112.0)),
              const SizedBox(width: gap),
              Expanded(child: _buildSingleTile(context, 1, height: 112.0)),
            ],
          ),
          const SizedBox(height: gap),
          Row(
            children: [
              Expanded(child: _buildSingleTile(context, 2, height: 112.0)),
              const SizedBox(width: gap),
              Expanded(
                child: _buildSingleTile(
                  context,
                  3,
                  height: 112.0,
                  extraCount: extra > 0 ? extra : null,
                ),
              ),
            ],
          ),
        ],
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(16.0),
      child: Stack(
        children: [
          grid,
          if (timestampOverlay != null)
            Positioned(
              right: 8.0,
              bottom: 8.0,
              child: timestampOverlay!,
            ),
        ],
      ),
    );
  }
}
