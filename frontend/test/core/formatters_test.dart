import 'package:flutter_test/flutter_test.dart';
import 'package:sahyan/core/utils/formatters.dart';

void main() {
  group('SahyanFormatters (Number & ID Chunking)', () {
    test('formatPhone chunks +91 and 10-digit numbers cleanly', () {
      expect(SahyanFormatters.formatPhone('+919876543210'), '+91 98765 43210');
      expect(SahyanFormatters.formatPhone('9876543210'), '98765 43210');
      expect(SahyanFormatters.formatPhone(''), '');
    });

    test('formatPin chunks 4-digit PINs (2+2) and 6-digit OTPs (3+3)', () {
      expect(SahyanFormatters.formatPin('4829'), '48 29');
      expect(SahyanFormatters.formatPin('123456'), '123 456');
    });

    test('formatVehicleReg chunks Indian vehicle plates consistently', () {
      expect(SahyanFormatters.formatVehicleReg('gj01ab1234'), 'GJ 01 AB 1234');
      expect(SahyanFormatters.formatVehicleReg('GJ 01 AB 1234'), 'GJ 01 AB 1234');
    });

    test('formatLicenceMasked masks and chunks licence numbers', () {
      expect(
        SahyanFormatters.formatLicenceMasked('GJ0120220012345'),
        'GJ01 •••• 2345',
      );
      expect(SahyanFormatters.formatLicenceMasked(''), 'Not submitted');
    });

    test('formatReferenceId chunks long IDs into 4-char groups', () {
      expect(
        SahyanFormatters.formatReferenceId('6b20c19c5d570003b8d008bc'),
        'B8D0 08BC',
      );
    });
  });
}
