import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import '../../core/services/map_provider_config.dart';
import '../../core/services/sahyan_tile_provider.dart';

/// Tile transport and recovery shared by route previews and expanded maps.
class SahyanMapTiles extends StatefulWidget {
  final MapTileConfig config;
  final TileProvider Function()? tileProviderFactory;
  const SahyanMapTiles({
    super.key,
    required this.config,
    this.tileProviderFactory,
  });

  @override
  State<SahyanMapTiles> createState() => _SahyanMapTilesState();
}

class _SahyanMapTilesState extends State<SahyanMapTiles> {
  bool _loading = true;
  bool _failed = false;
  int _attempt = 0;
  Timer? _timeout;

  @override
  void initState() {
    super.initState();
    _startTimeout();
  }

  @override
  void dispose() {
    _timeout?.cancel();
    super.dispose();
  }

  @override
  void didUpdateWidget(SahyanMapTiles oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.config.type != widget.config.type ||
        oldWidget.config.urlTemplate != widget.config.urlTemplate) {
      _attempt++;
      _loading = true;
      _failed = false;
      _startTimeout();
    }
  }

  void _startTimeout() {
    _timeout?.cancel();
    _timeout = Timer(const Duration(seconds: 15), () {
      if (mounted && _loading) {
        setState(() {
          _loading = false;
          _failed = true;
        });
      }
    });
  }

  void _report(bool failed, int attempt) {
    if (attempt != _attempt || (!_loading && (!failed || _failed))) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || attempt != _attempt) return;
      if (_loading || (failed && !_failed)) {
        _timeout?.cancel();
        setState(() {
          _loading = false;
          _failed = failed || _failed;
        });
      }
    });
  }

  void _retry() {
    setState(() {
      _attempt++;
      _loading = true;
      _failed = false;
    });
    _startTimeout();
  }

  @override
  Widget build(BuildContext context) {
    final config = widget.config;
    final attempt = _attempt;
    return Stack(
      fit: StackFit.expand,
      children: [
        TileLayer(
          key: ValueKey('${config.type.name}_${config.urlTemplate}_$attempt'),
          urlTemplate: config.urlTemplate,
          fallbackUrl: config.fallbackUrl,
          subdomains: config.subdomains,
          userAgentPackageName: config.userAgentPackageName,
          maxZoom: config.maxZoom.toDouble(),
          tileDisplay: MediaQuery.disableAnimationsOf(context)
              ? const TileDisplay.instantaneous()
              : const TileDisplay.fadeIn(),
          tileProvider:
              widget.tileProviderFactory?.call() ?? SahyanTileProvider.create(),
          tileBuilder: (context, tileWidget, tile) {
            if (tile.loadFinishedAt != null) {
              _report(tile.loadError, attempt);
            }
            return tileWidget;
          },
          errorTileCallback: (tile, error, stackTrace) =>
              _report(true, attempt),
        ),
        if (_loading || _failed)
          Positioned(
            left: 12,
            right: 12,
            top: 64,
            child: Material(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 4,
                ),
                child: Row(
                  children: [
                    if (_loading)
                      const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    else
                      const Icon(Icons.map_outlined),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _loading
                            ? 'Loading map…'
                            : 'Map tiles could not load. Ride results are still available.',
                      ),
                    ),
                    if (_failed)
                      TextButton(onPressed: _retry, child: const Text('Retry')),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}
