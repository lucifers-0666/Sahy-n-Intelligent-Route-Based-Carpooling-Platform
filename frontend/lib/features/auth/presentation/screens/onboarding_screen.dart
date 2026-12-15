import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:sahyan/app/providers/app_startup_provider.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/shared/widgets/sahyan_logo.dart';
import '../auth_provider.dart';

/// Editorial Onboarding Walkthrough for Sahyān.
///
/// Features:
/// - Compact brand header + Skip action
/// - Three custom editorial vector SVG illustrations (45–50% viewport height)
/// - Full Light, Dark, and System theme support
/// - Lightweight 280ms page transitions with reduced-motion support
/// - Persistent onboarding completion via Riverpod
class OnboardingScreen extends ConsumerWidget {
  const OnboardingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    if (authState.isAuthenticated) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted) {
          context.go('/home');
        }
      });
      return const Scaffold(
        backgroundColor: AppColors.brand,
        body: Center(
          child: CircularProgressIndicator(
            color: Colors.white,
            strokeWidth: 2.5,
          ),
        ),
      );
    }

    return LuxuryOnboardingScreen(
      onFinish: () async {
        await ref.read(appStartupProvider.notifier).completeOnboarding();
        if (context.mounted) {
          context.go('/welcome');
        }
      },
    );
  }
}

class LuxuryOnboardingScreen extends StatefulWidget {
  final VoidCallback onFinish;

  const LuxuryOnboardingScreen({super.key, required this.onFinish});

  @override
  State<LuxuryOnboardingScreen> createState() => _LuxuryOnboardingScreenState();
}

