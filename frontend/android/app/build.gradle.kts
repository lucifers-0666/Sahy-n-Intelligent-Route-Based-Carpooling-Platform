import java.io.File
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

android {
    namespace = "com.sahyan.sahyan"
    compileSdk = 37
    // ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.sahyan.sahyan"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

// Permanent safeguard against incremental Gradle/AGP asset-bundle drops
// (ensures AssetManifest.bin, FontManifest.json, MaterialIcons, and assets/ are always packaged).
afterEvaluate {
    val variantInfos = listOf(
        Triple("Debug", "debug", "debug_android_application"),
        Triple("Profile", "profile", "android_aot_bundle_profile_android-arm64"),
        Triple("Release", "release", "android_aot_bundle_release_android-arm64"),
    )

    for ((cap, lower, defaultRule) in variantInfos) {
        val copyTaskName = "copyFlutterAssets$cap"
        val compressTaskName = "compress${cap}Assets"
        val packageTaskName = "package$cap"

        tasks.matching { it.name == copyTaskName }.configureEach {
            doFirst {
                val flutterDir = layout.buildDirectory.dir("intermediates/flutter/$lower").get().asFile
                val assetsDir = File(flutterDir, "flutter_assets")
                val manifestBin = File(assetsDir, "AssetManifest.bin")
                val fontManifest = File(assetsDir, "FontManifest.json")
                if (!manifestBin.exists() || manifestBin.length() == 0L || !fontManifest.exists()) {
                    logger.lifecycle("[$copyTaskName] Missing AssetManifest.bin or FontManifest.json; regenerating flutter_assets...")
                    val props = Properties()
                    val localPropsFile = rootProject.file("local.properties")
                    if (localPropsFile.exists()) {
                        localPropsFile.inputStream().use { stream -> props.load(stream) }
                    }
                    val flutterSdk = props.getProperty("flutter.sdk")
                    if (flutterSdk != null) {
                        val isWin = System.getProperty("os.name").lowercase().contains("win")
                        val relBin = if (isWin) "bin/flutter.bat" else "bin/flutter"
                        val flutterBin = File(flutterSdk, relBin).absolutePath
                        val proc = ProcessBuilder(
                            flutterBin,
                            "assemble",
                            "--no-version-check",
                            "--output=${flutterDir.absolutePath}",
                            "-dTargetFile=lib/main.dart",
                            "-dTargetPlatform=android",
                            "-dBuildMode=$lower",
                            "-dAndroidArchs=android-arm android-arm64 android-x64",
                            defaultRule,
                        )
                            .directory(rootProject.projectDir.parentFile)
                            .redirectErrorStream(true)
                            .start()
                        proc.inputStream.bufferedReader().readText()
                        proc.waitFor()
                    }
                }
            }
        }

        tasks.matching { it.name == compressTaskName || it.name == packageTaskName }.configureEach {
            dependsOn(copyTaskName)
        }
    }
}
