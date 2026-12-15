import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/services/device_actions.dart';
import '../../../bookings/domain/booking_model.dart';
import '../../../messaging/data/messaging_repository.dart';

Future<void> callJourneyPartner(
  BuildContext context,
  WidgetRef ref,
  BookingModel? booking,
) async {
  try {
    if (booking == null || booking.id.isEmpty) {
      throw StateError('Select a booking');
    }
    final conversations = await ref
        .read(messagingRepositoryProvider)
        .getConversations();
    final matches = conversations.where(
      (c) => c.bookingId == booking.id || c.id == booking.id,
    );
    final phone = matches.isEmpty ? null : matches.first.phone;
    final opened =
        phone != null && await ref.read(deviceActionsProvider).dial(phone);
    if (!opened && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Calling is unavailable. Open the booking conversation to contact your travel partner.',
          ),
        ),
      );
    }
  } catch (_) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Contact details could not be loaded. Check your connection and retry.',
          ),
        ),
      );
    }
  }
}

Future<void> shareJourneyDetails(
  BuildContext context,
  WidgetRef ref,
  BookingModel? booking,
) async {
  if (booking == null) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Select a booking to share its journey details.'),
      ),
    );
    return;
  }
  final details =
      'Sahyan journey: ${booking.pickup.name} to ${booking.drop.name}\nDeparture: ${booking.ride?.departureTime ?? 'See booking'}\nVehicle: ${booking.ride?.vehicle.fullName ?? 'See booking'}\nThese are journey details, not a live location link.';
  final opened = await ref.read(deviceActionsProvider).share(details);
  if (!opened) {
    await Clipboard.setData(ClipboardData(text: details));
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Journey details copied. Live location sharing is unavailable.',
          ),
        ),
      );
    }
  }
}
