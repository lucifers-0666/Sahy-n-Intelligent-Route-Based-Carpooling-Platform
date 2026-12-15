import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../localization/app_locale_provider.dart';

/// Persists and exposes the user's application appearance preference
/// (`ThemeMode.light`, `ThemeMode.dark`, or `ThemeMode.system`).
class AppThemeModeNotifier extends StateNotifier<ThemeMode> {
  AppThemeModeNotifier(this._prefs) : super(_initial(_prefs));

  final SharedPreferences? _prefs;
  static const String storageKey = 'app_theme_mode';

  static ThemeMode _initial(SharedPreferences? prefs) {
    final saved = prefs?.getString(storageKey);
    return switch (saved) {
      'light' => ThemeMode.light,
      'dark' => ThemeMode.dark,
      'system' => ThemeMode.system,
      _ => ThemeMode.system,
    };
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    state = mode;
    final serialized = switch (mode) {
      ThemeMode.light => 'light',
      ThemeMode.dark => 'dark',
      ThemeMode.system => 'system',
    };
    await _prefs?.setString(storageKey, serialized);
  }
}

final appThemeModeProvider =
    StateNotifierProvider<AppThemeModeNotifier, ThemeMode>(
      (ref) => AppThemeModeNotifier(ref.watch(sharedPreferencesProvider)),
    );
