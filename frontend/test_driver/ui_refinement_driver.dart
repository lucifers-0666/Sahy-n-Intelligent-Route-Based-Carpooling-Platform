import 'dart:io';
import 'dart:convert';
import 'package:integration_test/integration_test_driver_extended.dart';

Future<void> main() async {
  await integrationDriver(
    responseDataCallback: (data) async {
      final captures = data?['appCaptures'];
      if (captures is! List) return;
      for (final capture in captures) {
        final name = capture['name'] as String;
        if (!RegExp(r'^phone_[a-z_]+$').hasMatch(name)) {
          throw FormatException('Invalid capture name');
        }
        final file = File('../screenshots/refinement/$name.png');
        await file.parent.create(recursive: true);
        await file.writeAsBytes(base64Decode(capture['pngBase64'] as String));
      }
      stdout.writeln('Saved ${captures.length} app-only phone screenshots.');
    },
    onScreenshot: (name, bytes, [args]) async {
      final file = File('../screenshots/refinement/$name.png');
      await file.parent.create(recursive: true);
      await file.writeAsBytes(bytes);
      return true;
    },
  );
}
