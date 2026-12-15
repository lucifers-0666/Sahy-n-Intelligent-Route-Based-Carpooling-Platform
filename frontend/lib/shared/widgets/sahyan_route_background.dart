import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../app/theme/app_colors.dart';

/// Shared quiet authentication surface; decoration never crosses form controls.
class SahyanRouteBackground extends StatelessWidget {
  final Widget child;
  final bool isDark;
  const SahyanRouteBackground({
    super.key,
    required this.child,
    required this.isDark,
  });
  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
    value: isDark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
    child: ColoredBox(
      color: isDark ? AppColors.darkBg : AppColors.canvasLight,
      child: child,
    ),
  );
}
