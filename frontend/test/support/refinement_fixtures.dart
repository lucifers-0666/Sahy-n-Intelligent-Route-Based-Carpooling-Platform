import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/core/network/api_client.dart';
import 'package:sahyan/core/storage/secure_storage_service.dart';
import 'package:sahyan/core/localization/app_locale_provider.dart';
import 'package:sahyan/features/auth/data/auth_repository.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import 'package:sahyan/features/auth/presentation/screens/welcome_screen.dart';
import 'package:sahyan/features/auth/presentation/screens/login_screen.dart';
import 'package:sahyan/features/auth/presentation/screens/register_screen.dart';
import 'package:sahyan/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:sahyan/features/auth/presentation/screens/reset_password_screen.dart';
import 'package:sahyan/features/auth/presentation/screens/otp_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/profile_screen.dart';
import 'package:sahyan/shared/models/user_model.dart';
import 'package:sahyan/l10n/generated/app_localizations.dart';

// Academic fixtures only. No account requests or persistent storage are used.
class FixtureAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnsupportedError(
    'Network authentication is disabled in the UI fixture',
  );
}

class FixtureStorage implements SecureStorageService {
  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnsupportedError(
    'Persistent storage is disabled in the UI fixture',
  );
}

const academicUser = UserModel(
  id: 'academic-fixture-user',
  name: 'Academic Test Traveller',
  phone: '+919999999999',
  email: 'traveller@example.test',
  city: 'Ahmedabad',
  verificationStatus: UserVerificationStatus.verified,
  rating: 0,
  totalRides: 0,
);

class FixtureAuthNotifier extends AuthNotifier {
  final bool signedIn;
  FixtureAuthNotifier(this.signedIn)
    : super(
        repository: FixtureAuthRepository(),
        storageService: FixtureStorage(),
        apiClient: ApiClient(),
      );
  @override
  Future<void> checkAuthStatus() async {
    state = AuthState(
      status: signedIn ? AuthStatus.authenticated : AuthStatus.unauthenticated,
      user: signedIn ? academicUser : null,
      otpSentToPhone: '+919999999999',
    );
  }
}

class RefinementFixtureApp extends StatefulWidget {
  final String screen;
  final Locale locale;
  final double textScale;
  const RefinementFixtureApp({
    super.key,
    required this.screen,
    this.locale = const Locale('en'),
    this.textScale = 1,
  });
  @override
  State<RefinementFixtureApp> createState() => _RefinementFixtureAppState();
}

class _RefinementFixtureAppState extends State<RefinementFixtureApp> {
  late final GoRouter router = GoRouter(
    initialLocation: widget.screen,
    routes: [
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeScreen()),
      GoRoute(
        path: '/login',
        builder: (_, state) =>
            LoginScreen(initialMethod: state.uri.queryParameters['method']),
      ),
      GoRoute(path: '/register', builder: (_, _) => const RegisterScreen()),
      GoRoute(
        path: '/forgot-password',
        builder: (_, _) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: '/reset-password',
        builder: (_, _) => const ResetPasswordScreen(),
      ),
      GoRoute(path: '/otp', builder: (_, _) => const OtpScreen()),
      GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen()),
    ],
  );
  @override
  void dispose() {
    router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ProviderScope(
    overrides: [
      authProvider.overrideWith(
        (ref) => FixtureAuthNotifier(widget.screen == '/profile'),
      ),
      appLocaleProvider.overrideWith(
        (ref) => AppLocaleNotifier(null)..setLocale(widget.locale),
      ),
    ],
    child: MaterialApp.router(
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      locale: widget.locale,
      theme: AppTheme.light(widget.locale),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(
          context,
        ).copyWith(textScaler: TextScaler.linear(widget.textScale)),
        child: child!,
      ),
    ),
  );
}
