import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../../core/services/device_actions.dart';
import '../../../auth/presentation/auth_provider.dart';

class ProfileSafetyScreen extends ConsumerStatefulWidget {
  const ProfileSafetyScreen({super.key});
  @override
  ConsumerState<ProfileSafetyScreen> createState() =>
      _ProfileSafetyScreenState();
}

class _ProfileSafetyScreenState extends ConsumerState<ProfileSafetyScreen> {
  bool _exporting = false;
  Future<void> _export() async {
    if (_exporting) return;
    setState(() => _exporting = true);
    try {
      final response = await ref
          .read(apiClientProvider)
          .get('/users/export-data');
      if (response['success'] != true || response['data'] == null) {
        throw StateError('Export unavailable');
      }
      final content = const JsonEncoder.withIndent(
        '  ',
      ).convert(response['data']);
      final opened = await ref.read(deviceActionsProvider).share(content);
      if (!opened) {
        await Clipboard.setData(ClipboardData(text: content));
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Your account export was copied as JSON. No PDF was generated.',
              ),
            ),
          );
        }
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Your account export could not be prepared. Retry when connected.',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: const SahyanAppBar(
        title: 'Safety & travel profile',
        showBackButton: true,
      ),
      body: SafeArea(
        child: user == null
            ? Center(
                child: TextButton(
                  onPressed: () => context.push('/login'),
                  child: const Text('Sign in to view your safety profile'),
                ),
              )
            : ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  SahyanCard(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        SahyanAvatar(name: user.name, radius: 26),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user.name,
                                style: AppTypography.sectionHeader,
                              ),
                              Text(
                                user.isVerified
                                    ? 'Verified account'
                                    : 'Verification pending',
                              ),
                              RatingDisplay(rating: user.rating),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Edit Profile',
                          icon: const Icon(Icons.edit_outlined),
                          onPressed: () => context.push('/edit-profile'),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  _tile(
                    Icons.badge_outlined,
                    'Driver verification',
                    user.driverOnboardingStatus.replaceAll('_', ' '),
                    () => context.push('/driver-onboarding'),
                  ),
                  _tile(
                    Icons.directions_car_outlined,
                    'Your vehicles',
                    'View actual vehicle and approval details',
                    () => context.push('/vehicles'),
                  ),
                  _tile(
                    Icons.people_outline,
                    'Emergency contacts',
                    '${user.emergencyContacts.length} saved contacts',
                    () => context.push('/emergency-contacts'),
                  ),
                  _tile(
                    Icons.lock_outline,
                    'Privacy & permissions',
                    'Review device access and account sharing choices',
                    () => context.push('/privacy-permissions'),
                  ),
                  _tile(
                    Icons.tune,
                    'Travel and notification preferences',
                    'Amenities can be selected when you offer a ride',
                    () => context.push('/settings'),
                  ),
                  _tile(
                    Icons.history,
                    'Travel activity',
                    'Open your recorded journeys',
                    () => context.push('/my-bookings'),
                  ),
                  _tile(
                    Icons.receipt_long,
                    'Contributions and settlements',
                    'View recorded transactions and sandbox status',
                    () => context.push('/transaction-history'),
                  ),
                  _tile(
                    Icons.support_agent,
                    'Help and support',
                    'Tickets, replies and help topics',
                    () => context.push('/help-support'),
                  ),
                  const SizedBox(height: 12),
                  SahyanButton(
                    text: 'Export account data (JSON)',
                    isLoading: _exporting,
                    onPressed: _exporting ? null : _export,
                    icon: Icons.ios_share_outlined,
                    variant: SahyanButtonVariant.outline,
                  ),
                  TextButton(
                    onPressed: () => context.push('/settings'),
                    child: const Text('Account controls and anonymization'),
                  ),
                ],
              ),
      ),
    );
  }

  Widget _tile(
    IconData icon,
    String title,
    String subtitle,
    VoidCallback onTap,
  ) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: SahyanCard(
      padding: EdgeInsets.zero,
      child: ListTile(
        leading: Icon(icon, color: AppColors.primaryForest),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right),
        onTap: onTap,
      ),
    ),
  );
}
