import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/localization/l10n_extension.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../auth/presentation/auth_provider.dart';
import '../../../bookings/domain/booking_model.dart';
import '../../../bookings/presentation/bookings_provider.dart';

final checkoutQuoteProvider = FutureProvider.autoDispose
    .family<Map<String, dynamic>, String>((ref, id) async {
      final response = await ref
          .watch(apiClientProvider)
          .get('/payments/quote/$id');
      if (response['success'] != true || response['breakdown'] is! Map) {
        throw StateError('Checkout unavailable');
      }
      final quote = Map<String, dynamic>.from(response['breakdown']);
      for (final key in ['baseFare', 'platformFee', 'tollSplit', 'total']) {
        if (quote[key] is! num ||
            !(quote[key] as num).isFinite ||
            (quote[key] as num) < 0) {
          throw StateError('Invalid checkout amount');
        }
      }
      final componentPaise = [
        'baseFare',
        'platformFee',
        'tollSplit',
      ].fold<int>(0, (sum, key) => sum + ((quote[key] as num) * 100).round());
      if (componentPaise != ((quote['total'] as num) * 100).round()) {
        throw StateError('Inconsistent checkout amount');
      }
      return quote;
    });

class PaymentCheckoutScreen extends ConsumerStatefulWidget {
  final BookingModel booking;
  const PaymentCheckoutScreen({super.key, required this.booking});
  @override
  ConsumerState<PaymentCheckoutScreen> createState() =>
      _PaymentCheckoutScreenState();
}

class _PaymentCheckoutScreenState extends ConsumerState<PaymentCheckoutScreen> {
  String _selectedMethod = 'upi';
  bool _isLoading = false;
  String? _errorMessage;
  Future<void> _processPayment(Map<String, dynamic> quote) async {
    if (_isLoading) return;
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    try {
      final api = ref.read(apiClientProvider);
      final response = await api.post(
        '/payments/order',
        body: {
          'bookingId': widget.booking.id,
          'paymentMode': 'sandbox',
          'paymentMethod': 'sandbox',
          'idempotencyKey': 'sandbox-${widget.booking.id}-${quote['total']}',
        },
      );
      final transaction = response['transaction'];
      if (transaction is! Map || transaction['isSandbox'] != true) {
        throw StateError('Sandbox order could not be confirmed');
      }
      final id = (transaction['id'] ?? transaction['_id'])?.toString();
      final amount = transaction['amount'];
      if (id == null ||
          id.isEmpty ||
          amount is! num ||
          amount != quote['total']) {
        ref.invalidate(checkoutQuoteProvider(widget.booking.id));
        throw StateError(
          'The amount changed. Review the updated breakdown before confirming.',
        );
      }
      final verified = await api.post(
        '/payments/verify',
        body: {
          'transactionId': id,
          'gatewayReference': 'sandbox-$id',
          'method': _selectedMethod,
        },
      );
      if (verified['success'] != true) {
        throw StateError('Payment could not be confirmed. Retry safely.');
      }
      final fresh = await ref
          .read(bookingsNotifierProvider.notifier)
          .fetchBookingById(widget.booking.id);
      if (!mounted) return;
      ref.read(selectedBookingProvider.notifier).state = fresh;
      setState(() => _isLoading = false);
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (dialogContext) => AlertDialog(
          title: Text(context.l10n.paymentAuthorized),
          content: Text(
            'Sandbox payment recorded: ₹${amount.toStringAsFixed(0)}. No real money was transferred.',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                context.go('/active-journey', extra: fresh);
              },
              child: Text(context.l10n.viewBoardingPass),
            ),
          ],
        ),
      );
    } catch (error) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = error is StateError
              ? error.message.toString()
              : 'Payment was not confirmed. Refresh the breakdown and retry; duplicate confirmations are protected.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final quote = ref.watch(checkoutQuoteProvider(widget.booking.id));
    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: SahyanAppBar(
        title: context.l10n.sandboxSimulationCheckout,
        showBackButton: true,
      ),
      body: SafeArea(
        child: quote.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (_, _) => Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Checkout could not be loaded. Your booking has not been changed.',
                  ),
                  TextButton.icon(
                    onPressed: () => ref.invalidate(
                      checkoutQuoteProvider(widget.booking.id),
                    ),
                    icon: const Icon(Icons.refresh),
                    label: Text(context.l10n.retry),
                  ),
                ],
              ),
            ),
          ),
          data: (data) => ListView(
            padding: const EdgeInsets.all(AppSpacing.md),
            children: [
              SahyanCard(
                backgroundColor: AppColors.softForest,
                padding: const EdgeInsets.all(16),
                child: const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Sandbox payment demonstration',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    SizedBox(height: 6),
                    Text(
                      'This checkout simulates payment and escrow states. No real money is transferred.',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              SahyanCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.l10n.fareBreakdown,
                      style: AppTypography.sectionHeader,
                    ),
                    const SizedBox(height: 12),
                    _row(context.l10n.baseContribution, data['baseFare']),
                    _row(context.l10n.platformSafetyFee, data['platformFee']),
                    _row(context.l10n.tollSplitContribution, data['tollSplit']),
                    if (data['isEstimatedToll'] == true)
                      const Text(
                        'Toll contribution is a route estimate.',
                        style: TextStyle(fontSize: 12),
                      ),
                    const Divider(),
                    _row(context.l10n.totalPayable, data['total'], bold: true),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Choose a method to simulate',
                style: AppTypography.sectionHeader,
              ),
              const SizedBox(height: 8),
              for (final method in const [
                ('upi', 'UPI Instant (GPay / PhonePe / Paytm)'),
                ('card', 'Credit / Debit Card'),
                ('netbanking', 'Net Banking'),
              ])
                ListTile(
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  selected: _selectedMethod == method.$1,
                  selectedTileColor: AppColors.softForest,
                  leading: Icon(
                    _selectedMethod == method.$1
                        ? Icons.radio_button_checked
                        : Icons.radio_button_off,
                  ),
                  title: Text(method.$2),
                  onTap: _isLoading
                      ? null
                      : () => setState(() => _selectedMethod = method.$1),
                ),
              if (_errorMessage != null)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Text(
                    _errorMessage!,
                    style: const TextStyle(color: AppColors.mutedRust),
                  ),
                ),
              const SizedBox(height: 16),
              SahyanButton(
                text:
                    '${context.l10n.authorizeAndHoldEscrow} (₹${(data['total'] as num).toStringAsFixed(0)})',
                isLoading: _isLoading,
                onPressed: _isLoading ? null : () => _processPayment(data),
                isFullWidth: true,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _row(String label, num value, {bool bold = false}) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(child: Text(label)),
        const SizedBox(width: 12),
        Text(
          '₹${value.toStringAsFixed(0)}',
          style: TextStyle(
            fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
            fontSize: bold ? 22 : 16,
          ),
        ),
      ],
    ),
  );
}
