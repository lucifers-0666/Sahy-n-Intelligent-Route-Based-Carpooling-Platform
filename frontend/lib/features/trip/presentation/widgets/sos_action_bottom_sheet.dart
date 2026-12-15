import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../../core/services/device_actions.dart';
import '../../../auth/presentation/auth_provider.dart';
import '../../../bookings/domain/booking_model.dart';

class SosActionBottomSheet extends ConsumerStatefulWidget {
  final BookingModel? booking;
  final String? rideId;
  const SosActionBottomSheet({super.key, this.booking, this.rideId});
  static Future<void> show(
    BuildContext context, {
    BookingModel? booking,
    String? rideId,
  }) => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (_) => SosActionBottomSheet(booking: booking, rideId: rideId),
  );
  @override
  ConsumerState<SosActionBottomSheet> createState() =>
      _SosActionBottomSheetState();
}

class _SosActionBottomSheetState extends ConsumerState<SosActionBottomSheet> {
  bool _sending = false;
  String? _message;
  bool _saved = false;
  Future<void> _sendAlert() async {
    if (_sending || _saved) return;
    setState(() {
      _sending = true;
      _message = null;
    });
    try {
      final payload = <String, dynamic>{
        'note': 'Emergency help requested from Sahyan.',
        if (widget.booking?.rideId != null || widget.rideId != null)
          'rideId': widget.booking?.rideId ?? widget.rideId,
      };
      try {
        final permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.always ||
            permission == LocationPermission.whileInUse) {
          final position = await Geolocator.getCurrentPosition().timeout(
            const Duration(seconds: 3),
          );
          payload.addAll({
            'latitude': position.latitude,
            'longitude': position.longitude,
          });
        }
      } catch (_) {
        /* Unknown location is sent as unknown, never a sample position. */
      }
      final response = await ref
          .read(apiClientProvider)
          .post('/users/safety/sos', body: payload);
      if (response['success'] != true ||
          response['incident']?['incidentId'] == null) {
        throw StateError('No confirmation');
      }
      if (mounted) {
        setState(() {
          _saved = true;
          _message =
              'Alert saved. Reference: ${response['incident']['incidentId']}. Emergency services have not been called.';
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _message =
              'Alert was not confirmed. Retry or contact emergency services directly.',
        );
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _dial(String number) async {
    final opened = await ref.read(deviceActionsProvider).dial(number);
    if (!opened && mounted) {
      setState(
        () => _message =
            'Dialer unavailable. Please use your phone to call directly.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final contacts = ref.watch(authProvider).user?.emergencyContacts ?? [];
    return SafeArea(
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          20 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Emergency assistance', style: AppTypography.screenTitle),
            const SizedBox(height: 8),
            const Text(
              'Opening the dialer and sending an app alert are separate actions. Location is included only when an actual fix is available.',
            ),
            const SizedBox(height: 16),
            SahyanButton(
              text: 'Open emergency dialer (112)',
              icon: Icons.phone_outlined,
              onPressed: () => _dial('112'),
            ),
            const SizedBox(height: 12),
            for (final contact in contacts)
              ListTile(
                leading: const Icon(Icons.phone_outlined),
                title: Text(contact.name),
                subtitle: Text(contact.phone),
                onTap: () => _dial(contact.phone),
              ),
            if (_message != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(_message!),
              ),
            SahyanButton(
              text: _saved ? 'Alert saved' : 'Send an alert to Sahyan',
              variant: SahyanButtonVariant.outline,
              isLoading: _sending,
              onPressed: _sending || _saved ? null : _sendAlert,
            ),
            TextButton(
              onPressed: _sending ? null : () => Navigator.of(context).pop(),
              child: const Text('Close'),
            ),
          ],
        ),
      ),
    );
  }
}
