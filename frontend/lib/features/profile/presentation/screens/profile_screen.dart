import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
export 'profile_safety_screen.dart';
import 'package:sahyan/app/providers/user_mode_provider.dart';
import 'package:sahyan/core/localization/l10n_extension.dart';
import 'package:sahyan/core/localization/sahyan_language_selector.dart';
import 'package:sahyan/core/theme/app_theme_mode_provider.dart';
import 'package:sahyan/core/utils/formatters.dart';
import 'package:sahyan/core/widgets/design_system.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import 'package:sahyan/features/profile/presentation/profile_provider.dart';
import 'package:sahyan/shared/models/user_model.dart';
import 'package:sahyan/shared/widgets/feedback/sahyan_logout_bottom_sheet.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  String _maskLicence(String licence) =>
      SahyanFormatters.formatLicenceMasked(licence);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    final user = authState.user;
    final userModeState = ref.watch(userModeProvider);
    final themeMode = ref.watch(appThemeModeProvider);
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final accent = isDark ? tokens.mint : tokens.brand;

    final themeModeLabel = switch (themeMode) {
      ThemeMode.light => 'Light',
      ThemeMode.dark => 'Dark',
      ThemeMode.system => 'System default',
    };

    return Scaffold(
      backgroundColor: tokens.canvas,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        backgroundColor: tokens.canvas,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(
          'Profile',
          style: AppTypography.screenTitle.copyWith(color: tokens.ink),
        ),
        actions: [
          IconButton(
            tooltip: 'Settings',
            onPressed: () => context.push('/settings'),
            icon: Icon(Icons.settings_outlined, color: tokens.ink),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: authState.isLoading
            ? Center(child: CircularProgressIndicator(color: accent))
            : user == null
            ? _SignedOutProfileState(
                onSignIn: () => context.push('/auth-entry'),
                onRetry: () =>
                    ref.read(authProvider.notifier).checkAuthStatus(),
              )
            : SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // 1. Emerald Identity Header
                    _IdentityHeaderCard(
                      user: user,
                      onEditProfile: () => context.push('/edit-profile'),
                    ),
                    const SizedBox(height: 12),

                    // 2. Conditional Role / Driver Status Banner (animated for change awareness)
                    AnimatedSwitcher(
                      duration: MediaQuery.disableAnimationsOf(context)
                          ? Duration.zero
                          : const Duration(milliseconds: 220),
                      switchInCurve: Curves.easeOutCubic,
                      switchOutCurve: Curves.easeInCubic,
                      child: KeyedSubtree(
                        key: ValueKey(
                          'banner-${userModeState.isDriverMode}-${user.driverOnboardingStatus}',
                        ),
                        child: _DriverStatusBanner(
                          user: user,
                          isDriverMode: userModeState.isDriverMode,
                          onToggleMode: () => ref
                              .read(userModeProvider.notifier)
                              .setOperationalMode(
                                userModeState.isDriverMode
                                    ? OperationalMode.rider
                                    : OperationalMode.driver,
                              ),
                          onOpenOnboarding: () =>
                              context.push('/driver-onboarding'),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // 3. YOUR ACCOUNT
                    _SectionLabel(label: 'YOUR ACCOUNT'),
                    SahyanCard(
                      padding: EdgeInsets.zero,
                      hasShadow: false,
                      child: Column(
                        children: [
                          _ProfileRow(
                            icon: Icons.person_outline_rounded,
                            title: 'Personal information',
                            subtitle: user.email.isNotEmpty
                                ? user.email
                                : SahyanFormatters.formatPhone(user.phone),
                            onTap: () => context.push('/personal-details'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.verified_user_outlined,
                            title: 'Verification & trust',
                            subtitle: user.isDriverEligible
                                ? 'Licence: ${_maskLicence(user.licenseNumber)}'
                                : (user.isVerified
                                      ? 'Phone verified'
                                      : 'Verify your identity'),
                            onTap: () => context.push('/driver-onboarding'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.confirmation_number_outlined,
                            title: 'My journeys',
                            subtitle: 'Active bookings and ride history',
                            onTap: () => context.push('/passenger/bookings'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.history_rounded,
                            title: 'Ride history & reviews',
                            onTap: () => context.push('/ride-history'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.bookmark_border_rounded,
                            title: 'Saved places & payments',
                            onTap: () => context.push('/saved-places'),
                          ),
                        ],
                      ),
                    ),

                    // 4. DRIVING (Conditional for approved or in-progress drivers)
                    if (user.isDriverEligible ||
                        user.isDriverSubmitted ||
                        user.isDriverRejected) ...[
                      const SizedBox(height: 20),
                      _SectionLabel(label: 'DRIVING'),
                      SahyanCard(
                        padding: EdgeInsets.zero,
                        hasShadow: false,
                        child: Column(
                          children: [
                            _ProfileRow(
                              icon: Icons.directions_car_outlined,
                              title: 'My vehicles',
                              onTap: () => context.push('/vehicles'),
                            ),
                            Divider(height: 1, color: tokens.border),
                            _ProfileRow(
                              icon: Icons.route_outlined,
                              title: 'Published rides',
                              onTap: () => context.push('/driver/rides'),
                            ),
                            Divider(height: 1, color: tokens.border),
                            _ProfileRow(
                              icon: Icons.account_balance_wallet_outlined,
                              title: 'Contribution payouts',
                              onTap: () => context.push('/driver/payout'),
                            ),
                            Divider(height: 1, color: tokens.border),
                            _ProfileRow(
                              icon: Icons.badge_outlined,
                              title: 'Driver eligibility details',
                              subtitle:
                                  'Licence: ${_maskLicence(user.licenseNumber)}',
                              onTap: () => context.push('/driver-onboarding'),
                            ),
                          ],
                        ),
                      ),
                    ],

                    // 5. PREFERENCES
                    const SizedBox(height: 20),
                    _SectionLabel(label: 'PREFERENCES'),
                    SahyanCard(
                      padding: EdgeInsets.zero,
                      hasShadow: false,
                      child: Column(
                        children: [
                          _ProfileRow(
                            icon: Icons.palette_outlined,
                            title: 'Appearance',
                            subtitle: themeModeLabel,
                            onTap: () => context.push('/settings/appearance'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 8,
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  Icons.translate_rounded,
                                  size: 20,
                                  color: accent,
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Text(
                                    context.l10n.preferredLanguage,
                                    style: AppTypography.bodyMedium.copyWith(
                                      color: tokens.ink,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                const SahyanLanguageSelector(),
                              ],
                            ),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.notifications_none_rounded,
                            title: 'Notifications',
                            onTap: () => context.push('/settings'),
                          ),
                        ],
                      ),
                    ),

                    // 6. SUPPORT & SAFETY
                    const SizedBox(height: 20),
                    _SectionLabel(label: 'SUPPORT & SAFETY'),
                    SahyanCard(
                      padding: EdgeInsets.zero,
                      hasShadow: false,
                      child: Column(
                        children: [
                          _ProfileRow(
                            icon: Icons.shield_outlined,
                            title: 'Safety center',
                            onTap: () => context.push('/safety-center'),
                          ),
                          _ProfileRow(
                            icon: Icons.support_agent_outlined,
                            title: 'Help & support',
                            onTap: () => context.push('/help-support'),
                          ),
                          Divider(height: 1, color: tokens.border),
                          Theme(
                            data: Theme.of(context).copyWith(
                              dividerColor: Colors.transparent,
                            ),
                            child: ExpansionTile(
                              tilePadding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 2,
                              ),
                              childrenPadding: EdgeInsets.zero,
                              leading: Icon(
                                Icons.tune_rounded,
                                size: 20,
                                color: accent,
                              ),
                              title: Text(
                                'More safety & privacy',
                                style: AppTypography.bodyMedium.copyWith(
                                  color: tokens.ink,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              subtitle: Text(
                                'Emergency contacts, privacy, reviews',
                                style: AppTypography.caption.copyWith(
                                  color: tokens.muted,
                                ),
                              ),
                              children: [
                                Divider(height: 1, color: tokens.border),
                                _ProfileRow(
                                  icon: Icons.contact_phone_outlined,
                                  title: 'Emergency contacts',
                                  onTap: () =>
                                      context.push('/emergency-contacts'),
                                ),
                                Divider(height: 1, color: tokens.border),
                                _ProfileRow(
                                  icon: Icons.lock_outline_rounded,
                                  title: 'Privacy & security',
                                  onTap: () =>
                                      context.push('/privacy-permissions'),
                                ),
                                Divider(height: 1, color: tokens.border),
                                _ProfileRow(
                                  icon: Icons.star_outline_rounded,
                                  title: 'Reviews & ratings',
                                  onTap: () => context.push('/reviews'),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                    // 7. ACCOUNT ACTIONS
                    const SizedBox(height: 20),
                    SahyanCard(
                      padding: EdgeInsets.zero,
                      hasShadow: false,
                      child: Column(
                        children: [
                          _ProfileRow(
                            icon: Icons.logout_rounded,
                            title: 'Sign out',
                            iconColor: tokens.errorText,
                            titleColor: tokens.errorText,
                            showChevron: false,
                            onTap: () => SahyanLogoutBottomSheet.show(context),
                          ),
                          Divider(height: 1, color: tokens.border),
                          _ProfileRow(
                            icon: Icons.delete_outline_rounded,
                            title: 'Delete account',
                            iconColor: tokens.muted,
                            titleColor: tokens.muted,
                            showChevron: false,
                            onTap: () => _showDeleteAccountDialog(context, ref),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
      ),
    );
  }

  void _showDeleteAccountDialog(BuildContext context, WidgetRef ref) {
    final tokens = context.sahyanTokens;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(
          'Delete Account & Erase Data',
          style: AppTypography.cardTitle.copyWith(color: tokens.ink),
        ),
        content: Text(
          'In compliance with the Digital Personal Data Protection (DPDP) Act, this action permanently anonymizes your personal information, contact records, vehicle registrations, and account credentials. This action cannot be reversed.',
          style: AppTypography.bodyMedium.copyWith(color: tokens.muted),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.error,
              foregroundColor: Colors.white,
            ),
            onPressed: () async {
              Navigator.of(ctx).pop();
              final success = await ref
                  .read(profileProvider.notifier)
                  .anonymizeAccount();
              if (context.mounted) {
                if (success) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Account personal data successfully erased and anonymized.',
                      ),
                    ),
                  );
                  context.go('/auth-entry');
                } else {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Failed to delete account. Try again later.',
                      ),
                    ),
                  );
                }
              }
            },
            child: const Text('Erase & Delete'),
          ),
        ],
      ),
    );
  }
}

class _IdentityHeaderCard extends StatelessWidget {
  final UserModel user;
  final VoidCallback onEditProfile;

  const _IdentityHeaderCard({required this.user, required this.onEditProfile});

  @override
  Widget build(BuildContext context) {
    final verificationText = user.isDriverEligible
        ? 'Approved driver'
        : user.isDriverSubmitted
        ? 'Driver application pending'
        : user.isVerified
        ? 'Phone verified'
        : 'Account active';

    final ratingText = user.rating > 0
        ? user.rating.toStringAsFixed(1)
        : 'Not rated';
    final tripsText = user.totalRides > 0 ? '${user.totalRides}' : '—';
    final roleText = user.isDriverEligible ? 'Driver' : 'Passenger';

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.brand,
        borderRadius: BorderRadius.circular(AppRadii.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              SahyanAvatar(
                name: user.name,
                imageUrl: user.profilePhoto,
                radius: 26,
                backgroundColor: AppColors.softMint,
                foregroundColor: AppColors.ink,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user.name,
                      style: AppTypography.cardTitle.copyWith(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: AppColors.white,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      user.city.isNotEmpty ? user.city : 'Gujarat, India',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.softMint,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Edit Profile',
                onPressed: onEditProfile,
                icon: const Icon(
                  Icons.edit_outlined,
                  color: AppColors.white,
                  size: 20,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(
                Icons.verified_outlined,
                size: 16,
                color: AppColors.softMint,
              ),
              const SizedBox(width: 6),
              Text(
                verificationText,
                style: AppTypography.caption.copyWith(
                  color: AppColors.white,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Divider(height: 1, color: AppColors.white.withValues(alpha: 0.18)),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _HeaderMetric(value: tripsText, label: 'Trips'),
              ),
              Expanded(
                child: _HeaderMetric(value: ratingText, label: 'Rating'),
              ),
              Expanded(
                child: _HeaderMetric(value: roleText, label: 'Role'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _HeaderMetric extends StatelessWidget {
  final String value;
  final String label;

  const _HeaderMetric({required this.value, required this.label});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: AppTypography.cardTitle.copyWith(
            color: AppColors.white,
            fontWeight: FontWeight.w700,
            fontSize: 15,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: AppTypography.caption.copyWith(
            color: AppColors.softMint,
            fontSize: 11,
          ),
        ),
      ],
    );
  }
}

class _DriverStatusBanner extends StatelessWidget {
  final UserModel user;
  final bool isDriverMode;
  final VoidCallback onToggleMode;
  final VoidCallback onOpenOnboarding;

  const _DriverStatusBanner({
    required this.user,
    required this.isDriverMode,
    required this.onToggleMode,
    required this.onOpenOnboarding,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final accent = isDark ? tokens.mint : tokens.brand;
    final bg = isDark ? tokens.surfaceHigh : AppColors.lightElevated;

    if (user.isDriverEligible) {
      return SahyanCard(
        backgroundColor: bg,
        hasShadow: false,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        onTap: onToggleMode,
        child: Row(
          children: [
            Icon(Icons.directions_car_rounded, color: accent, size: 22),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Journey mode',
                    style: AppTypography.cardTitle.copyWith(
                      fontSize: 14,
                      color: tokens.ink,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    isDriverMode
                        ? 'Driver mode active · Switch to Passenger'
                        : 'Passenger mode active · Switch to Driver',
                    style: AppTypography.caption.copyWith(color: tokens.muted),
                  ),
                ],
              ),
            ),
            Icon(Icons.swap_horiz_rounded, color: accent, size: 22),
          ],
        ),
      );
    }

    final title = user.isDriverSubmitted
        ? 'Driver verification pending'
        : user.isDriverRejected
        ? 'Driver application needs review'
        : 'Become a driver';
    final subtitle = user.isDriverSubmitted
        ? 'Your licence and vehicle documents are under review'
        : user.isDriverRejected
        ? (user.rejectionReason.isNotEmpty
              ? user.rejectionReason
              : 'Tap to update and resubmit documents')
        : 'Share seats, split travel costs';

    return SahyanCard(
      backgroundColor: bg,
      hasShadow: false,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      onTap: onOpenOnboarding,
      child: Row(
        children: [
          Icon(Icons.directions_car_outlined, color: accent, size: 22),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.cardTitle.copyWith(
                    fontSize: 14,
                    color: tokens.ink,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  subtitle,
                  style: AppTypography.caption.copyWith(color: tokens.muted),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          Icon(Icons.chevron_right_rounded, color: tokens.muted),
        ],
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  final String label;

  const _SectionLabel({required this.label});

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        label,
        style: AppTypography.caption.copyWith(
          color: tokens.muted,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.7,
          fontSize: 11,
        ),
      ),
    );
  }
}

class _ProfileRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;
  final Color? iconColor;
  final Color? titleColor;
  final bool showChevron;

  const _ProfileRow({
    required this.icon,
    required this.title,
    this.subtitle,
    required this.onTap,
    this.iconColor,
    this.titleColor,
    this.showChevron = true,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final accent = isDark ? tokens.mint : tokens.brand;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Icon(icon, size: 20, color: iconColor ?? accent),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: AppTypography.bodyMedium.copyWith(
                      color: titleColor ?? tokens.ink,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (subtitle != null && subtitle!.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitle!,
                      style: AppTypography.caption.copyWith(
                        color: tokens.muted,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ],
              ),
            ),
            if (showChevron)
              Icon(Icons.chevron_right_rounded, color: tokens.muted, size: 20),
          ],
        ),
      ),
    );
  }
}

class _SignedOutProfileState extends StatelessWidget {
  final VoidCallback onSignIn;
  final VoidCallback onRetry;

  const _SignedOutProfileState({required this.onSignIn, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final accent = isDark ? tokens.mint : tokens.brand;

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: isDark ? tokens.surfaceHigh : AppColors.lightElevated,
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.account_circle_outlined,
                size: 40,
                color: accent,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Sign in to view your profile',
              style: AppTypography.screenTitle.copyWith(
                fontSize: 20,
                color: tokens.ink,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              'Access your bookings, vehicles, safety contacts, and appearance settings.',
              style: AppTypography.secondary.copyWith(color: tokens.muted),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            SahyanButton(text: 'Sign In / Register', onPressed: onSignIn),
            const SizedBox(height: AppSpacing.sm),
            TextButton(
              onPressed: onRetry,
              child: Text(
                'Retry Loading',
                style: AppTypography.caption.copyWith(
                  color: tokens.muted,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
