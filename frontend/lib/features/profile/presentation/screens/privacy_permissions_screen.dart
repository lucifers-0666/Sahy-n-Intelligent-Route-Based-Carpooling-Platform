import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../../core/services/biometric_service.dart';
import '../../../auth/presentation/auth_provider.dart';

final permissionSummaryProvider =
    FutureProvider.autoDispose<Map<String, String>>((ref) async {
      var location = 'Unavailable';
      var biometrics = 'Unavailable';
      try {
        final permission = await Geolocator.checkPermission();
        final enabled = await Geolocator.isLocationServiceEnabled();
        location = !enabled
            ? 'Location service is off'
            : switch (permission) {
                LocationPermission.always => 'Allowed in device settings',
                LocationPermission.whileInUse => 'Allowed while using the app',
                LocationPermission.deniedForever => 'Denied in device settings',
                _ => 'Not granted',
              };
      } catch (_) {
        /* Unsupported platforms show unavailable, never granted. */
      }
      try {
        final biometric = ref.read(biometricServiceProvider);
        biometrics = await biometric.canAuthenticate()
            ? (await biometric.hasBiometricOptIn()
                  ? 'Available and enabled for this app'
                  : 'Available; app lock is off')
            : 'Not available on this device';
      } catch (_) {
        /* Keep unavailable until the device confirms availability. */
      }
      return {'location': location, 'biometrics': biometrics};
    });

class PrivacyPermissionsScreen extends ConsumerStatefulWidget {
  const PrivacyPermissionsScreen({super.key});
  @override
  ConsumerState<PrivacyPermissionsScreen> createState() =>
      _PrivacyPermissionsScreenState();
}

class _PrivacyPermissionsScreenState
    extends ConsumerState<PrivacyPermissionsScreen>
    with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      ref.invalidate(permissionSummaryProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final summary = ref.watch(permissionSummaryProvider);
    final preferences = ref.watch(authProvider).user?.preferences;
    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: const SahyanAppBar(
        title: 'Privacy & Permissions',
        showBackButton: true,
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const SahyanCard(
              padding: EdgeInsets.all(16),
              backgroundColor: AppColors.softForest,
              child: Text(
                'Device permissions are reported by your phone. Changing an app preference does not grant a system permission.',
              ),
            ),
            const SizedBox(height: 16),
            summary.when(
              loading: () => const LinearProgressIndicator(),
              error: (_, _) => TextButton(
                onPressed: () => ref.invalidate(permissionSummaryProvider),
                child: const Text('Retry permission check'),
              ),
              data: (data) => Column(
                children: [
                  _card(
                    Icons.my_location,
                    'Location access',
                    data['location']!,
                    'Location sharing preference: ${preferences?.locationSharing == false ? 'off' : 'on'}. Driver location is shared only while a journey stream is active.',
                    () async {
                      final opened = await Geolocator.openAppSettings();
                      if (!opened && context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text(
                              'Device settings could not be opened.',
                            ),
                          ),
                        );
                      }
                    },
                  ),
                  _card(
                    Icons.fingerprint,
                    'Biometric app lock',
                    data['biometrics']!,
                    'Manage the app lock preference in Settings.',
                    () => context.push('/settings'),
                  ),
                ],
              ),
            ),
            _card(
              Icons.people_outline,
              'Emergency contacts',
              'Saved account contacts',
              'Sahyan uses the contacts you enter. It does not read your phone address book.',
              () => context.push('/emergency-contacts'),
            ),
            _card(
              Icons.tune,
              'Sharing and notifications',
              'Account preferences',
              'Review saved sharing and notification choices.',
              () => context.push('/settings'),
            ),
            const SizedBox(height: 10),
            TextButton.icon(
              onPressed: () => ref.invalidate(permissionSummaryProvider),
              icon: const Icon(Icons.refresh),
              label: const Text('Refresh device status'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _card(
    IconData icon,
    String title,
    String status,
    String detail,
    VoidCallback action,
  ) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: SahyanCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: AppColors.primaryForest),
              const SizedBox(width: 10),
              Expanded(child: Text(title, style: AppTypography.cardTitle)),
            ],
          ),
          const SizedBox(height: 8),
          Text(status, style: const TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text(detail),
          TextButton(onPressed: action, child: const Text('Manage')),
        ],
      ),
    ),
  );
}
