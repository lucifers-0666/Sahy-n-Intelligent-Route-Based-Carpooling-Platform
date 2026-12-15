import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/widgets/design_system.dart';
import '../../data/travel_settings_repository.dart';

class TravelSettingsScreen extends ConsumerStatefulWidget {
  final bool paymentMethods;
  const TravelSettingsScreen({super.key, this.paymentMethods = false});
  @override
  ConsumerState<TravelSettingsScreen> createState() =>
      _TravelSettingsScreenState();
}

class _TravelSettingsScreenState extends ConsumerState<TravelSettingsScreen> {
  bool _saving = false;
  String? _error;
  String get _section =>
      widget.paymentMethods ? 'paymentMethods' : 'savedPlaces';
  Future<bool> _save(List<Map<String, dynamic>> items) async {
    if (_saving) return false;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(travelSettingsRepositoryProvider).save(_section, items);
      ref.invalidate(travelSettingsProvider);
      return true;
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'Changes were not saved. Your existing preferences are unchanged. Retry when connected.',
        );
      }
      return false;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _add(List<Map<String, dynamic>> items) async {
    final label = TextEditingController();
    final address = TextEditingController();
    final landmark = TextEditingController();
    final form = GlobalKey<FormState>();
    try {
      final result = await showDialog<Map<String, dynamic>>(
        context: context,
        builder: (dialogContext) {
          return AlertDialog(
            title: Text(
              widget.paymentMethods ? 'Add UPI address' : 'Add saved place',
            ),
            content: SingleChildScrollView(
              child: Form(
                key: form,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (!widget.paymentMethods)
                      TextFormField(
                        controller: label,
                        maxLength: 50,
                        decoration: const InputDecoration(
                          labelText: 'Place label',
                        ),
                        validator: (v) => v == null || v.trim().isEmpty
                            ? 'Enter a label'
                            : null,
                      ),
                    TextFormField(
                      controller: address,
                      maxLength: widget.paymentMethods ? 194 : 500,
                      decoration: InputDecoration(
                        labelText: widget.paymentMethods
                            ? 'UPI address'
                            : 'Address',
                      ),
                      validator: (v) => widget.paymentMethods
                          ? (RegExp(
                                  r'^[a-zA-Z0-9._-]{2,128}@[a-zA-Z0-9.-]{2,64}$',
                                ).hasMatch(v?.trim() ?? '')
                                ? null
                                : 'Enter a valid UPI address')
                          : (v == null || v.trim().isEmpty
                                ? 'Enter an address'
                                : null),
                    ),
                    if (!widget.paymentMethods)
                      TextFormField(
                        controller: landmark,
                        maxLength: 200,
                        decoration: const InputDecoration(
                          labelText: 'Landmark (optional)',
                        ),
                      ),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () {
                  if (!form.currentState!.validate()) return;
                  Navigator.of(dialogContext).pop(<String, dynamic>{
                    'id': 'item-${DateTime.now().microsecondsSinceEpoch}',
                    if (widget.paymentMethods) ...{
                      'title': 'UPI address',
                      'handle': address.text.trim(),
                      'isDefault': items.isEmpty,
                    } else ...{
                      'label': label.text.trim(),
                      'address': address.text.trim(),
                      'landmark': landmark.text.trim(),
                    },
                  });
                },
                child: const Text('Save'),
              ),
            ],
          );
        },
      );
      if (result != null && mounted) await _save([...items, result]);
    } finally {
      label.dispose();
      address.dispose();
      landmark.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(travelSettingsProvider);
    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: SahyanAppBar(
        title: widget.paymentMethods ? 'Payment Methods' : 'Saved Places',
        showBackButton: true,
      ),
      body: SafeArea(
        child: settings.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (_, _) => Center(
            child: TextButton.icon(
              onPressed: () => ref.invalidate(travelSettingsProvider),
              icon: const Icon(Icons.refresh),
              label: const Text(
                'Account settings unavailable. Sign in or retry.',
              ),
            ),
          ),
          data: (data) {
            final items = ((data[_section] as List?) ?? [])
                .map((e) => Map<String, dynamic>.from(e))
                .toList();
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                SahyanCard(
                  padding: const EdgeInsets.all(16),
                  backgroundColor: AppColors.softForest,
                  child: Text(
                    widget.paymentMethods
                        ? 'Save preferred UPI addresses to your account. This does not link a payment gateway, verify the address, or enable automatic payouts.'
                        : 'Save addresses to your account for reference. Changes sync when you are connected.',
                  ),
                ),
                const SizedBox(height: 16),
                if (_saving) const LinearProgressIndicator(),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      _error!,
                      style: const TextStyle(color: AppColors.mutedRust),
                    ),
                  ),
                if (items.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      widget.paymentMethods
                          ? 'No saved payment addresses.'
                          : 'No saved places.',
                    ),
                  ),
                for (final item in items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: SahyanCard(
                      padding: EdgeInsets.zero,
                      child: ListTile(
                        leading: Icon(
                          widget.paymentMethods
                              ? Icons.account_balance_wallet_outlined
                              : Icons.place_outlined,
                        ),
                        title: Text(
                          (widget.paymentMethods
                                      ? item['handle']
                                      : item['label'])
                                  ?.toString() ??
                              '',
                        ),
                        subtitle: Text(
                          widget.paymentMethods
                              ? (item['isDefault'] == true
                                    ? 'Preferred address · Not gateway verified'
                                    : 'Tap to make preferred')
                              : [item['address'], item['landmark']]
                                    .where(
                                      (e) =>
                                          e != null && e.toString().isNotEmpty,
                                    )
                                    .join(' · '),
                        ),
                        onTap: !widget.paymentMethods || _saving
                            ? null
                            : () => _save(
                                items
                                    .map(
                                      (e) => {
                                        ...e,
                                        'isDefault': e['id'] == item['id'],
                                      },
                                    )
                                    .toList(),
                              ),
                        trailing: IconButton(
                          tooltip: 'Remove',
                          icon: const Icon(Icons.delete_outline),
                          onPressed: _saving
                              ? null
                              : () async {
                                  final confirmed = await showDialog<bool>(
                                    context: context,
                                    builder: (c) => AlertDialog(
                                      title: const Text('Remove saved item?'),
                                      actions: [
                                        TextButton(
                                          onPressed: () =>
                                              Navigator.pop(c, false),
                                          child: const Text('Keep'),
                                        ),
                                        TextButton(
                                          onPressed: () =>
                                              Navigator.pop(c, true),
                                          child: const Text('Remove'),
                                        ),
                                      ],
                                    ),
                                  );
                                  if (confirmed == true && mounted) {
                                    await _save(
                                      items
                                          .where((e) => e['id'] != item['id'])
                                          .toList(),
                                    );
                                  }
                                },
                        ),
                      ),
                    ),
                  ),
                const SizedBox(height: 12),
                SahyanButton(
                  text: widget.paymentMethods
                      ? 'Add UPI address'
                      : 'Add saved place',
                  icon: Icons.add,
                  isLoading: _saving,
                  onPressed: _saving || items.length >= 20
                      ? null
                      : () => _add(items),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
