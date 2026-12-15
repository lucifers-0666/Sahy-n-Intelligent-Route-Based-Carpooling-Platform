import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';

final reviewRepositoryProvider = Provider<ReviewRepository>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ReviewRepositoryImpl(apiClient: apiClient);
});

abstract class ReviewRepository {
  Future<Map<String, dynamic>> submitReview({
    required String bookingId,
    required int rating,
    required List<String> tags,
    String? comment,
  });

  Future<Map<String, dynamic>> getUserReviews(String userId);
}

class ReviewRepositoryImpl implements ReviewRepository {
  final ApiClient apiClient;

  ReviewRepositoryImpl({required this.apiClient});

  @override
  Future<Map<String, dynamic>> submitReview({
    required String bookingId,
    required int rating,
    required List<String> tags,
    String? comment,
  }) async {
    return await apiClient.post(
      '/reviews',
      body: {
        'bookingId': bookingId,
        'rating': rating,
        'tags': tags,
        'comment': comment ?? '',
      },
    );
  }

  @override
  Future<Map<String, dynamic>> getUserReviews(String userId) async {
    return await apiClient.get('/reviews/user/$userId');
  }
}
