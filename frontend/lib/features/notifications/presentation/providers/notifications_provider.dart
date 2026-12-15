import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/notifications_repository.dart';
import '../../domain/notification_model.dart';

class NotificationsState {
  final List<NotificationItem> items;
  final String activeFilter; // 'all', 'booking', 'ride', 'safety'
  final bool isLoading;
  final String? errorMessage;

  const NotificationsState({
    required this.items,
    this.activeFilter = 'all',
    this.isLoading = false,
    this.errorMessage,
  });

  List<NotificationItem> get filteredItems {
    if (activeFilter == 'all') return items;
    return items.where((n) => n.category == activeFilter).toList();
  }

  int get unreadCount => items.where((n) => !n.isRead).length;

  NotificationsState copyWith({
    List<NotificationItem>? items,
    String? activeFilter,
    bool? isLoading,
    String? errorMessage,
  }) {
    return NotificationsState(
      items: items ?? this.items,
      activeFilter: activeFilter ?? this.activeFilter,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
    );
  }
}

class NotificationsNotifier extends StateNotifier<NotificationsState> {
  final NotificationsRepository? repository;

  NotificationsNotifier({
    this.repository,
    List<NotificationItem> initialItems = const [],
  }) : super(NotificationsState(items: initialItems)) {
    if (repository != null) {
      fetchNotifications();
    }
  }

  int _fetchRequest = 0;
  Future<void> fetchNotifications() async {
    if (repository == null) return;
    final request = ++_fetchRequest;
    state = state.copyWith(isLoading: true);
    try {
      final notifs = await repository!.getNotifications(
        category: state.activeFilter,
      );
      if (mounted && request == _fetchRequest) {
        state = state.copyWith(items: notifs, isLoading: false);
      }
    } catch (_) {
      if (mounted && request == _fetchRequest) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: 'Notifications could not be loaded.',
        );
      }
    }
  }

  void setFilter(String filter) {
    state = state.copyWith(activeFilter: filter);
    fetchNotifications();
  }

  Future<void> markAsRead(String id) async {
    final updated = state.items.map((n) {
      if (n.id == id) {
        return n.copyWith(isRead: true);
      }
      return n;
    }).toList();
    state = state.copyWith(items: updated);

    if (repository != null) {
      try {
        await repository!.markAsRead(id);
      } catch (_) {}
    }
  }

  Future<void> markAllAsRead() async {
    final updated = state.items.map((n) => n.copyWith(isRead: true)).toList();
    state = state.copyWith(items: updated);

    if (repository != null) {
      try {
        await repository!.markAllAsRead();
      } catch (_) {}
    }
  }

  Future<void> dismissNotification(String id) async {
    final updated = state.items.where((n) => n.id != id).toList();
    state = state.copyWith(items: updated);

    if (repository != null) {
      try {
        await repository!.deleteNotification(id);
      } catch (_) {}
    }
  }

  void clearAll() {
    state = state.copyWith(items: []);
  }
}

final notificationsProvider =
    StateNotifierProvider<NotificationsNotifier, NotificationsState>((ref) {
      final repo = ref.watch(notificationsRepositoryProvider);
      return NotificationsNotifier(repository: repo);
    });
