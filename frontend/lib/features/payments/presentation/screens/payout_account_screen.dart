import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/widgets/design_system.dart';

class PayoutAccountScreen extends StatelessWidget {
  const PayoutAccountScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.warmBackground,
    appBar: const SahyanAppBar(title: 'Payout Account', showBackButton: true),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SahyanCard(
            padding: EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.account_balance_outlined, size: 32),
                SizedBox(height: 12),
                Text(
                  'Automatic bank payouts are unavailable.',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
                SizedBox(height: 8),
                Text(
                  'Sahyan does not collect bank account numbers on this screen. You can save a preferred UPI address; this does not authorize transfers or connect a payout gateway.',
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SahyanButton(
            text: 'Manage preferred payment addresses',
            onPressed: () => context.push('/payment-methods'),
          ),
          const SizedBox(height: 12),
          SahyanButton(
            text: 'View recorded transactions',
            variant: SahyanButtonVariant.outline,
            onPressed: () => context.push('/transaction-history'),
          ),
        ],
      ),
    ),
  );
}
