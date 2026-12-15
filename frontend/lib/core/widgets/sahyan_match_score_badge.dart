import 'package:flutter/material.dart';
import '../../app/theme/app_theme.dart';
import '../../app/theme/app_typography.dart';
import '../../app/theme/app_radii.dart';
import '../../app/theme/app_spacing.dart';
import '../../features/rides/domain/ride_search_result.dart';

/// Compact Match Score Badge for ride cards and list items.
class SahyanMatchScoreBadge extends StatelessWidget {
  final int score;
  final String? grade;
  final VoidCallback? onTap;
  final bool isCompact;

  const SahyanMatchScoreBadge({
    super.key,
    required this.score,
    this.grade,
    this.onTap,
    this.isCompact = false,
  });

  Color _badgeColor(BuildContext context, bool isDark) {
    if (score >= 85) {
      return isDark ? AppColors.softMint : AppColors.primary;
    }
    if (score >= 70) {
      return isDark ? AppColors.darkMuted : AppColors.mutedSage;
    }
    return isDark ? const Color(0xFFE0B46E) : AppColors.mutedBrass;
  }

  Color _containerColor(BuildContext context, bool isDark) {
    final tokens = context.sahyanTokens;
    if (score >= 85) {
      return isDark ? tokens.surfaceHigh : AppColors.softForest;
    }
    if (score >= 70) return tokens.surfaceHigh;
    return isDark ? const Color(0xFF2D2518) : AppColors.softBrass;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDark;
    final badgeColor = _badgeColor(context, isDark);
    final badgeWidget = Container(
      padding: EdgeInsets.symmetric(
        horizontal: isCompact ? AppSpacing.xs + 2 : AppSpacing.sm,
        vertical: isCompact ? 3 : AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: _containerColor(context, isDark),
        borderRadius: BorderRadius.circular(AppRadii.full),
        border: Border.all(color: badgeColor.withValues(alpha: 0.35), width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.route_rounded,
            size: isCompact ? 12 : 14,
            color: badgeColor,
          ),
          const SizedBox(width: 4),
          Text(
            '$score% Match',
            style: AppTypography.caption.copyWith(
              color: badgeColor,
              fontWeight: FontWeight.w700,
              fontSize: isCompact ? 11 : 12,
            ),
          ),
        ],
      ),
    );

    if (onTap != null) {
      return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppRadii.full),
        child: badgeWidget,
      );
    }
    return badgeWidget;
  }
}

/// Detailed visualization card explaining WHY the ride received its score.
class SahyanMatchScoreBreakdownCard extends StatefulWidget {
  final RouteMatchDetails matchDetails;
  final bool isExpandable;
  final String? title;

  const SahyanMatchScoreBreakdownCard({
    super.key,
    required this.matchDetails,
    this.isExpandable = false,
    this.title,
  });

  /// Formats minute differences cleanly (e.g., 836 min -> 13h 56m).
  static String formatTimeDifference(int rawMinutes) {
    final absMin = rawMinutes.abs();
    if (absMin < 60) return '$absMin min';
    final hours = absMin ~/ 60;
    final mins = absMin % 60;
    return mins == 0 ? '${hours}h' : '${hours}h ${mins}m';
  }

  @override
  State<SahyanMatchScoreBreakdownCard> createState() =>
      _SahyanMatchScoreBreakdownCardState();
}

