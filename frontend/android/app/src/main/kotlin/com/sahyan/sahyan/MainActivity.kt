package com.sahyan.sahyan

import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.android.RenderMode
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    override fun getRenderMode(): RenderMode = RenderMode.texture
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "sahyan/device_actions")
            .setMethodCallHandler { call, result ->
                try {
                    when (call.method) {
                        "dial" -> {
                            val phone = call.argument<String>("phone") ?: ""
                            if (!phone.matches(Regex("^[+0-9 -]{3,24}$"))) { result.error("invalid", "Phone number unavailable", null) }
                            else { startActivity(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", phone, null))); result.success(true) }
                        }
                        "email" -> {
                            val email = call.argument<String>("email") ?: ""
                            if (!email.matches(Regex("^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+$"))) { result.error("invalid", "Email unavailable", null) }
                            else { startActivity(Intent(Intent.ACTION_SENDTO, Uri.fromParts("mailto", email, null))); result.success(true) }
                        }
                        "share" -> {
                            val text = call.argument<String>("text") ?: ""
                            if (text.length > 1000000) { result.error("invalid", "Content is too large to share", null) }
                            else { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }, "Share from Sahyan")); result.success(true) }
                        }
                        else -> result.notImplemented()
                    }
                } catch (_: Exception) { result.error("unavailable", "No application can handle this action", null) }
            }
    }
}
