import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_theme_mode_provider.dart';
import '../../../../core/widgets/design_system.dart';

class AppearanceSettingsScreen extends ConsumerWidget {
  const AppearanceSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mode = ref.watch(appThemeModeProvider);
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final lang = Localizations.localeOf(context).languageCode;
    final copy = _AppearanceCopy.forLang(lang);
    final accent = isDark ? tokens.mint : tokens.brand;

    return Scaffold(
      backgroundColor: tokens.canvas,
      appBar: SahyanAppBar(title: copy.title, showBackButton: true),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                copy.subtitle,
                style: AppTypography.secondary.copyWith(color: tokens.muted),
              ),
              const SizedBox(height: AppSpacing.md),

              // Lightweight live preview
              SahyanCard(
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color: isDark
                                ? tokens.surfaceHigh
                                : AppColors.lightElevated,
                            borderRadius: BorderRadius.circular(AppRadii.sm),
                          ),
                          child: Icon(
                            isDark
                                ? Icons.dark_mode_rounded
                                : Icons.light_mode_rounded,
                            color: accent,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                copy.previewTitle,
                                style: AppTypography.cardTitle.copyWith(
                                  color: tokens.ink,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                _modeLabel(mode, copy),
                                style: AppTypography.caption.copyWith(
                                  color: tokens.muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: accent,
                            borderRadius: AppRadii.radiusPill,
                          ),
                          child: Text(
                            'Sahyān',
                            style: AppTypography.caption.copyWith(
                              color: isDark ? AppColors.ink : AppColors.white,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(AppSpacing.sm),
                      decoration: BoxDecoration(
                        color: tokens.canvas,
                        borderRadius: BorderRadius.circular(AppRadii.sm),
                        border: Border.all(color: tokens.border),
                      ),
                      child: Text(
                        copy.previewSample,
                        style: AppTypography.bodyMedium.copyWith(
                          color: tokens.ink,
                          fontSize: 13,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: AppSpacing.lg),

              SahyanCard(
                padding: EdgeInsets.zero,
                child: Column(
                  children: [
                    _AppearanceOptionTile(
                      icon: Icons.light_mode_rounded,
                      title: copy.lightTitle,
                      subtitle: copy.lightDesc,
                      selected: mode == ThemeMode.light,
                      onTap: () => ref
                          .read(appThemeModeProvider.notifier)
                          .setThemeMode(ThemeMode.light),
                    ),
                    Divider(height: 1, color: tokens.border),
                    _AppearanceOptionTile(
                      icon: Icons.dark_mode_rounded,
                      title: copy.darkTitle,
                      subtitle: copy.darkDesc,
                      selected: mode == ThemeMode.dark,
                      onTap: () => ref
                          .read(appThemeModeProvider.notifier)
                          .setThemeMode(ThemeMode.dark),
                    ),
                    Divider(height: 1, color: tokens.border),
                    _AppearanceOptionTile(
                      icon: Icons.brightness_auto_rounded,
                      title: copy.systemTitle,
                      subtitle: copy.systemDesc,
                      selected: mode == ThemeMode.system,
                      onTap: () => ref
                          .read(appThemeModeProvider.notifier)
                          .setThemeMode(ThemeMode.system),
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

  String _modeLabel(ThemeMode mode, _AppearanceCopy copy) {
    return switch (mode) {
      ThemeMode.light => copy.lightTitle,
      ThemeMode.dark => copy.darkTitle,
      ThemeMode.system => copy.systemTitle,
    };
  }
}

class _AppearanceOptionTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const _AppearanceOptionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final accent = isDark ? tokens.mint : tokens.brand;

    return Semantics(
      selected: selected,
      button: true,
      label: title,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.md,
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: selected
                      ? (isDark ? tokens.surfaceHigh : AppColors.lightElevated)
                      : tokens.canvas,
                  borderRadius: BorderRadius.circular(AppRadii.md),
                  border: Border.all(color: selected ? accent : tokens.border),
                ),
                child: Icon(
                  icon,
                  color: selected ? accent : tokens.muted,
                  size: 20,
                ),
              ),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: AppTypography.cardTitle.copyWith(
                        fontSize: 15,
                        color: tokens.ink,
                        fontWeight: selected
                            ? FontWeight.w700
                            : FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTypography.caption.copyWith(
                        color: tokens.muted,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                selected
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_off_rounded,
                color: selected ? accent : tokens.muted,
                size: 22,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AppearanceCopy {
  final String title;
  final String subtitle;
  final String previewTitle;
  final String previewSample;
  final String lightTitle;
  final String lightDesc;
  final String darkTitle;
  final String darkDesc;
  final String systemTitle;
  final String systemDesc;

  const _AppearanceCopy({
    required this.title,
    required this.subtitle,
    required this.previewTitle,
    required this.previewSample,
    required this.lightTitle,
    required this.lightDesc,
    required this.darkTitle,
    required this.darkDesc,
    required this.systemTitle,
    required this.systemDesc,
  });

  static _AppearanceCopy forLang(String code) {
    return switch (code) {
      'gu' => const _AppearanceCopy(
        title: 'દેખાવ',
        subtitle: 'તમારી પસંદગીની થીમ પસંદ કરો. ફેરફારો તરત લાગુ થશે.',
        previewTitle: 'સક્રિય થીમ પૂર્વાવલોકન',
        previewSample: 'અમદાવાદ → વડોદરા • સવારની સહિયારી મુસાફરી',
        lightTitle: 'લાઇટ',
        lightDesc: 'હંમેશા ઉજળો લાઇટ દેખાવ વાપરો',
        darkTitle: 'ડાર્ક',
        darkDesc: 'હંમેશા આરામદાયક ડાર્ક દેખાવ વાપરો',
        systemTitle: 'સિસ્ટમ ડિફોલ્ટ',
        systemDesc: 'તમારા ઉપકરણની થીમને અનુસરો',
      ),
      'hi' => const _AppearanceCopy(
        title: 'दिखावट',
        subtitle: 'अपनी पसंदीदा थीम चुनें। बदलाव तुरंत लागू होते हैं।',
        previewTitle: 'सक्रिय थीम पूर्वावलोकन',
        previewSample: 'अहमदाबाद → वडोदरा • सुबह की साझा यात्रा',
        lightTitle: 'लाइट',
        lightDesc: 'हमेशा लाइट थीम का उपयोग करें',
        darkTitle: 'डार्क',
        darkDesc: 'हमेशा डार्क थीम का उपयोग करें',
        systemTitle: 'सिस्टम डिफ़ॉल्ट',
        systemDesc: 'अपने डिवाइस की थीम के अनुसार चलें',
      ),
      _ => const _AppearanceCopy(
        title: 'Appearance',
        subtitle:
            'Choose how Sahyān looks on this device. Changes apply immediately.',
        previewTitle: 'Active Theme Preview',
        previewSample: 'Ahmedabad → Vadodara • Morning shared journey',
        lightTitle: 'Light',
        lightDesc: 'Always use the light theme',
        darkTitle: 'Dark',
        darkDesc: 'Always use the dark theme',
        systemTitle: 'System default',
        systemDesc: 'Follow your device appearance setting',
      ),
    };
  }
}
