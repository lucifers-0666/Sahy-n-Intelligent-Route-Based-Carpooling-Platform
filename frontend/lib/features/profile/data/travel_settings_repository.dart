import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/presentation/auth_provider.dart';
import '../../../../core/network/api_client.dart';

final travelSettingsRepositoryProvider = Provider<TravelSettingsRepository>(
  (ref) => TravelSettingsRepository(ref.watch(apiClientProvider)),
);
final travelSettingsProvider = FutureProvider.autoDispose<Map<String, dynamic>>(
  (ref) async {
    if (ref.watch(authProvider).user == null) {
      throw StateError('Sign in to view account preferences');
    }
    return ref.watch(travelSettingsRepositoryProvider).load();
  },
);

class TravelSettingsRepository {
  final ApiClient api;
  TravelSettingsRepository(this.api);
  Future<Map<String, dynamic>> load() async {
    final response = await api.get('/users/travel-settings');
    if (response['success'] != true || response['data'] is! Map) {
      throw StateError('Account settings unavailable');
    }
    return Map<String, dynamic>.from(response['data']);
  }

  Future<void> save(String section, List<Map<String, dynamic>> items) async {
    final response = await api.put(
      '/users/travel-settings',
      body: {'section': section, 'items': items},
    );
    if (response['success'] != true) throw StateError('Changes were not saved');
  }
}
