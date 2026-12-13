# Sahyān — Reliable Windows Flutter Launcher
# Fixes non-ASCII path ("ā") issues and stale Flutter asset/font caches automatically.

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

# Map ASCII-safe drive S: if not already mapped to RepoRoot
if (-not (Test-Path "S:\frontend\pubspec.yaml")) {
    if (Test-Path "S:\") {
        subst S: /D | Out-Null
    }
    subst S: "$RepoRoot"
}

Set-Location "S:\frontend"

# If an earlier build left an incomplete flutter_assets cache (missing MaterialIcons or AssetManifest), clean it
$AssetsDir = "S:\frontend\build\app\intermediates\flutter\debug\flutter_assets"
if ((Test-Path $AssetsDir) -and (
    (-not (Test-Path "$AssetsDir\fonts\MaterialIcons-Regular.otf")) -or
    (-not (Test-Path "$AssetsDir\AssetManifest.bin"))
)) {
    Write-Host "[Sahyān] Detected incomplete flutter_assets cache. Running flutter clean..." -ForegroundColor Yellow
    flutter clean
    flutter pub get
}

if (-not (Test-Path "S:\frontend\.dart_tool\package_config.json")) {
    flutter pub get
}

# Forward backend port 5000 over ADB if a device/emulator is connected
if (Get-Command adb -ErrorAction SilentlyContinue) {
    $devices = adb devices | Select-String -Pattern "\tdevice$"
    if ($devices) {
        adb reverse tcp:5000 tcp:5000 | Out-Null
        Write-Host "[Sahyān] ADB reverse tcp:5000 -> tcp:5000 active." -ForegroundColor Green
    }
}

Write-Host "[Sahyān] Launching Flutter app from S:\frontend..." -ForegroundColor Cyan
flutter run @args
