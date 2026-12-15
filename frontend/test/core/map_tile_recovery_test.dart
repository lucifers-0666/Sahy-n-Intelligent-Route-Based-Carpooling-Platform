import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:sahyan/core/services/map_provider_config.dart';
import 'package:sahyan/core/services/sahyan_tile_provider.dart';
import 'package:sahyan/shared/widgets/sahyan_map_tiles.dart';

class _MemoryTiles extends TileProvider {
  @override
  ImageProvider getImage(
    TileCoordinates coordinates,
    TileLayer options,
  ) => MemoryImage(
    base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    ),
  );
}

void main() {
  test('Maps use the maintained network tile transport', () async {
    final provider = SahyanTileProvider.create();
    expect(provider, isA<NetworkTileProvider>());
    expect(provider.headers['User-Agent'], SahyanTileProvider.defaultUserAgent);
    provider.dispose();
  });

  testWidgets(
    'Tile errors expose retry, replace the failed layer, and recover',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: FlutterMap(
              options: const MapOptions(
                initialCenter: LatLng(23.0225, 72.5714),
                initialZoom: 8,
              ),
              children: [
                SahyanMapTiles(
                  config: MapProviderConfig.activeConfig,
                  tileProviderFactory: _MemoryTiles.new,
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final first = tester.widget<TileLayer>(find.byType(TileLayer));
      final tile = TileImage(
        vsync: const TestVSync(),
        coordinates: const TileCoordinates(0, 0, 0),
        imageProvider: const AssetImage('unused'),
        onLoadComplete: (_) {},
        onLoadError: (_, _, _) {},
        tileDisplay: const TileDisplay.instantaneous(),
        errorImage: null,
        cancelLoading: Completer<void>(),
      )..loadFinishedAt = DateTime.now();
      first.errorTileCallback!(tile, Exception('offline'), StackTrace.current);
      await tester.pump();
      await tester.pump();
      expect(find.text('Retry'), findsOneWidget);
      expect(
        find.textContaining('Ride results are still available'),
        findsOneWidget,
      );
      await tester.tap(find.text('Retry'));
      await tester.pump();
      final replacement = tester.widget<TileLayer>(find.byType(TileLayer));
      replacement.tileBuilder!(
        tester.element(find.byType(TileLayer)),
        const SizedBox(),
        tile,
      );
      await tester.pump();
      await tester.pump();
      expect(
        tester.widget<TileLayer>(find.byType(TileLayer)).key,
        isNot(first.key),
      );
      expect(find.text('Retry'), findsNothing);
      tile.dispose();
      await tester.pumpWidget(const SizedBox());
    },
  );
}
