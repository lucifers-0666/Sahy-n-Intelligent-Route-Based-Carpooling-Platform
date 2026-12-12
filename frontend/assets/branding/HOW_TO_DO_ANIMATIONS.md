# How to Do Animations — Sahyān

Rotate the two shapes together about the center of the 256-unit master (128,128). The identical shapes exchange positions after a half-turn, preserving the final silhouette.

## Motion specification

- 1600 ms loop: hold 352 ms, ease-in-out rotate 180 degrees over 896 ms, hold 352 ms.
- Solid colors; no glow, flicker, gradient or unnecessary movement.
- Start only for actual loading. Remove widget when operation ends. Do not artificially delay navigation.
- Respect reduced motion; show a static logo and meaningful loading status.

## Flutter

Import shared/widgets/sahyan_loading.dart using the appropriate relative/package import.
```dart
const SahyanLoading(size: 64)
```
On dark backgrounds pass color: Colors.white. Use the widget in existing loading branches, not on every screen. It owns and disposes its AnimationController and checks MediaQuery.disableAnimationsOf. Use status text or accessible progress indicators for long operations. Existing SahyanLogo progress API remains for splash compatibility; test existing transitions.

## Web/admin

Use sahyan_loading.svg as an image for browser-based loading previews, or use CSS rotation on the mark only. CSS animation must include prefers-reduced-motion; remove loader when loading ends. Do not rely on animated SVG support in flutter_svg.

## Illustrator workflow

Open the master SVG, preserve each parallelogram as a separate vector path, and group both about the master center. Illustrator is for vector editing; animate rotation in After Effects or application code. No native Illustrator/After Effects project is included.

## QA

Check animation at start, midpoint and end, reduced-motion mode, dark mode, navigation disposal, and real loading/error states. Update widget and golden tests for the new identity. Compilation/device testing remains outstanding.
