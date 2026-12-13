# How to Use the Sahyān Logo

Use the same approved two-parallelogram mark everywhere. Keep the original aspect ratio. Do not add gradients or shadows.

| Context | Asset |
| --- | --- |
| Mobile or admin header | sahyan_horizontal_primary.svg |
| Dark header | sahyan_horizontal_white.svg |
| Compact navigation | sahyan_symbol_primary.svg |
| Legacy SVG references | sahyan_symbol.svg / sahyan_logo_primary.svg (updated in place) |
| Launcher master | sahyan_app_icon.svg |
| Browser favicon | frontend/web/favicon.svg |

Flutter: existing SahyanLogo public constructors remain available. For direct SVG use:
```dart
SvgPicture.asset('assets/branding/sahyan_horizontal_primary.svg', width: 160, fit: BoxFit.contain)
```
Use flutter_svg already declared in pubspec.yaml. For admin web use an img element with alt="Sahyān" and proportional sizing; copy SVG to the admin public asset directory when separate from Flutter web.

## Raster export and launcher migration

Export the opaque square icon from sahyan_app_icon.svg at 512 and 1024 px for listings; export transparent symbols and horizontal logos as required at 1x, 2x and 3x. Export a separate white foreground on a transparent 108-unit square, keeping critical artwork within the central 66-unit safe region. Do not bake rounded corners into adaptive icon layers. The Android vector and adaptive XML in this branch already use the new mark without double inset. Existing launcher PNGs and iOS asset catalog files are not replaced by SVG updates alone. Regenerate those before release. If using flutter_launcher_icons, first update assets/branding/sahyan_app_icon.png and sahyan_adaptive_foreground.png; check generated XML for unintended padding.

## Verification checklist

- Audit all admin and mobile branding references; remove superseded raster copies only after replacing references.
- Verify 16, 24, 32, 48, 64 px visibility and Android masks.
- Check iOS and Android launchers, splash, login, user/driver/admin panels and browser favicon.
- Run flutter pub get, flutter analyze, flutter test, flutter build apk --debug and flutter build web; build iOS on macOS.
- Check trademark similarity before public release.
