import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../../core/services/device_actions.dart';
import '../../../bookings/presentation/bookings_provider.dart';
import '../widgets/create_ticket_sheet.dart';

class HelpSupportScreen extends ConsumerStatefulWidget {
  const HelpSupportScreen({super.key});
  @override
  ConsumerState<HelpSupportScreen> createState() => _HelpSupportScreenState();
}
class _HelpSupportScreenState extends ConsumerState<HelpSupportScreen> {
  String _query = '';
  final List<Map<String, String>> _faqItems = [
    {
      'question': 'How does Sahyan route-based carpooling work?',
      'answer':
          'Sahyan matches commuters travelling along similar highway corridors. The platform calculates route overlap and ensures detours remain minimal.',
    },
    {
      'question': 'What is the cancellation and refund policy?',
      'answer':
          'Cancellation and refund availability depend on the booking and payment status. Open your booking or transaction history for the recorded status; sandbox refunds do not transfer real money.',
    },
    {
      'question': 'How do Boarding PINs protect passengers and drivers?',
      'answer':
          'When a booking is confirmed, a confidential 4-digit PIN is generated. The passenger shows this PIN to the driver at the pickup point to authenticate boarding before the trip begins.',
    },
    {
      'question': 'How are fuel contributions calculated?',
      'answer':
          'Contributions are strictly limited to fair-share fuel and highway toll splits. Sahyan is a non-commercial carpooling community.',
    },
    {
      'question': 'What should I do if a driver or passenger is delayed?',
      'answer':
          'Use the in-app chat or phone contact to coordinate. We recommend a 10-minute departure buffer for highway pickup points.',
    },
  ];
  @override
  Widget build(BuildContext context) {
    final booking = ref.watch(selectedBookingProvider);
    final faqs = _faqItems.where((item) => '${item['question']} ${item['answer']}'.toLowerCase().contains(_query.toLowerCase())).toList();
    return Scaffold(backgroundColor: AppColors.warmBackground, appBar: const SahyanAppBar(title: 'Help & Support', showBackButton: true),
      body: SafeArea(child: ListView(padding: const EdgeInsets.all(16), children: [
        if (booking != null) ...[
          SahyanCard(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${booking.pickup.name} to ${booking.drop.name}', style: AppTypography.sectionHeader),
            Text(booking.statusDisplayName),
          ])), const SizedBox(height: 12),
        ],
        SahyanButton(text: 'Create a support ticket', icon: Icons.support_agent,
          onPressed: () => CreateTicketSheet.show(context, bookingId: booking?.id,
            bookingSummary: booking == null ? null : '${booking.pickup.name} to ${booking.drop.name}')),
        const SizedBox(height: 10),
        SahyanButton(text: 'Your support tickets', variant: SahyanButtonVariant.outline, onPressed: () => context.push('/support-tickets')),
        const SizedBox(height: 20),
        SahyanTextField(hint: 'Search help topics', prefixIcon: const Icon(Icons.search), onChanged: (value) => setState(() => _query = value)),
        const SizedBox(height: 12),
        for (final faq in faqs) ExpansionTile(title: Text(faq['question']!), children: [Padding(padding: const EdgeInsets.all(16), child: Text(faq['answer']!))]),
        if (faqs.isEmpty) const Padding(padding: EdgeInsets.all(16), child: Text('No matching help topics. You can create a support ticket.')),
        const SizedBox(height: 16),
        ListTile(leading: const Icon(Icons.mail_outline), title: const Text('Email Support'), subtitle: const Text('support@sahyan.in'),
          onTap: () async {
            final opened = await ref.read(deviceActionsProvider).email('support@sahyan.in');
            if (!opened) {
              await Clipboard.setData(const ClipboardData(text: 'support@sahyan.in'));
              if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Email address copied. No email was sent.')));
            }
          }),
      ])));
  }
}
