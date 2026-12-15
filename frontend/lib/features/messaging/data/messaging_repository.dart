import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import '../domain/messaging_model.dart';

final messagingRepositoryProvider = Provider<MessagingRepository>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return MessagingRepositoryImpl(apiClient: apiClient);
});

abstract class MessagingRepository {
  Future<List<Conversation>> getConversations();
  Future<List<ChatMessage>> getMessages(
    String bookingId, {
    String? currentUserId,
  });
  Future<ChatMessage> sendMessage({
    required String bookingId,
    required String text,
    String? currentUserId,
  });
}

class MessagingRepositoryImpl implements MessagingRepository {
  final ApiClient apiClient;
  MessagingRepositoryImpl({required this.apiClient});
  @override
  Future<List<Conversation>> getConversations() async {
    final response = await apiClient.get('/messages');
    if (response['success'] != true || response['data'] is! List) {
      throw ApiException('Conversations unavailable');
    }
    return (response['data'] as List)
        .map((item) => Conversation.fromJson(Map<String, dynamic>.from(item)))
        .toList();
  }

  @override
  Future<List<ChatMessage>> getMessages(
    String bookingId, {
    String? currentUserId,
  }) async {
    final response = await apiClient.get('/messages/$bookingId');
    if (response['success'] != true || response['data'] is! List) {
      throw ApiException('Messages unavailable');
    }
    return (response['data'] as List)
        .map(
          (item) => ChatMessage.fromJson(
            Map<String, dynamic>.from(item),
            currentUserId: currentUserId,
          ),
        )
        .toList();
  }

  @override
  Future<ChatMessage> sendMessage({
    required String bookingId,
    required String text,
    String? currentUserId,
  }) async {
    final response = await apiClient.post(
      '/messages',
      body: {'bookingId': bookingId, 'text': text},
    );
    if (response['success'] != true || response['data'] is! Map) {
      throw ApiException('Message not sent');
    }
    return ChatMessage.fromJson(
      Map<String, dynamic>.from(response['data']),
      currentUserId: currentUserId,
    );
  }
}
