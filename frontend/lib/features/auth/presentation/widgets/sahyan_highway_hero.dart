import 'package:flutter/material.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../shared/widgets/sahyan_logo.dart';

/// Locally bundled highway artwork, fully visible beneath the brand header.
class SahyanHighwaySunriseHero extends StatelessWidget {
  final double height;
  final bool isDark;
  const SahyanHighwaySunriseHero({
    super.key,
    this.height = 360,
    this.isDark = false,
  });
  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return SizedBox(
      height: height,
      width: double.infinity,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ColoredBox(color: isDark ? AppColors.darkBg : AppColors.canvasLight),
          Positioned.fill(
            top: top + 58,
            child: Image.asset(
              'assets/branding/sahyan_highway_hero.webp',
              fit: BoxFit.contain,
              alignment: Alignment.bottomCenter,
              excludeFromSemantics: true,
              errorBuilder: (_, _, _) => Image.asset(
                'assets/branding/sahyan_highway_hero.jpg',
                fit: BoxFit.contain,
                alignment: Alignment.bottomCenter,
              ),
            ),
          ),
          Positioned(
            top: top + 16,
            left: 20,
            child: Hero(
              tag: 'sahyan_brand_mark',
              child: SahyanLogo.horizontal(
                size: 28,
                color: isDark ? Colors.white : AppColors.brand,
                textColor: isDark ? Colors.white : AppColors.ink,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
