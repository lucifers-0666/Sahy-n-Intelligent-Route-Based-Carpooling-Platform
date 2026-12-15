import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:sahyan/app/theme/app_colors.dart';
import 'package:sahyan/app/theme/app_spacing.dart';
import 'package:sahyan/app/theme/app_typography.dart';
import 'package:sahyan/core/widgets/sahyan_app_bar.dart';
import 'package:sahyan/core/widgets/sahyan_button.dart';
import 'package:sahyan/core/widgets/sahyan_card.dart';
import 'package:sahyan/features/bookings/domain/booking_model.dart';
import 'package:sahyan/shared/models/ride_model.dart';

class TripReceiptScreen extends StatelessWidget {
  final BookingModel? booking;
  final RideModel? ride;

  const TripReceiptScreen({super.key, this.booking, this.ride});

  @override
  Widget build(BuildContext context) {
    if (booking == null && ride == null) {
      return const Scaffold(
        appBar: SahyanAppBar(title: 'Cost-sharing statement'),
        body: Center(child: Text('Select a journey to view its statement.')),
      );
    }
    final String receiptId =
        booking?.id ??
        ride?.id ??
        'RCP-${DateTime.now().millisecondsSinceEpoch}';
    final String shortId = receiptId.length > 8
        ? receiptId.substring(receiptId.length - 8).toUpperCase()
        : receiptId;
    final DateTime tripDate =
        booking?.ride?.dateTime ??
        ride?.dateTime ??
        booking?.createdAt ??
        DateTime.now();
    final String formattedDate = DateFormat(
      'EEE, dd MMM yyyy, hh:mm a',
    ).format(tripDate);

    final String origin =
        booking?.pickup.name ?? ride?.origin.name ?? 'Pickup unavailable';
    final String destination =
        booking?.drop.name ??
        ride?.destination.name ??
        'Destination unavailable';
    final String driverName =
        booking?.ride?.driverName ?? ride?.driverName ?? 'Driver unavailable';
    final String vehicleInfo =
        booking?.ride?.vehicle.fullName ??
        ride?.vehicle.fullName ??
        'Vehicle unavailable';
    final String regNumber =
        booking?.ride?.vehicle.registrationNumber ??
        ride?.vehicle.registrationNumber ??
        'Registration unavailable';
    final int seats = booking?.requestedSeats ?? ride?.bookedSeats ?? 0;
    final double perSeat =
        booking?.contributionPerSeat ?? ride?.contributionPerSeat ?? 0.0;
    final double total = booking?.totalContribution ?? (seats * perSeat);

    final receiptSummaryText =
        '''
SAHYĀN PEER COST-SHARING STATEMENT
Receipt ID: #$shortId
Date: $formattedDate
Route: $origin -> $destination
Driver: $driverName
Vehicle: $vehicleInfo ($regNumber)
Seats Reserved: $seats
Contribution per Seat: ₹${perSeat.toStringAsFixed(0)}
Total Fuel Split: ₹${total.toStringAsFixed(0)}

This statement records the trip contribution. Check booking payment status for payment or refund details.
''';

    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: const SahyanAppBar(
        title: 'Trip Cost-Share Receipt',
        showBackButton: true,
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Main Receipt Card
              SahyanCard(
                backgroundColor: Colors.white,
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Top Brand Header
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'SAHYĀN',
                                style: AppTypography.headingSmall.copyWith(
                                  color: AppColors.primaryForest,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 1.5,
                                ),
                              ),
                              Text(
                                'Peer Fuel Cost-Sharing Statement',
                                style: AppTypography.caption.copyWith(
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Flexible(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppSpacing.sm,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.softForest,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              booking?.isPaid == true
                                  ? 'Payment recorded'
                                  : 'Check payment status',
                              style: AppTypography.caption.copyWith(
                                color: AppColors.primaryForest,
                                fontWeight: FontWeight.w900,
                                fontSize: 10,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: AppSpacing.md),
                    const Divider(color: AppColors.border),
                    const SizedBox(height: AppSpacing.sm),

                    // Metadata
                    _buildRow('Statement Number', '#$shortId', isMono: true),
                    _buildRow('Journey Date', formattedDate),
                    _buildRow('Corridor Route', '$origin -> $destination'),
                    _buildRow('Driver Partner', driverName),
                    _buildRow('Vehicle Details', '$vehicleInfo ($regNumber)'),

                    const SizedBox(height: AppSpacing.sm),
                    const Divider(color: AppColors.border),
                    const SizedBox(height: AppSpacing.sm),

                    // Cost Share Breakdown
                    Text(
                      'CONTRIBUTION BREAKDOWN',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    _buildRow(
                      'Reserved Capacity',
                      '$seats Seat${seats > 1 ? 's' : ''}',
                    ),
                    _buildRow(
                      'Fuel Share per Seat',
                      '₹${perSeat.toStringAsFixed(0)}',
                    ),
                    _buildRow(
                      'Payment status',
                      booking?.isPaid == true
                          ? 'Payment recorded'
                          : 'See booking details',
                    ),

                    const SizedBox(height: AppSpacing.sm),
                    Container(
                      padding: const EdgeInsets.all(AppSpacing.sm),
                      decoration: BoxDecoration(
                        color: AppColors.softForest.withValues(alpha: 0.4),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              'Booking contribution',
                              style: AppTypography.bodyMedium.copyWith(
                                fontWeight: FontWeight.bold,
                                color: AppColors.primaryForest,
                              ),
                            ),
                          ),
                          Text(
                            '₹${total.toStringAsFixed(0)}',
                            style: AppTypography.headingSmall.copyWith(
                              fontWeight: FontWeight.w900,
                              color: AppColors.primaryForest,
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: AppSpacing.md),

                    // Legal Non-Commercial Declaration
                    Text(
                      'COST SHARING NOTE',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 0.8,
                        fontSize: 10,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'This statement records the trip contribution. Check your booking payment status for payment or refund details.',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textSecondary,
                        fontSize: 10,
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: AppSpacing.md),

              // Action Buttons
              SahyanButton(
                text: 'Copy Statement to Clipboard',
                icon: Icons.copy_rounded,
                isFullWidth: true,
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: receiptSummaryText));
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Cost-share statement copied to clipboard.',
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: AppSpacing.sm),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  side: const BorderSide(color: AppColors.border),
                  backgroundColor: Colors.white,
                ),
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Back to Booking Details'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRow(String label, String value, {bool isMono = false}) =>
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(
                label,
                style: AppTypography.caption.copyWith(
                  color: AppColors.textSecondary,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: AppTypography.bodySmall.copyWith(
                  fontWeight: FontWeight.bold,
                  fontFamily: isMono ? 'monospace' : null,
                ),
              ),
            ),
          ],
        ),
      );
}
