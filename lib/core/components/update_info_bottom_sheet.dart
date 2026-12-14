import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:ota_update/ota_update.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:snapan_market/core/models/app_version_model.dart';
import 'package:snapan_market/core/services/app_update_service.dart';
import 'package:snapan_market/core/theme/app_colors.dart';

/// Interactive In-App Update Modal Bottom Sheet
/// Shows new release notes, download progress, and triggers native Android installer
class UpdateInfoBottomSheet extends StatefulWidget {
  final AppVersionModel update;
  final String currentVersionName;

  const UpdateInfoBottomSheet({
    super.key,
    required this.update,
    required this.currentVersionName,
  });

  /// Displays the modal sheet with Full-Open expanded height
  static Future<void> show(
    BuildContext context, {
    required AppVersionModel update,
    required String currentVersionName,
  }) {
    AppUpdateService.instance.markPrompted();

    return Navigator.of(context, rootNavigator: true).push<void>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (ctx) => Scaffold(
          backgroundColor: Theme.of(ctx).brightness == Brightness.dark
              ? AppColors.darkSurface
              : Colors.white,
          body: SafeArea(
            child: PopScope(
              canPop: !update.isMandatory,
              onPopInvokedWithResult: (didPop, result) {
                if (didPop) {
                  AppUpdateService.instance.dismissUpdate(update.versionCode);
                }
              },
              child: UpdateInfoBottomSheet(
                update: update,
                currentVersionName: currentVersionName,
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  State<UpdateInfoBottomSheet> createState() => _UpdateInfoBottomSheetState();
}

class _UpdateInfoBottomSheetState extends State<UpdateInfoBottomSheet> {
  bool _isDownloading = false;
  int _downloadProgress = 0;
  String? _errorMessage;
  bool _isInstalling = false;
  bool _showBrowserFallback = false;
  int _elapsedSeconds = 0;
  int _lastProgressTick = 0;
  Timer? _progressTimer;
  StreamSubscription<OtaEvent>? _otaSubscription;

  @override
  void dispose() {
    _progressTimer?.cancel();
    _otaSubscription?.cancel();
    super.dispose();
  }

  void _startProgressTimer() {
    _progressTimer?.cancel();
    _elapsedSeconds = 0;
    _lastProgressTick = 0;
    _showBrowserFallback = false;

    _progressTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted || !_isDownloading) {
        timer.cancel();
        return;
      }
      setState(() {
        _elapsedSeconds++;
        final secondsSinceProgress = _elapsedSeconds - _lastProgressTick;
        if ((_downloadProgress == 0 && _elapsedSeconds >= 12) ||
            secondsSinceProgress >= 20) {
          _showBrowserFallback = true;
        }
      });
    });
  }

  String get _phaseLabel {
    if (_isInstalling) return 'Menyiapkan pemasang...';
    if (_downloadProgress == 0) return 'Menghubungkan ke server...';
    return 'Mengunduh pembaruan...';
  }

  String get _etaLabel {
    if (_isInstalling) return 'Hampir selesai';
    if (_downloadProgress < 3 || _elapsedSeconds < 2) return 'Menghitung waktu...';
    final remainingSeconds =
        ((_elapsedSeconds * (100 - _downloadProgress)) / _downloadProgress)
            .ceil()
            .clamp(1, 999);
    if (remainingSeconds >= 60) {
      final mins = (remainingSeconds / 60).ceil();
      return '~$mins mnt lagi';
    }
    return '~$remainingSeconds dtk lagi';
  }

  Future<void> _openInBrowser() async {
    final uri = Uri.tryParse(widget.update.downloadUrl);
    if (uri == null) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  void _failDownload(String message) {
    _progressTimer?.cancel();
    if (!mounted) return;
    setState(() {
      _isDownloading = false;
      _isInstalling = false;
      _showBrowserFallback = true;
      _errorMessage = message;
    });
  }

  void _startOtaUpdate() {
    if (_isDownloading) return;
    _otaSubscription?.cancel();

    setState(() {
      _isDownloading = true;
      _downloadProgress = 0;
      _errorMessage = null;
      _isInstalling = false;
      _showBrowserFallback = false;
    });
    _startProgressTimer();

    try {
      // Use single static filename so subsequent updates overwrite previous installer automatically (SNAPS-36)
      const filename = 'snaps_app_update.apk';

      _otaSubscription = OtaUpdate().execute(
        widget.update.downloadUrl,
        destinationFilename: filename,
        androidProviderAuthority: 'com.snapan.market.snapan_market.ota_update_provider',
        usePackageInstaller: true,
      ).listen(
        (OtaEvent event) {
          if (!mounted) return;

          switch (event.status) {
            case OtaStatus.DOWNLOADING:
              final int progress = int.tryParse(event.value ?? '') ?? _downloadProgress;
              if (progress != _downloadProgress) {
                _lastProgressTick = _elapsedSeconds;
              }
              setState(() {
                _downloadProgress = progress.clamp(0, 100);
              });
              break;

            case OtaStatus.INSTALLING:
              _progressTimer?.cancel();
              AppUpdateService.instance.clearCache();
              setState(() {
                _isDownloading = false;
                _isInstalling = true;
                _downloadProgress = 100;
              });
              // Automatically dismiss the bottom sheet after installer is handed off to Android
              Future.delayed(const Duration(milliseconds: 1000), () {
                if (mounted) {
                  Navigator.of(context, rootNavigator: true).maybePop();
                }
              });
              break;

            case OtaStatus.INSTALLATION_ERROR:
            case OtaStatus.ALREADY_RUNNING_ERROR:
              _failDownload('Proses unduhan sedang berjalan di latar belakang. Tunggu sebentar atau tekan "Coba Lagi".');
              break;

            case OtaStatus.PERMISSION_NOT_GRANTED_ERROR:
              _failDownload('Izin pemasangan aplikasi belum aktif. Buka Pengaturan HP > Aplikasi > Snaps > Aktifkan "Instal aplikasi tidak dikenal", lalu tekan "Coba Lagi".');
              break;

            case OtaStatus.DOWNLOAD_ERROR:
              _failDownload('Unduhan terputus atau gagal. Pastikan koneksi internet stabil lalu coba lagi.');
              break;

            case OtaStatus.CHECKSUM_ERROR:
              _failDownload('Berkas pembaruan rusak saat diunduh. Silakan tekan "Coba Lagi".');
              break;

            case OtaStatus.CANCELED:
              _failDownload('Unduhan dibatalkan. Tekan "Coba Lagi" untuk mengulang.');
              break;

            case OtaStatus.INTERNAL_ERROR:
              _failDownload('Gagal mengunduh berkas pembaruan. Pastikan koneksi internet stabil lalu tekan "Coba Lagi".');
              break;

            case OtaStatus.INSTALLATION_DONE:
              _progressTimer?.cancel();
              setState(() {
                _isDownloading = false;
                _isInstalling = false;
              });
              Navigator.of(context, rootNavigator: true).maybePop();
              break;
          }
        },
        onError: (e) {
          _failDownload('Terjadi kendala saat mengunduh pembaruan. Periksa jaringan lalu tekan "Coba Lagi".');
        },
      );
    } catch (e) {
      _failDownload('Gagal memulai unduhan pembaruan. Silakan tekan "Coba Lagi".');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bottomPadding = MediaQuery.paddingOf(context).bottom;
    final formattedChangelog = widget.update.changelog
        .replaceAll(r'\n', '\n')
        .trim();

    return Container(
      decoration: BoxDecoration(
        color: AppColors.adaptiveSurfaceElevated(context),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24.0)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x24000000),
            blurRadius: 24.0,
            offset: Offset(0, -6),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            20.0,
            12.0,
            20.0,
            bottomPadding > 0 ? bottomPadding + 8.0 : 20.0,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // 1. Drag Handle
              if (!widget.update.isMandatory)
                Center(
                  child: Container(
                    width: 36.0,
                    height: 4.0,
                    margin: const EdgeInsets.only(bottom: 16.0),
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.darkBorder : const Color(0xFFE2E8F0),
                      borderRadius: BorderRadius.circular(2.0),
                    ),
                  ),
                ),

              // 2. Header Icon & Version Chip Row
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 44.0,
                    height: 44.0,
                    decoration: BoxDecoration(
                      color: isDark
                          ? AppColors.primary.withValues(alpha: 0.20)
                          : AppColors.primaryPastel,
                      borderRadius: BorderRadius.circular(14.0),
                    ),
                    child: const Center(
                      child: Icon(
                        Icons.system_update_rounded,
                        size: 24.0,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12.0),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.update.title,
                          style: TextStyle(
                            fontSize: 17.0,
                            fontWeight: FontWeight.w700,
                            color: AppColors.adaptiveText(context),
                            letterSpacing: -0.3,
                          ),
                        ),
                        const SizedBox(height: 2.0),
                        Row(
                          children: [
                            Text(
                              'v${widget.currentVersionName}',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: isDark ? AppColors.darkTextSecondary : const Color(0xFF94A3B8),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 6.0),
                              child: Icon(
                                Icons.arrow_forward_rounded,
                                size: 12.0,
                                color: isDark ? AppColors.darkTextSecondary : const Color(0xFF94A3B8),
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6.0, vertical: 1.5),
                              decoration: BoxDecoration(
                                color: isDark
                                    ? const Color(0xFF14532D)
                                    : const Color(0xFFDCFCE7),
                                borderRadius: BorderRadius.circular(6.0),
                              ),
                              child: Text(
                                'v${widget.update.versionName}',
                                style: TextStyle(
                                  fontSize: 12.0,
                                  fontWeight: FontWeight.w700,
                                  color: isDark ? const Color(0xFF86EFAC) : const Color(0xFF15803D),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 16.0),

              // 3. Changelog Card (Hug / Compact to content, scrollable if exceeds maxHeight)
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.38,
                ),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16.0),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.darkSurface : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(16.0),
                    border: Border.all(
                      color: isDark ? AppColors.darkBorder : const Color(0xFFE2E8F0),
                      width: 0.8,
                    ),
                  ),
                  child: SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              Icons.article_rounded,
                              size: 16.0,
                              color: isDark ? AppColors.darkTextSecondary : const Color(0xFF64748B),
                            ),
                            const SizedBox(width: 6.0),
                            Text(
                              'Catatan Pembaruan:',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.adaptiveText(context),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10.0),
                        SelectableText(
                          formattedChangelog,
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w400,
                            color: isDark ? AppColors.darkTextSecondary : const Color(0xFF475569),
                            height: 1.55,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              if (_errorMessage != null) ...[
                const SizedBox(height: 12.0),
                Container(
                  padding: const EdgeInsets.all(12.0),
                  decoration: BoxDecoration(
                    color: isDark
                        ? const Color(0xFF450A0A).withValues(alpha: 0.6)
                        : const Color(0xFFFEE2E2),
                    borderRadius: BorderRadius.circular(10.0),
                    border: Border.all(
                      color: isDark ? const Color(0xFF991B1B) : const Color(0xFFFCA5A5),
                      width: 0.8,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _errorMessage!,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w500,
                          color: isDark ? const Color(0xFFFCA5A5) : const Color(0xFFB91C1C),
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 10.0),
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: _startOtaUpdate,
                              icon: const Icon(Icons.refresh_rounded, size: 16.0),
                              label: const Text('Coba Lagi'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.white,
                                elevation: 0,
                                visualDensity: VisualDensity.compact,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(8.0),
                                ),
                                textStyle: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8.0),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: _openInBrowser,
                              icon: const Icon(Icons.open_in_browser_rounded, size: 16.0),
                              label: const Text('Browser'),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: isDark ? Colors.white : AppColors.primary,
                                side: BorderSide(
                                  color: isDark ? AppColors.darkBorder : AppColors.primary.withValues(alpha: 0.4),
                                ),
                                visualDensity: VisualDensity.compact,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(8.0),
                                ),
                                textStyle: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8.0),
                          IconButton(
                            onPressed: () {
                              SystemNavigator.pop();
                            },
                            tooltip: 'Tutup Aplikasi',
                            icon: const Icon(Icons.power_settings_new_rounded, size: 18.0),
                            style: IconButton.styleFrom(
                              backgroundColor: isDark ? const Color(0xFF7F1D1D) : const Color(0xFFEF4444),
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8.0),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 20.0),

              // 4. Download Progress Bar (When active)
              if (_isDownloading || _isInstalling) ...[
                Container(
                  padding: const EdgeInsets.all(14.0),
                  decoration: BoxDecoration(
                    color: isDark
                        ? AppColors.darkCanvas
                        : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14.0),
                    border: Border.all(
                      color: isDark
                          ? AppColors.darkBorder
                          : const Color(0xFFE2E8F0),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _phaseLabel,
                                  style: TextStyle(
                                    fontSize: 13.0,
                                    fontWeight: FontWeight.w600,
                                    color: isDark
                                        ? Colors.white
                                        : const Color(0xFF0F172A),
                                  ),
                                ),
                                const SizedBox(height: 2.0),
                                Text(
                                  _etaLabel,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w500,
                                    fontFeatures: const [
                                      FontFeature.tabularFigures(),
                                    ],
                                    color: isDark
                                        ? AppColors.darkTextSecondary
                                        : const Color(0xFF64748B),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '$_downloadProgress%',
                            style: const TextStyle(
                              fontSize: 16.0,
                              fontWeight: FontWeight.w700,
                              fontFeatures: [FontFeature.tabularFigures()],
                              color: AppColors.primary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10.0),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(6.0),
                        child: LinearProgressIndicator(
                          value: _downloadProgress > 0
                              ? (_downloadProgress / 100.0)
                              : null,
                          backgroundColor: isDark
                              ? AppColors.darkBorder
                              : const Color(0xFFE2E8F0),
                          valueColor: const AlwaysStoppedAnimation<Color>(
                            AppColors.primary,
                          ),
                          minHeight: 8.0,
                        ),
                      ),
                      if (_showBrowserFallback && !_isInstalling) ...[
                        const SizedBox(height: 10.0),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton.icon(
                            onPressed: _openInBrowser,
                            icon: const Icon(
                              Icons.open_in_browser_rounded,
                              size: 15.0,
                            ),
                            label: const Text(
                              'Koneksi lambat? Unduh lewat Browser',
                            ),
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.primary,
                              visualDensity: VisualDensity.compact,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8.0,
                                vertical: 4.0,
                              ),
                              textStyle: const TextStyle(
                                fontSize: 12.0,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 16.0),
              ],

              // 5. Action Buttons
              SizedBox(
                height: 48.0,
                child: ElevatedButton(
                  onPressed: _isDownloading || _isInstalling ? null : _startOtaUpdate,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    disabledBackgroundColor: AppColors.primary.withValues(alpha: 0.5),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14.0),
                    ),
                    textStyle: const TextStyle(
                      fontSize: 15.0,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.2,
                    ),
                  ),
                  child: Text(
                    _isDownloading
                        ? 'Sedang Mengunduh... ($_downloadProgress%)'
                        : _isInstalling
                            ? 'Mempersiapkan Pemasangan...'
                            : 'Perbarui Sekarang',
                  ),
                ),
              ),


              if (!widget.update.isMandatory && !_isDownloading && !_isInstalling) ...[
                const SizedBox(height: 4.0),
                SizedBox(
                  height: 40.0,
                  child: TextButton(
                    onPressed: () {
                      AppUpdateService.instance.dismissUpdate(widget.update.versionCode);
                      Navigator.of(context).pop();
                    },
                    style: TextButton.styleFrom(
                      foregroundColor: const Color(0xFF64748B),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14.0),
                      ),
                      textStyle: const TextStyle(
                        fontSize: 14.0,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    child: const Text('Nanti Saja'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
