import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final deviceActionsProvider = Provider<DeviceActions>((ref) => DeviceActions());

class DeviceActions {
  static const channel = MethodChannel('sahyan/device_actions');
  Future<bool> dial(String phone) async {
    if (!RegExp(r'^\+?[0-9 -]{3,24}$').hasMatch(phone)) return false;
    try {
      return await channel.invokeMethod<bool>('dial', {'phone': phone}) == true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> email(String email) async {
    try {
      return await channel.invokeMethod<bool>('email', {'email': email}) ==
          true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> share(String text) async {
    try {
      return await channel.invokeMethod<bool>('share', {'text': text}) == true;
    } catch (_) {
      return false;
    }
  }
}
