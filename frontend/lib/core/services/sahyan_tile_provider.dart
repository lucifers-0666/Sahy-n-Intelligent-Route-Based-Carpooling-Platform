import 'package:flutter/foundation.dart';
import 'package:flutter_map/flutter_map.dart';

/// Shared tile transport. Browsers manage their own User-Agent header.
class SahyanTileProvider {
  static const String defaultUserAgent =
      'SahyanApp/1.0 (com.sahyan.sahyan; contact@sahyan.app)';

  static TileProvider create({
    Map<String, String>? headers,
    bool silenceExceptions = false,
  }) {
    return NetworkTileProvider(
      headers: {if (!kIsWeb) 'User-Agent': defaultUserAgent, ...?headers},
      silenceExceptions: silenceExceptions,
    );
  }
}