class _LuxuryOnboardingScreenState extends State<LuxuryOnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentIndex = 0;
  bool _isFinishing = false;

  static List<_OnboardingData> _pagesFor(String langCode) {
    return switch (langCode) {
      'gu' => const [
        _OnboardingData(
          title: 'સારી સંગત. શ્રેષ્ઠ મુસાફરી.',
          description:
              'ખાલી સીટો વહેંચો, મુસાફરીનો ખર્ચ વહેંચો અને તમારી દિશામાં જતા લોકોને મળો.',
          svgAsset: 'assets/branding/onboarding_shared_journeys.svg',
        ),
        _OnboardingData(
          title: 'તમારો રૂટ. તમારી રાઇડ.',
          description:
              'તમારા ગંતવ્ય અને મુસાફરીના સમય સાથે મેળ ખાતી આયોજિત રાઇડ્સ શોધો.',
          svgAsset: 'assets/branding/onboarding_route_matching.svg',
        ),
        _OnboardingData(
          title: 'વિશ્વાસ સાથે મુસાફરી કરો.',
          description:
              'ચકાસાયેલ ડ્રાઇવરો સાથે જોડાઓ અને મુસાફરી સુરક્ષા સુવિધાઓનો ઉપયોગ કરો.',
          svgAsset: 'assets/branding/onboarding_confident_travel.svg',
        ),
      ],
      'hi' => const [
        _OnboardingData(
          title: 'अच्छा साथ। बेहतर सफ़र।',
          description:
              'खाली सीटें साझा करें, यात्रा खर्च बाँटें और अपने रास्ते जाने वालों से जुड़ें।',
          svgAsset: 'assets/branding/onboarding_shared_journeys.svg',
        ),
        _OnboardingData(
          title: 'आपका रूट। आपकी राइड।',
          description:
              'अपने गंतव्य और यात्रा के समय से मेल खाने वाली नियोजित राइड्स खोजें।',
          svgAsset: 'assets/branding/onboarding_route_matching.svg',
        ),
        _OnboardingData(
          title: 'भरोसे के साथ सफ़र करें।',
          description:
              'सत्यापित ड्राइवरों से जुड़ें और उपयोगी यात्रा सुरक्षा सुविधाओं का उपयोग करें।',
          svgAsset: 'assets/branding/onboarding_confident_travel.svg',
        ),
      ],
      _ => const [
        _OnboardingData(
          title: 'Good company. Better journeys.',
          description:
              'Share empty seats, split travel costs and meet people heading your way.',
          svgAsset: 'assets/branding/onboarding_shared_journeys.svg',
        ),
        _OnboardingData(
          title: 'Your route. Your ride.',
          description:
              'Discover planned rides that match your destination and travel time.',
          svgAsset: 'assets/branding/onboarding_route_matching.svg',
        ),
        _OnboardingData(
          title: 'Travel with confidence.',
          description:
              'Connect with verified drivers and access helpful journey safety features.',
          svgAsset: 'assets/branding/onboarding_confident_travel.svg',
        ),
      ],
    };
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _finish() {
    if (_isFinishing) return;
    setState(() => _isFinishing = true);
    HapticFeedback.lightImpact();
    widget.onFinish();
  }

  void _continue(int totalPages) {
    if (_isFinishing) return;
    if (_currentIndex >= totalPages - 1) {
      _finish();
      return;
    }
    HapticFeedback.selectionClick();
    final reducedMotion = MediaQuery.disableAnimationsOf(context);
    _pageController.nextPage(
      duration: reducedMotion
          ? Duration.zero
          : const Duration(milliseconds: 280),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final media = MediaQuery.of(context);
    final reducedMotion = media.disableAnimations;
    final screenHeight = media.size.height;
    final screenWidth = media.size.width;
    final langCode = Localizations.localeOf(context).languageCode;
    final pages = _pagesFor(langCode);

    final skipLabel = switch (langCode) {
      'gu' => 'છોડો',
      'hi' => 'छोड़ें',
      _ => 'Skip',
    };
    final continueLabel = switch (langCode) {
      'gu' => 'આગળ વધો',
      'hi' => 'आगे बढ़ें',
      _ => 'Continue',
    };
    final getStartedLabel = switch (langCode) {
      'gu' => 'શરૂ કરો',
      'hi' => 'शुरू करें',
      _ => 'Get started',
    };

    final accent = isDark ? tokens.mint : tokens.brand;
    final onAccent = isDark ? AppColors.ink : AppColors.white;
    final artworkHeight = (screenHeight * 0.44).clamp(210.0, 380.0);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
        systemNavigationBarColor: tokens.canvas,
        systemNavigationBarIconBrightness: isDark
            ? Brightness.light
            : Brightness.dark,
      ),
      child: Scaffold(
        backgroundColor: tokens.canvas,
        body: SafeArea(
          child: Column(
            children: [
              // Compact Brand Header + Skip Action
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 16, 4),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    SahyanLogo.horizontal(
                      size: 24,
                      color: accent,
                      textColor: tokens.ink,
                    ),
                    if (_currentIndex < pages.length - 1)
                      TextButton(
                        onPressed: _isFinishing ? null : _finish,
                        style: TextButton.styleFrom(
                          foregroundColor: accent,
                          minimumSize: const Size(48, 44),
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                        ),
                        child: Text(
                          skipLabel,
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: accent,
                          ),
                        ),
                      )
                    else
                      const SizedBox(height: 44),
                  ],
                ),
              ),

              // Swipeable Onboarding Pages
              Expanded(
                child: PageView.builder(
                  controller: _pageController,
                  itemCount: pages.length,
                  physics: const BouncingScrollPhysics(),
                  onPageChanged: (index) {
                    setState(() => _currentIndex = index);
                  },
                  itemBuilder: (context, index) {
                    final page = pages[index];
                    return LayoutBuilder(
                      builder: (context, constraints) {
                        final availableArtHeight = math.min(
                          artworkHeight,
                          (constraints.maxHeight * 0.52).clamp(160.0, 380.0),
                        );
                        return SingleChildScrollView(
                          physics: const BouncingScrollPhysics(),
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              minHeight: constraints.maxHeight,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                // Editorial SVG Artwork Container
                                AnimatedScale(
                                  duration: reducedMotion
                                      ? Duration.zero
                                      : const Duration(milliseconds: 280),
                                  scale: _currentIndex == index ? 1.0 : 0.96,
                                  curve: Curves.easeOutCubic,
                                  child: Container(
                                    width: double.infinity,
                                    height: availableArtHeight,
                                    constraints: const BoxConstraints(
                                      maxWidth: 420,
                                    ),
                                    decoration: BoxDecoration(
                                      color: isDark
                                          ? tokens.card
                                          : AppColors.lightElevated,
                                      borderRadius: BorderRadius.circular(24),
                                      border: Border.all(color: tokens.border),
                                    ),
                                    clipBehavior: Clip.antiAlias,
                                    child: SvgPicture.asset(
                                      page.svgAsset,
                                      fit: BoxFit.contain,
                                      semanticsLabel: page.title,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 24),

                                // Headline
                                ConstrainedBox(
                                  constraints: const BoxConstraints(
                                    maxWidth: 400,
                                  ),
                                  child: Text(
                                    page.title,
                                    textAlign: TextAlign.center,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: (screenWidth * 0.064).clamp(
                                        21.0,
                                        26.0,
                                      ),
                                      fontWeight: FontWeight.w800,
                                      color: tokens.ink,
                                      letterSpacing: -0.4,
                                      height: 1.22,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 10),

                                // Supporting Description
                                ConstrainedBox(
                                  constraints: const BoxConstraints(
                                    maxWidth: 360,
                                  ),
                                  child: Text(
                                    page.description,
                                    textAlign: TextAlign.center,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w500,
                                      color: tokens.muted,
                                      height: 1.48,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),

              // Bottom Page Indicator + Primary Action
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 480),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 8, 24, 20),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: List.generate(
                            pages.length,
                            (index) => AnimatedContainer(
                              duration: reducedMotion
                                  ? Duration.zero
                                  : const Duration(milliseconds: 260),
                              curve: Curves.easeOutCubic,
                              margin: const EdgeInsets.symmetric(horizontal: 4),
                              width: index == _currentIndex ? 24 : 6,
                              height: 6,
                              decoration: BoxDecoration(
                                color: index == _currentIndex
                                    ? accent
                                    : tokens.border,
                                borderRadius: BorderRadius.circular(999),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),
                        SizedBox(
                          width: double.infinity,
                          height: 52,
                          child: ElevatedButton(
                            onPressed: _isFinishing
                                ? null
                                : () => _continue(pages.length),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: accent,
                              foregroundColor: onAccent,
                              elevation: 0,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                            child: _isFinishing
                                ? SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.2,
                                      color: onAccent,
                                    ),
                                  )
                                : Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        _currentIndex < pages.length - 1
                                            ? continueLabel
                                            : getStartedLabel,
                                        style: GoogleFonts.plusJakartaSans(
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                          color: onAccent,
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Icon(
                                        Icons.arrow_forward_rounded,
                                        size: 18,
                                        color: onAccent,
                                      ),
                                    ],
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OnboardingData {
  final String title;
  final String description;
  final String svgAsset;

  const _OnboardingData({
    required this.title,
    required this.description,
    required this.svgAsset,
  });
}
