import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../bookings/domain/booking_model.dart';
import '../../../../shared/models/ride_model.dart';
import '../../../settings/presentation/widgets/create_ticket_sheet.dart';
import '../widgets/sos_action_bottom_sheet.dart';
import '../widgets/journey_actions.dart';

class SafetyCenterScreen extends ConsumerWidget {
  final BookingModel? booking;
  final RideModel? ride;
  final String title;
  const SafetyCenterScreen({
    super.key,
    this.booking,
    this.ride,
    this.title = 'Safety Center',
  });
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    backgroundColor: AppColors.warmBackground,
    appBar: SahyanAppBar(title: title, showBackButton: true),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SahyanCard(
            padding: const EdgeInsets.all(16),
            backgroundColor: AppColors.softForest,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Help for your journey',
                  style: AppTypography.sectionHeader,
                ),
                const SizedBox(height: 8),
                const Text(
                  'If you need immediate help, contact emergency services directly. A report in Sahyan does not place an emergency call.',
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SahyanButton(
            text: 'Emergency assistance',
            icon: Icons.sos_rounded,
            variant: SahyanButtonVariant.destructive,
            onPressed: () => SosActionBottomSheet.show(
              context,
              booking: booking,
              rideId: ride?.id,
            ),
          ),
          const SizedBox(height: 12),
          _tile(
            context,
            Icons.people_outline,
            'Emergency contacts',
            'Manage contacts saved to your account',
            () => context.push('/emergency-contacts'),
          ),
          _tile(
            context,
            Icons.report_outlined,
            'Report a safety concern',
            'Submit a support ticket and receive a reference',
            () => CreateTicketSheet.show(
              context,
              bookingId: booking?.id,
              bookingSummary: booking == null
                  ? null
                  : '${booking!.pickup.name} to ${booking!.drop.name}',
            ),
          ),
          _tile(
            context,
            Icons.support_agent,
            'Your support tickets',
            'View replies and the actual status of your report',
            () => context.push('/support-tickets'),
          ),
          if (booking != null)
            _tile(
              context,
              Icons.share_outlined,
              'Share journey details',
              'Share route and vehicle details without your boarding PIN',
              () => shareJourneyDetails(context, ref, booking),
            ),
          _tile(
            context,
            Icons.lock_outline,
            'Privacy and permissions',
            'Review device access and sharing preferences',
            () => context.push('/privacy-permissions'),
          ),
        ],
      ),
    ),
  );
  Widget _tile(
    BuildContext context,
    IconData icon,
    String title,
    String subtitle,
    VoidCallback action,
  ) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: SahyanCard(
      padding: EdgeInsets.zero,
      child: ListTile(
        leading: Icon(icon, color: AppColors.primaryForest),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right),
        onTap: action,
      ),
    ),
  );
}
