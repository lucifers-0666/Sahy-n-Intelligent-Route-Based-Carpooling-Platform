import 'package:flutter/material.dart';
import '../../app/theme/app_theme.dart';
import '../localization/l10n_extension.dart';

/// Compact five-destination navigation with space reserved by the app shell.
class SahyanBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTap;

  const SahyanBottomNavigation({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final activeAccent = isDark ? tokens.mint : tokens.brand;
    final activePill = isDark ? tokens.surfaceHigh : AppColors.lightElevated;
    final labels = [
      l10n.navHome,
      l10n.navRides,
      l10n.navOfferRide,
      l10n.navBookings,
      l10n.navProfile,
    ];
    const icons = [
      Icons.home_outlined,
      Icons.directions_car_outlined,
      Icons.add_rounded,
      Icons.confirmation_number_outlined,
      Icons.person_outline_rounded,
    ];
    const activeIcons = [
      Icons.home_rounded,
      Icons.directions_car_rounded,
      Icons.add_rounded,
      Icons.confirmation_number_rounded,
      Icons.person_rounded,
    ];
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.fromLTRB(8, 4, 8, 8),
      child: Center(
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Material(
            color: tokens.card,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
              side: BorderSide(color: tokens.border),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (var index = 0; index < labels.length; index++)
                    Expanded(
                      child: Semantics(
                        selected: currentIndex == index,
                        button: true,
                        label: labels[index],
                        child: InkWell(
                          onTap: () => onTap(index),
                          borderRadius: BorderRadius.circular(14),
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 56),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 2,
                                vertical: 4,
                              ),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  AnimatedContainer(
                                    duration: Duration(
                                      milliseconds:
                                          MediaQuery.disableAnimationsOf(
                                            context,
                                          )
                                          ? 0
                                          : 180,
                                    ),
                                    width: 40,
                                    height: 32,
                                    decoration: BoxDecoration(
                                      color: index == 2
                                          ? activeAccent
                                          : currentIndex == index
                                          ? activePill
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Icon(
                                      currentIndex == index
                                          ? activeIcons[index]
                                          : icons[index],
                                      size: 22,
                                      color: index == 2
                                          ? (isDark
                                                ? AppColors.ink
                                                : Colors.white)
                                          : currentIndex == index
                                          ? activeAccent
                                          : tokens.muted,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    labels[index],
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: currentIndex == index
                                          ? FontWeight.w700
                                          : FontWeight.w500,
                                      color: currentIndex == index
                                          ? activeAccent
                                          : tokens.muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
