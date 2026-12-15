import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../core/widgets/design_system.dart';
import '../../../auth/presentation/auth_provider.dart';
import '../../../trip/data/review_repository.dart';

final userReviewsProvider = FutureProvider.autoDispose
    .family<Map<String, dynamic>, String>((ref, id) {
      return ref.watch(reviewRepositoryProvider).getUserReviews(id);
    });

class ReviewsRatingsScreen extends ConsumerWidget {
  const ReviewsRatingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: const SahyanAppBar(
        title: 'Reviews & Ratings',
        showBackButton: true,
      ),
      body: user == null
          ? const Center(child: Text('Sign in to see your reviews.'))
          : ref
                .watch(userReviewsProvider(user.id))
                .when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (_, _) => Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('Reviews could not be loaded.'),
                        TextButton(
                          onPressed: () =>
                              ref.invalidate(userReviewsProvider(user.id)),
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                  data: (response) {
                    final data =
                        response['data'] as Map<String, dynamic>? ?? {};
                    final reviews = (data['reviews'] as List? ?? [])
                        .whereType<Map<String, dynamic>>()
                        .toList();
                    final average = reviews.isEmpty
                        ? 0.0
                        : reviews.fold<double>(
                                0,
                                (sum, r) =>
                                    sum +
                                    ((r['rating'] as num?)?.toDouble() ?? 0),
                              ) /
                              reviews.length;
                    return RefreshIndicator(
                      onRefresh: () async {
                        ref.invalidate(userReviewsProvider(user.id));
                        await ref.read(userReviewsProvider(user.id).future);
                      },
                      child: ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.all(20),
                        children: [
                          Text(
                            reviews.isEmpty
                                ? 'Not rated'
                                : average.toStringAsFixed(1),
                            style: Theme.of(context).textTheme.headlineLarge,
                          ),
                          Text('${reviews.length} reviews'),
                          const SizedBox(height: 24),
                          if (reviews.isEmpty)
                            const SahyanEmptyState(
                              title: 'No reviews yet',
                              description:
                                  'Feedback from your journeys will appear here.',
                              icon: Icons.rate_review_outlined,
                            ),
                          for (final review in reviews) ...[
                            ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.person_outline),
                              title: Text(
                                (review['reviewer'] as Map?)?['name']
                                        ?.toString() ??
                                    'Traveller',
                              ),
                              subtitle: Text(
                                [
                                  if (DateTime.tryParse(
                                        review['createdAt']?.toString() ?? '',
                                      )
                                      case final DateTime date)
                                    DateFormat.yMMMd().format(date.toLocal()),
                                  if ((review['comment']?.toString() ?? '')
                                      .isNotEmpty)
                                    review['comment'].toString(),
                                ].join('\n'),
                              ),
                              trailing: Semantics(
                                label: '${review['rating']} out of 5 stars',
                                child: Text('${review['rating']} / 5'),
                              ),
                            ),
                            const Divider(),
                          ],
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
