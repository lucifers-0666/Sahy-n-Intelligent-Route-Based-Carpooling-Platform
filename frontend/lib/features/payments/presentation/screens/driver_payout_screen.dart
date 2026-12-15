import 'package:flutter/material.dart';
import 'transaction_history_screen.dart';

class DriverPayoutScreen extends StatelessWidget {
  const DriverPayoutScreen({super.key});
  @override
  Widget build(BuildContext context) =>
      const TransactionHistoryScreen(receivedOnly: true);
}
