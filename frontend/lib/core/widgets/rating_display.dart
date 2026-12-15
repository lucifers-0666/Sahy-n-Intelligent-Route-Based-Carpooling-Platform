import 'package:flutter/material.dart';
import '../../app/theme/app_colors.dart';
import '../../app/theme/app_typography.dart';

class RatingDisplay extends StatelessWidget {
  final double rating;
  final int? reviewCount;

  const RatingDisplay({super.key, required this.rating, this.reviewCount});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.star_rounded, size: 18, color: AppColors.mutedBrass),
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            rating > 0 && reviewCount != 0
                ? rating.toStringAsFixed(1)
                : 'Not rated',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.bold,
              color: AppColors.textPrimary,
            ),
          ),
        ),
        if (reviewCount != null && reviewCount! > 0) ...[
          const SizedBox(width: 3),
          Text('($reviewCount)', style: AppTypography.secondary),
        ],
      ],
    );
  }
}
