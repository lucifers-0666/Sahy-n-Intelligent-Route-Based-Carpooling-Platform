import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/messaging_repository.dart';
import '../../domain/messaging_model.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';

class MessagingState {
  final List<Conversation> conversations;
  final Map<String, List<ChatMessage>> messages;
  final String searchQuery;
  final bool isLoading;
  final bool isSending;
  final String? errorMessage;
  const MessagingState({
    this.conversations = const [],
    this.messages = const {},
    this.searchQuery = '',
    this.isLoading = false,
    this.isSending = false,
    this.errorMessage,
  });
  List<Conversation> get filteredConversations {
    final q = searchQuery.trim().toLowerCase();
    return conversations
        .where(
          (c) =>
              q.isEmpty ||
              c.participantName.toLowerCase().contains(q) ||
              c.routeSummary.toLowerCase().contains(q) ||
              c.lastMessage.toLowerCase().contains(q),
        )
        .toList();
  }

  int get totalUnread => conversations.fold(0, (sum, c) => sum + c.unreadCount);
  MessagingState copyWith({
    List<Conversation>? conversations,
    Map<String, List<ChatMessage>>? messages,
    String? searchQuery,
    bool? isLoading,
    bool? isSending,
    String? errorMessage,
  }) => MessagingState(
    conversations: conversations ?? this.conversations,
    messages: messages ?? this.messages,
    searchQuery: searchQuery ?? this.searchQuery,
    isLoading: isLoading ?? this.isLoading,
    isSending: isSending ?? this.isSending,
    errorMessage: errorMessage,
  );
}

class MessagingNotifier extends StateNotifier<MessagingState> {
  final MessagingRepository? repository;
  final String? currentUserId;
  MessagingNotifier({
    this.repository,
    this.currentUserId,
    List<Conversation> initialConversations = const [],
    Map<String, List<ChatMessage>> initialMessages = const {},
  }) : super(
         MessagingState(
           conversations: initialConversations,
           messages: initialMessages,
         ),
       ) {
    if (repository != null) fetchConversations();
  }
  Future<void> fetchConversations() async {
    if (repository == null) return;
    state = state.copyWith(isLoading: true);
    try {
      final conversations = await repository!.getConversations();
      if (mounted) {
        state = state.copyWith(conversations: conversations, isLoading: false);
      }
    } catch (_) {
      if (mounted) {
        state = state.copyWith(
          isLoading: false,
          errorMessage:
              'Messages could not be loaded. Check your connection and retry.',
        );
      }
    }
  }

  Future<void> loadMessages(String bookingId) async {
    if (repository == null) return;
    state = state.copyWith(isLoading: true);
    try {
      final messages = await repository!.getMessages(
        bookingId,
        currentUserId: currentUserId,
      );
      if (mounted) {
        state = state.copyWith(
          messages: {...state.messages, bookingId: messages},
          isLoading: false,
        );
        markAsRead(bookingId);
      }
    } catch (_) {
      if (mounted) {
        state = state.copyWith(
          isLoading: false,
          errorMessage:
              'This conversation could not be loaded. Retry when connected.',
        );
      }
    }
  }

  void setSearchQuery(String query) =>
      state = state.copyWith(searchQuery: query);
  void markAsRead(String id) => state = state.copyWith(
    conversations: state.conversations
        .map(
          (c) =>
              c.id == id || c.bookingId == id ? c.copyWith(unreadCount: 0) : c,
        )
        .toList(),
  );
  Future<bool> sendMessage(String id, String text) async {
    if (text.trim().isEmpty || state.isSending) return false;
    state = state.copyWith(isSending: true);
    try {
      if (repository == null) throw StateError('Messaging service unavailable');
      final message = await repository!.sendMessage(
        bookingId: id,
        text: text.trim(),
        currentUserId: currentUserId,
      );
      if (!mounted) return false;
      final existing = state.messages[id] ?? const <ChatMessage>[];
      state = state.copyWith(
        isSending: false,
        messages: {
          ...state.messages,
          id: [...existing.where((m) => m.id != message.id), message],
        },
        conversations: state.conversations
            .map(
              (c) => c.id == id || c.bookingId == id
                  ? c.copyWith(
                      lastMessage: message.text,
                      lastMessageTime: message.timestamp,
                    )
                  : c,
            )
            .toList(),
      );
      return true;
    } catch (_) {
      if (mounted) {
        state = state.copyWith(
          isSending: false,
          errorMessage:
              'Message not sent. Your draft is kept; retry when connected.',
        );
      }
      return false;
    }
  }
}

final messagingProvider =
    StateNotifierProvider<MessagingNotifier, MessagingState>((ref) {
      final user = ref.watch(authProvider).user;
      return MessagingNotifier(
        repository: user == null
            ? null
            : ref.watch(messagingRepositoryProvider),
        currentUserId: user?.id,
      );
    });
