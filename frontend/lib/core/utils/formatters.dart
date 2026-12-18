/// Pure formatting helpers for chunking long numbers and identifiers so users
/// can scan phone numbers, PINs, OTPs, vehicle registrations, and references easily.
class SahyanFormatters {
  SahyanFormatters._();

  /// Groups Indian (+91) or 10-digit phone numbers into readable chunks:
  /// `+919876543210` -> `+91 98765 43210`
  /// `9876543210`    -> `98765 43210`
  static String formatPhone(String raw) {
    final cleaned = raw.replaceAll(RegExp(r'[\s\-()]'), '').trim();
    if (cleaned.isEmpty) return '';
    if (cleaned.startsWith('+91') && cleaned.length == 13) {
      final numPart = cleaned.substring(3);
      return '+91 ${numPart.substring(0, 5)} ${numPart.substring(5)}';
    }
    if (cleaned.length == 10 && RegExp(r'^\d{10}$').hasMatch(cleaned)) {
      return '${cleaned.substring(0, 5)} ${cleaned.substring(5)}';
    }
    if (cleaned.startsWith('+') && cleaned.length > 6) {
      final cc = cleaned.substring(0, 3);
      final rest = cleaned.substring(3);
      return '$cc ${_chunkDigits(rest, 5)}';
    }
    return _chunkDigits(cleaned, 4);
  }

  /// Groups 4-digit boarding PINs (`4829` -> `48 29`) and 6-digit OTPs
  /// (`123456` -> `123 456`) for fast visual verification.
  static String formatPin(String raw) {
    final cleaned = raw.replaceAll(RegExp(r'\s+'), '').trim();
    if (cleaned.length == 4) {
      return '${cleaned.substring(0, 2)} ${cleaned.substring(2)}';
    }
    if (cleaned.length == 6) {
      return '${cleaned.substring(0, 3)} ${cleaned.substring(3)}';
    }
    return _chunkDigits(cleaned, 3);
  }

  /// Formats Indian vehicle registration numbers into standard visual groups:
  /// `GJ01AB1234` -> `GJ 01 AB 1234`
  static String formatVehicleReg(String raw) {
    final cleaned = raw.replaceAll(RegExp(r'[\s\-]'), '').toUpperCase().trim();
    final match = RegExp(r'^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$').firstMatch(cleaned);
    if (match != null) {
      return '${match.group(1)} ${match.group(2)} ${match.group(3)} ${match.group(4)}';
    }
    return _chunkDigits(cleaned, 4);
  }

  /// Masks and chunks driving licence numbers:
  /// `GJ0120220012345` -> `GJ01 •••• 2345`
  static String formatLicenceMasked(String raw) {
    final cleaned = raw.replaceAll(RegExp(r'\s+'), '').trim();
    if (cleaned.isEmpty) return 'Not submitted';
    if (cleaned.length <= 6) {
      return '•••• ${cleaned.substring(cleaned.length > 2 ? cleaned.length - 2 : 0)}';
    }
    return '${cleaned.substring(0, 4)} •••• ${cleaned.substring(cleaned.length - 4)}';
  }

  /// Chunks a long reference or booking ID (or its tail) into 4-character groups.
  static String formatReferenceId(String raw) {
    final cleaned = raw.replaceAll(RegExp(r'\s+'), '').toUpperCase().trim();
    if (cleaned.length <= 4) return cleaned;
    final tail = cleaned.length > 8 ? cleaned.substring(cleaned.length - 8) : cleaned;
    return _chunkDigits(tail, 4);
  }

  static String _chunkDigits(String input, int size) {
    if (input.length <= size) return input;
    final buffer = StringBuffer();
    for (var i = 0; i < input.length; i++) {
      if (i > 0 && i % size == 0) buffer.write(' ');
      buffer.write(input[i]);
    }
    return buffer.toString();
  }
}
