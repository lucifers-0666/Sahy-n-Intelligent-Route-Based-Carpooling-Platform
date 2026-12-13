import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Decorative brand loader; display only during an actual loading operation.
class SahyanLoading extends StatefulWidget {
  const SahyanLoading({super.key, this.size = 64, this.color = const Color(0xFF0B5D4B)});
  final double size;
  final Color color;
  @override
  State<SahyanLoading> createState() => _SahyanLoadingState();
}
class _SahyanLoadingState extends State<SahyanLoading> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600));
  late final Animation<double> _turns = TweenSequence<double>([
    TweenSequenceItem(tween: ConstantTween(0.0), weight: 22),
    TweenSequenceItem(tween: Tween(begin: 0.0, end: 0.5).chain(CurveTween(curve: Curves.easeInOut)), weight: 56),
    TweenSequenceItem(tween: ConstantTween(0.5), weight: 22),
  ]).animate(_controller);
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) { _controller.stop(); _controller.value = 0; }
    else if (!_controller.isAnimating) { _controller.repeat(); }
  }
  @override
  void dispose() { _controller.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => Semantics(label: 'Loading', child: RotationTransition(turns: _turns, child: SizedBox.square(dimension: widget.size, child: SvgPicture.asset('assets/branding/sahyan_symbol_primary.svg', colorFilter: ColorFilter.mode(widget.color, BlendMode.srcIn), fit: BoxFit.contain))));
}
