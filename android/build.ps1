$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$toolsDir=Join-Path $env:ANDROID_HOME "build-tools\36.0.0"
$jar=Join-Path $env:ANDROID_HOME "platforms\android-36\android.jar"
$keystore=Join-Path $env:USERPROFILE ".android\debug.keystore"
if(!(Test-Path $keystore)){throw 'Android debug keystore missing. See README.'}
function Invoke-BuildStep($exe) {
 & $exe @args
 if($LASTEXITCODE -ne 0){throw "Build failed in $exe"}
}
$build="build-"+[guid]::NewGuid().ToString('N').Substring(0,7)
New-Item -ItemType Directory -Path "$build\classes","$build\dex" | Out-Null
Invoke-BuildStep "$toolsDir\aapt2.exe" compile --dir res -o "$build\res.zip"
Invoke-BuildStep "$toolsDir\aapt2.exe" link -o "$build\base.apk" --manifest AndroidManifest.xml -I $jar "$build\res.zip"
Invoke-BuildStep javac -encoding UTF-8 -source 8 -target 8 -classpath $jar -d "$build\classes" MainActivity.java Reminder.java ParcelListener.java
Invoke-BuildStep jar cf "$build\code.jar" -C "$build\classes" .
Invoke-BuildStep "$toolsDir\d8.bat" --min-api 28 --lib $jar --output "$build\dex" "$build\code.jar"
Copy-Item ..\dist "$build\assets" -Recurse
Invoke-BuildStep jar uf "$build\base.apk" -C "$build" assets
Invoke-BuildStep jar uf "$build\base.apk" -C "$build\dex" classes.dex
Invoke-BuildStep "$toolsDir\zipalign.exe" -f -p 4 "$build\base.apk" "$build\aligned.apk"
Invoke-BuildStep "$toolsDir\apksigner.bat" sign --ks $keystore --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out NUIST-Connect.apk "$build\aligned.apk"
Invoke-BuildStep "$toolsDir\apksigner.bat" verify --verbose NUIST-Connect.apk
