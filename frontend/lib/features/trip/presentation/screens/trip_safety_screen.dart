import 'package:flutter/material.dart';
import '../../../bookings/domain/booking_model.dart';
import 'safety_center_screen.dart';
class TripSafetyScreen extends StatelessWidget {
  final BookingModel? booking;
  const TripSafetyScreen({super.key, this.booking});
  @override
  Widget build(BuildContext context) => SafetyCenterScreen(title: 'Trip Safety', booking: booking);
}