class _SahyanMatchScoreBreakdownCardState
    extends State<SahyanMatchScoreBreakdownCard> {
  late bool _expanded;

  @override
  void initState() {
    super.initState();
    _expanded = !widget.isExpandable;
  }

  @override
  Widget build(BuildContext context) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final score = widget.matchDetails.score;
    final metrics = widget.matchDetails.metrics;
    final factors = widget.matchDetails.factors;
    final accentColor = isDark ? tokens.mint : tokens.brand;
    final reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;

    final header = InkWell(
      onTap: widget.isExpandable
          ? () => setState(() => _expanded = !_expanded)
          : null,
      borderRadius: BorderRadius.circular(AppRadii.card),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                color: tokens.surfaceHigh,
                shape: BoxShape.circle,
                border: Border.all(
                  color: accentColor.withValues(alpha: 0.25),
                ),
              ),
              alignment: Alignment.center,
              child: Text(
                '$score%',
                style: AppTypography.bodyMedium.copyWith(
                  color: accentColor,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.title ??
                        _gradeTitle(widget.matchDetails.grade, score),
                    style: AppTypography.bodySmallBold.copyWith(
                      color: tokens.ink,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    _gradeSubtitle(score),
                    style: AppTypography.caption.copyWith(
                      color: tokens.muted,
                    ),
                  ),
                ],
              ),
            ),
            if (widget.isExpandable) ...[
              const SizedBox(width: AppSpacing.xs),
              Icon(
                _expanded
                    ? Icons.keyboard_arrow_up_rounded
                    : Icons.keyboard_arrow_down_rounded,
                color: tokens.muted,
              ),
            ],
          ],
        ),
      ),
    );

    final detailsContent = Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.md,
        0,
        AppSpacing.md,
        AppSpacing.md,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Divider(height: 1, color: tokens.border),
          const SizedBox(height: AppSpacing.md),

          _buildMetricRow(
            context: context,
            label: 'Route Overlap',
            value: '${metrics.routeOverlapPercentage}%',
            progress: (metrics.routeOverlapPercentage / 100.0).clamp(0.0, 1.0),
            icon: Icons.alt_route_rounded,
          ),
          const SizedBox(height: AppSpacing.sm),

          _buildMetricRow(
            context: context,
            label: 'Pickup Deviation',
            value: '${metrics.pickupDistanceKm.toStringAsFixed(1)} km',
            progress: (1.0 - (metrics.pickupDistanceKm / 5.0)).clamp(0.1, 1.0),
            icon: Icons.fmd_good_rounded,
          ),
          const SizedBox(height: AppSpacing.sm),

          _buildMetricRow(
            context: context,
            label: 'Drop Deviation',
            value: '${metrics.destinationDistanceKm.toStringAsFixed(1)} km',
            progress: (1.0 - (metrics.destinationDistanceKm / 5.0))
                .clamp(0.1, 1.0),
            icon: Icons.location_on_outlined,
          ),
          const SizedBox(height: AppSpacing.sm),

          _buildMetricRow(
            context: context,
            label: 'Time Difference',
            value: SahyanMatchScoreBreakdownCard.formatTimeDifference(
              metrics.departureDifferenceMinutes,
            ),
            progress: (1.0 - (metrics.departureDifferenceMinutes.abs() / 60.0))
                .clamp(0.1, 1.0),
            icon: Icons.schedule_rounded,
          ),
          const SizedBox(height: AppSpacing.sm),

          _buildMetricRow(
            context: context,
            label: 'Driver Reliability',
            value:
                '${(factors.driverReliability / 20.0).clamp(1.0, 5.0).toStringAsFixed(1)} / 5',
            progress: (factors.driverReliability / 100.0).clamp(0.2, 1.0),
            icon: Icons.verified_user_rounded,
          ),

          if (widget.matchDetails.reasons.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.md),
            Divider(height: 1, color: tokens.border),
            const SizedBox(height: AppSpacing.sm),
            ...widget.matchDetails.reasons.map(
              (reason) => Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.check_circle_outline_rounded,
                      size: 15,
                      color: accentColor,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        reason,
                        style: AppTypography.caption.copyWith(
                          color: tokens.muted,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );

    return Container(
      decoration: BoxDecoration(
        color: tokens.card,
        borderRadius: BorderRadius.circular(AppRadii.card),
        border: Border.all(color: tokens.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          header,
          if (!widget.isExpandable)
            detailsContent
          else if (reduceMotion)
            if (_expanded) detailsContent else const SizedBox.shrink()
          else
            AnimatedSize(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              child: _expanded ? detailsContent : const SizedBox.shrink(),
            ),
        ],
      ),
    );
  }

  Widget _buildMetricRow({
    required BuildContext context,
    required String label,
    required String value,
    required double progress,
    required IconData icon,
  }) {
    final tokens = context.sahyanTokens;
    final accentColor = context.isDark ? tokens.mint : tokens.brand;
    return Column(
      children: [
        Row(
          children: [
            Icon(icon, size: 15, color: tokens.muted),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                label,
                style: AppTypography.caption.copyWith(
                  color: tokens.muted,
                ),
              ),
            ),
            Text(
              value,
              style: AppTypography.caption.copyWith(
                color: tokens.ink,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadii.full),
          child: LinearProgressIndicator(
            value: progress,
            minHeight: 4,
            backgroundColor: tokens.surfaceHigh,
            valueColor: AlwaysStoppedAnimation<Color>(
              progress >= 0.7 ? accentColor : AppColors.mutedBrass,
            ),
          ),
        ),
      ],
    );
  }

  static String _gradeTitle(String grade, int score) {
    if (score >= 90) return 'Exceptional Match';
    if (score >= 80) return 'High Route Compatibility';
    if (score >= 70) return 'Good Route Match';
    return 'Partial Route Match';
  }

  static String _gradeSubtitle(int score) {
    if (score >= 90) return 'Minimal deviation and optimal departure timing.';
    if (score >= 80) return 'Direct route overlap with minor pickup distance.';
    if (score >= 70) return 'Convenient shared route corridor.';
    return 'Acceptable detour along your route corridor.';
  }
}
