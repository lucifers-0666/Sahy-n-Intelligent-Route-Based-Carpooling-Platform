import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import '../domain/notification_model.dart';

final notificationsRepositoryProvider = Provider<NotificationsRepository>((
  ref,
) {
  final apiClient = ref.watch(apiClientProvider);
  return NotificationsRepositoryImpl(apiClient: apiClient);
});

abstract class NotificationsRepository {
  Future<List<NotificationItem>> getNotifications({String? category});
  Future<void> markAsRead(String id);
  Future<void> markAllAsRead();
  Future<void> deleteNotification(String id);
}

class NotificationsRepositoryImpl implements NotificationsRepository {
  final ApiClient apiClient;

  NotificationsRepositoryImpl({required this.apiClient});

  @override
  Future<List<NotificationItem>> getNotifications({String? category}) async {
    try {
      final endpoint = category != null && category != 'all'
          ? '/notifications?category=$category'
          : '/notifications';

      final response = await apiClient.get(endpoint);
      if (response['success'] == true && response['data'] != null) {
        final list = response['data']['notifications'] as List? ?? [];
        return list
            .map(
              (item) => NotificationItem.fromJson(item as Map<String, dynamic>),
            )
            .toList();
      }
      return [];
    } catch (_) {
      rethrow;
    }
  }

  @override
  Future<void> markAsRead(String id) async {
    try {
      await apiClient.patch('/notifications/$id/read');
    } catch (_) {}
  }

  @override
  Future<void> markAllAsRead() async {
    try {
      await apiClient.patch('/notifications/read-all');
    } catch (_) {}
  }

  @override
  Future<void> deleteNotification(String id) async {
    try {
      await apiClient.delete('/notifications/$id');
    } catch (_) {}
  }
}
