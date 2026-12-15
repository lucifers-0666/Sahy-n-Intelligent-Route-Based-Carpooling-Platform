import 'package:flutter/material.dart';
import '../../../profile/presentation/screens/travel_settings_screen.dart';

class PaymentMethodsScreen extends StatelessWidget {
  const PaymentMethodsScreen({super.key});
  @override
  Widget build(BuildContext context) =>
      const TravelSettingsScreen(paymentMethods: true);
}
