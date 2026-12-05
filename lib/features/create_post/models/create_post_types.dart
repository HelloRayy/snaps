/// Data types and presets for the Create Post & Thread feature
/// Matching Web `src/ui/components/marketplace/create-post/types.ts`
library;

import 'package:snapan_market/core/utils/mention_text_editing_controller.dart';

enum PostMode {
  thread,
  product;

  String get label {
    switch (this) {
      case PostMode.thread:
        return 'Utas';
      case PostMode.product:
        return 'Jual Barang';
    }
  }
}

class TopicOption {
  final String id;
  final String name;
  final bool isOfficial;
  final String? subtitle;
  final String? iconType;

  const TopicOption({
    required this.id,
    required this.name,
    this.isOfficial = false,
    this.subtitle,
    this.iconType,
  });
}

const List<TopicOption> kPresetTopics = [
  TopicOption(
    id: 't-1',
    name: 'Frontend',
    isOfficial: true,
    iconType: 'threads',
    subtitle: 'Diskusi web & mobile dev SMKN 8',
  ),
  TopicOption(
    id: 't-2',
    name: 'PJBL',
    isOfficial: true,
    iconType: 'party-popper',
    subtitle: 'Project Based Learning & pameran',
  ),
  TopicOption(
    id: 't-3',
    name: 'Kantin Sekolah',
    isOfficial: true,
    iconType: 'threads',
    subtitle: 'Jajanan & pre-order makanan',
  ),
  TopicOption(
    id: 't-4',
    name: 'GitHub',
    isOfficial: false,
    subtitle: 'Showcase repositori & coding',
  ),
  TopicOption(
    id: 't-5',
    name: 'Preloved',
    isOfficial: false,
    subtitle: 'Jual beli seragam & perlengkapan',
  ),
];

class SchoolPlace {
  final String id;
  final String name;
  final String subtitle;
  final String distance;

  const SchoolPlace({
    required this.id,
    required this.name,
    required this.subtitle,
    required this.distance,
  });
}

const List<SchoolPlace> kRichSchoolPlaces = [
  SchoolPlace(
    id: 'p1',
    name: 'Lab PPLG 1 & 2',
    subtitle: 'Gedung Kejuruan Lantai 2 · SMKN 8 Semarang',
    distance: 'Sekitar sini',
  ),
  SchoolPlace(
    id: 'p2',
    name: 'Kantin Belakang SMKN 8 Semarang',
    subtitle: 'Area Pujasera & Kuliner Siswa',
    distance: '50 m',
  ),
  SchoolPlace(
    id: 'p3',
    name: 'Lapangan Utama SMKN 8 Semarang',
    subtitle: 'Area Olahraga & Lapangan Upacara',
    distance: '30 m',
  ),
  SchoolPlace(
    id: 'p4',
    name: 'Perpustakaan Sekolah',
    subtitle: 'Gedung Utama Lantai 1',
    distance: '40 m',
  ),
  SchoolPlace(
    id: 'p5',
    name: 'Lobi Depan & Ruang OSIS',
    subtitle: 'Gerbang Utama & Pos Keamanan',
    distance: '80 m',
  ),
  SchoolPlace(
    id: 'p6',
    name: 'Studio DKV',
    subtitle: 'Gedung Kreatif Lantai 2',
    distance: '60 m',
  ),
  SchoolPlace(
    id: 'p7',
    name: 'Bengkel TJKT / Jaringan',
    subtitle: 'Gedung Teknologi Barat',
    distance: '70 m',
  ),
  SchoolPlace(
    id: 'p8',
    name: 'Musholla As-Salam SMKN 8 Semarang',
    subtitle: 'Tempat Ibadah Sekolah',
    distance: '90 m',
  ),
];

const List<String> kPresetEmojis = [
  '🔥',
  '😍',
  '🙌',
  '✨',
  '⚡',
  '💯',
  '❤️',
  '👏',
  '🚀',
  '💡',
  '🍱',
  '💻'
];

class SnapsSticker {
  final String id;
  final String label;
  final String category;
  final String assetPath;

  const SnapsSticker({
    required this.id,
    required this.label,
    required this.category,
    required this.assetPath,
  });
}

const List<SnapsSticker> kSnapsStickers = [
  SnapsSticker(id: 'cat_delighted', label: 'Senang', category: 'Kucing', assetPath: 'assets/mascots/cat/delighted.webp'),
  SnapsSticker(id: 'cat_heart', label: 'Suka', category: 'Kucing', assetPath: 'assets/mascots/cat/heart.webp'),
  SnapsSticker(id: 'cat_wink', label: 'Kedip', category: 'Kucing', assetPath: 'assets/mascots/cat/wink.webp'),
  SnapsSticker(id: 'cat_sparkle', label: 'Keren', category: 'Kucing', assetPath: 'assets/mascots/cat/sparkle.webp'),
  SnapsSticker(id: 'cat_surprised', label: 'Kaget', category: 'Kucing', assetPath: 'assets/mascots/cat/surprised.webp'),
  SnapsSticker(id: 'cat_sleepy', label: 'Ngantuk', category: 'Kucing', assetPath: 'assets/mascots/cat/sleepy.webp'),
  SnapsSticker(id: 'bear_delighted', label: 'Mantap', category: 'Beruang', assetPath: 'assets/mascots/bear/delighted.webp'),
  SnapsSticker(id: 'bear_heart', label: 'Cinta', category: 'Beruang', assetPath: 'assets/mascots/bear/heart.webp'),
  SnapsSticker(id: 'bunny_sparkle', label: 'Semangat', category: 'Kelinci', assetPath: 'assets/mascots/bunny/sparkle.webp'),
  SnapsSticker(id: 'bunny_bashful', label: 'Malu', category: 'Kelinci', assetPath: 'assets/mascots/bunny/bashful.webp'),
  SnapsSticker(id: 'dino_delighted', label: 'Gas', category: 'Dino', assetPath: 'assets/mascots/dino/delighted.webp'),
  SnapsSticker(id: 'dino_reactions', label: 'Seru', category: 'Dino', assetPath: 'assets/mascots/dino/reactions.webp'),
];

class SubThreadItem {
  final String id;
  late final MentionTextEditingController controller;
  List<String> images;

  String get caption => controller.text;
  set caption(String val) => controller.text = val;

  SubThreadItem({
    required this.id,
    String caption = '',
    List<String>? images,
  }) : images = images ?? [] {
    controller = MentionTextEditingController(text: caption);
  }

  void dispose() {
    controller.dispose();
  }
}
