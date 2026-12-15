param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[A-Za-z0-9:._-]+$')]
    [string]$DeviceId,
    [ValidateSet('auth_profile_device_test', 'journey_ui_device_test', 'approved_ui_device_test')]
    [string]$Suite = 'journey_ui_device_test'
)
$ErrorActionPreference = 'Stop'
$package = 'com.sahyan.sahyan'
$testExit = 1
$forwardPort = $null
$fixtureInstalled = $false
function AppSettingsFingerprint {
    # Hash only the application's own known preference files. Never print values.
    $fingerprint = @{}
    foreach ($name in @('FlutterSharedPreferences.xml', 'FlutterSecureStorage.xml', 'FlutterSecureStorageEncryptedSharedPreferences.xml')) {
        $hash = adb -s $DeviceId shell "run-as $package sh -c 'if [ -f shared_prefs/$name ]; then sha256sum shared_prefs/$name; else echo MISSING; fi'"
        if ($LASTEXITCODE -ne 0) { throw 'Unable to verify Sahyan preferences; no contents were read.' }
        $fingerprint[$name] = ("$hash".Trim() -split ' ')[0]
    }
    return ($fingerprint | ConvertTo-Json -Compress)
}
Push-Location (Join-Path $PSScriptRoot '../frontend')
try {
    $installed = adb -s $DeviceId shell pm path $package
    if ($LASTEXITCODE -ne 0 -or "$installed" -notmatch 'package:') { throw 'Existing Sahyan installation required.' }
    $beforeSettings = AppSettingsFingerprint
    $beforeIdentity = (adb -s $DeviceId shell dumpsys package $package | Select-String 'userId=|firstInstallTime=') -join "`n"
    flutter build apk --debug --target "integration_test/$Suite.dart"
    if ($LASTEXITCODE -ne 0) { throw 'Fixture build failed.' }
    # Update only. Never let Flutter install, clear data, or uninstall the app.
    adb -s $DeviceId install -r -t build/app/outputs/flutter-apk/app-debug.apk
    if ($LASTEXITCODE -ne 0) { throw 'Update-only install failed. Existing data was not cleared.' }
    $fixtureInstalled = $true
    adb -s $DeviceId shell am force-stop $package
    adb -s $DeviceId shell am start -n "$package/.MainActivity" --ez start-paused true --ez enable-dart-profiling true
    if ($LASTEXITCODE -ne 0) { throw 'Fixture launch failed.' }
    $vmUri = $null
    for ($attempt = 0; $attempt -lt 40 -and !$vmUri; $attempt++) {
        $appPid = ((adb -s $DeviceId shell pidof $package) -join '').Trim()
        if ($appPid -match '^\d+$') {
            $logs = adb -s $DeviceId logcat -d --pid=$appPid -s flutter:I
            $match = [regex]::Match(($logs -join "`n"), 'http://127\.0\.0\.1:(\d+)/([A-Za-z0-9_=-]+)/')
            if ($match.Success) {
                $forwardPort = (adb -s $DeviceId forward tcp:0 "tcp:$($match.Groups[1].Value)").Trim()
                if ($LASTEXITCODE -ne 0) { throw 'App VM port forwarding failed.' }
                $vmUri = "http://127.0.0.1:$forwardPort/$($match.Groups[2].Value)/"
            }
        }
        if (!$vmUri) { Start-Sleep -Milliseconds 500 }
    }
    if (!$vmUri) { throw 'Sahyan VM service unavailable; no other app was inspected.' }
    # Run the Dart integration driver directly against Sahyan's forwarded VM.
    # This avoids Flutter's application management and unscoped device log reader.
    $previousVmService = $env:VM_SERVICE_URL
    try {
        $env:VM_SERVICE_URL = $vmUri
        dart --packages=.dart_tool/package_config.json test_driver/ui_refinement_driver.dart
        $testExit = $LASTEXITCODE
        if ($testExit -ne 0 -and $appPid -match '^\d+$') {
            adb -s $DeviceId logcat -d --pid=$appPid -s flutter:I | Select-String 'Approved device UI|EXCEPTION|Exception|Error|Test failed|Expected:|Actual:|test description|loading|All tests|failed' | Select-Object -Last 60
        }
    }
    finally { $env:VM_SERVICE_URL = $previousVmService }
    $afterSettings = AppSettingsFingerprint
    $afterIdentity = (adb -s $DeviceId shell dumpsys package $package | Select-String 'userId=|firstInstallTime=') -join "`n"
    if ($beforeSettings -ne $afterSettings -or $beforeIdentity -ne $afterIdentity) { throw 'App preservation check did not match.' }
    Write-Output 'Preservation verified: app installation identity and preference hashes unchanged.'
}
finally {
    try {
        if ($forwardPort) { adb -s $DeviceId forward --remove "tcp:$forwardPort" }
        if ($fixtureInstalled) {
        flutter build apk --debug --target lib/main.dart
        if ($LASTEXITCODE -ne 0) { throw 'Normal Sahyan build failed; no uninstall or clear was attempted.' }
        adb -s $DeviceId install -r build/app/outputs/flutter-apk/app-debug.apk
        if ($LASTEXITCODE -ne 0) { throw 'Normal app update failed; no uninstall or clear was attempted.' }
        if ($beforeSettings -ne (AppSettingsFingerprint)) { throw 'Restored app preference hashes did not match.' }
        $restoredIdentity = (adb -s $DeviceId shell dumpsys package $package | Select-String 'userId=|firstInstallTime=') -join "`n"
        if ($beforeIdentity -ne $restoredIdentity) { throw 'Restored package identity did not match.' }
        Write-Output 'Normal application restored by update-only install; identity and preference hashes unchanged.'
        adb -s $DeviceId shell am force-stop $package
        adb -s $DeviceId shell am start -n "$package/.MainActivity"
        if ($LASTEXITCODE -ne 0) { throw 'Sahyan could not be launched.' }
        }
    }
    finally { Pop-Location }
}
exit $testExit
