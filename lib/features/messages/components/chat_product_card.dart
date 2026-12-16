import "package:flutter/cupertino.dart";
import "package:flutter/material.dart";
import "package:flutter/services.dart";
import "package:snapan_market/core/theme/app_colors.dart";
import "package:snapan_market/features/messages/models/conversation_model.dart";

enum ChatProductCardShape { single, firstReceived, lastReceived, sent }

/// Kartu konteks produk COD 1:1 matching ChatProductCard.tsx
class ChatProductCard extends StatelessWidget {
  final ProductContext product;
  final String location;
  final ChatProductCardShape shape;
  final VoidCallback? onViewProduct;
  final VoidCallback? onCheckLocation;
  final bool isMe;

  const ChatProductCard({
    super.key,
    required this.product,
    this.location = "Lab Fisika Lt 2",
    this.shape = ChatProductCardShape.firstReceived,
    this.isMe = false,
    this.onViewProduct,
    this.onCheckLocation,
  });

  BorderRadius _getBorderRadius() {
    switch (shape) {
      case ChatProductCardShape.single:
        return BorderRadius.circular(20.0);
      case ChatProductCardShape.firstReceived:
        return const BorderRadius.only(
          topLeft: Radius.circular(20.0),
          topRight: Radius.circular(20.0),
          bottomRight: Radius.circular(20.0),
          bottomLeft: Radius.circular(6.0),
        );
      case ChatProductCardShape.lastReceived:
        return const BorderRadius.only(
          topLeft: Radius.circular(6.0),
          topRight: Radius.circular(20.0),
          bottomRight: Radius.circular(20.0),
          bottomLeft: Radius.circular(4.0),
        );
      case ChatProductCardShape.sent:
        return const BorderRadius.only(
          topLeft: Radius.circular(20.0),
          topRight: Radius.circular(20.0),
          bottomLeft: Radius.circular(20.0),
          bottomRight: Radius.circular(6.0),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final maxCardWidth = screenWidth * 0.75;

    return Container(
      constraints: BoxConstraints(maxWidth: maxCardWidth),
      margin: const EdgeInsets.only(bottom: 6.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.darkSurface : Colors.white,
        borderRadius: BorderRadius.circular(20.0),
        border: Border.all(
          color: isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4),
          width: 1.0,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (isMe || shape == ChatProductCardShape.sent) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 6.0),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      CupertinoIcons.bag_fill,
                      size: 11.0,
                      color: isDark ? const Color(0xFF93C5FD) : const Color(0xFF225BFF),
                    ),
                    const SizedBox(width: 4.0),
                    Text(
                      "Produk yang Ditanyakan",
                      style: TextStyle(
                        fontSize: 11.0,
                        fontWeight: FontWeight.w600,
                        color: isDark ? const Color(0xFF93C5FD) : const Color(0xFF225BFF),
                        letterSpacing: -0.2,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            // 1. Top Inset Summary Box
            InkWell(
              onTap: () {
                onViewProduct?.call();
              },
              borderRadius: BorderRadius.circular(12.0),
              child: Container(
                padding: const EdgeInsets.all(10.0),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.darkSurfaceElevated : const Color(0xFFF8F4ED),
                  borderRadius: BorderRadius.circular(12.0),
                  border: Border.all(
                    color: isDark ? AppColors.darkBorder : const Color(0xFFE5E3D4),
                    width: 1.0,
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Product Image
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8.0),
                      child: Image.network(
                        product.image ?? "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&q=80",
                        width: 56.0,
                        height: 56.0,
                        fit: BoxFit.cover,
                        errorBuilder: (context, error, stackTrace) => Container(
                          width: 56.0,
                          height: 56.0,
                          color: isDark ? AppColors.darkSurfaceElevated : const Color(0xFFE2E8F0),
                          child: const Icon(CupertinoIcons.bag, color: AppColors.muted, size: 24.0),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10.0),

                    // Product Text Info
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            product.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13.0,
                              fontWeight: FontWeight.w400,
                              color: AppColors.adaptiveText(context),
                              height: 1.25,
                            ),
                          ),
                          const SizedBox(height: 3.0),
                          RichText(
                            text: TextSpan(
                              style: TextStyle(
                                fontSize: 13.0,
                                color: AppColors.adaptiveMuted(context),
                              ),
                              children: [
                                const TextSpan(text: "Total: "),
                                TextSpan(
                                  text: product.price,
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.adaptiveText(context),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 3.0),
                          Text(
                            "Terverifikasi",
                            style: TextStyle(
                              fontSize: 12.0,
                              fontWeight: FontWeight.w600,
                              color: isDark ? const Color(0xFF93C5FD) : const Color(0xFF225BFF),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // 2. Thin Horizontal Divider
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8.0),
              child: Divider(
                color: AppColors.adaptiveDivider(context),
                height: 1.0,
                thickness: 0.8,
              ),
            ),

            // 3. Titik COD Row
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  "Titik COD",
                  style: TextStyle(
                    fontSize: 12.5,
                    color: AppColors.adaptiveMuted(context),
                    fontWeight: FontWeight.w400,
                  ),
                ),
                Text(
                  location,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.adaptiveText(context),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 10.0),

            // 4. Full-Width "Cek Lokasi di Peta" Secondary Action Button (1:1 Web)
            GestureDetector(
              onTap: () {
                onCheckLocation?.call();
              },
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 9.0),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: isDark ? AppColors.darkSurfaceElevated : const Color(0x12053659),
                  borderRadius: BorderRadius.circular(9999.0),
                ),
                child: Text(
                  "Saya bertanya produk ini",
                  style: TextStyle(
                    fontSize: 13.0,
                    fontWeight: FontWeight.w600,
                    color: isDark ? const Color(0xFFF8FAFC) : const Color(0xFF15110C),
                    letterSpacing: -0.1,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
