param(
    [string]$Jdk = "",
    [string]$Sdk = "",
    [string]$Output = "ControlSystemsWorkbench-debug.apk"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
if (-not $Jdk) { $Jdk = Join-Path $root ".build\jdk17" }
if (-not $Sdk) { $Sdk = Join-Path $root ".build\sdk" }
if (Test-Path $Jdk) { $Jdk = (Resolve-Path $Jdk).Path }
if (Test-Path $Sdk) { $Sdk = (Resolve-Path $Sdk).Path }

$javaHome = $Jdk
if (Test-Path (Join-Path $Jdk "jdk-17*")) {
    $javaHome = (Get-ChildItem (Join-Path $Jdk "jdk-17*") -Directory | Select-Object -First 1).FullName
}
$javac = Join-Path $javaHome "bin\javac.exe"
$keytool = Join-Path $javaHome "bin\keytool.exe"
$jar = Join-Path $javaHome "bin\jar.exe"
$env:JAVA_HOME = $javaHome
$env:Path = (Join-Path $javaHome "bin") + ";" + $env:Path

$buildTools = Join-Path $Sdk "build-tools\34.0.0"
$aapt2 = Join-Path $buildTools "aapt2.exe"
$zipalign = Join-Path $buildTools "zipalign.exe"
$apksigner = Join-Path $buildTools "apksigner.bat"
$d8 = Join-Path $buildTools "d8.bat"
$androidJar = Join-Path $Sdk "platforms\android-34\android.jar"

foreach ($tool in @($javac, $keytool, $jar, $aapt2, $zipalign, $apksigner, $d8, $androidJar)) {
    if (-not (Test-Path $tool)) { throw "Missing tool: $tool" }
}

# Refresh the bundled web app.
$assets = Join-Path $here "assets"
New-Item -ItemType Directory -Force $assets | Out-Null
Copy-Item (Join-Path $root "mobile.html") $assets -Force
Copy-Item (Join-Path $root "mobile.css") $assets -Force
Copy-Item (Join-Path $root "styles.css") $assets -Force
Copy-Item (Join-Path $root "rootlocus-core.js") $assets -Force
Copy-Item (Join-Path $root "app.js") $assets -Force

$outDir = Join-Path $here ".build"
Remove-Item $outDir -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $outDir | Out-Null
$resZip = Join-Path $outDir "compiled-res.zip"
$unsigned = Join-Path $outDir "unsigned.apk"
$aligned = Join-Path $outDir "aligned.apk"
$dexDir = Join-Path $outDir "dex"
$classesDir = Join-Path $outDir "classes"
$classesJar = Join-Path $outDir "classes.jar"
New-Item -ItemType Directory -Force $dexDir, $classesDir | Out-Null

Push-Location $here
try {
    & $aapt2 compile --dir "res" -o $resZip
    if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

    & $aapt2 link -o $unsigned -I $androidJar --manifest "AndroidManifest.xml" -A "assets" $resZip
    if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

    & $javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $androidJar -d $classesDir `
        "src\com\rootlocus\app\MainActivity.java"
    if ($LASTEXITCODE -ne 0) { throw "javac failed" }

    & $jar cf $classesJar -C $classesDir .
    if ($LASTEXITCODE -ne 0) { throw "jar classes failed" }

    & $d8 --lib $androidJar --release --output $dexDir $classesJar
    if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

    & $jar uf $unsigned -C $dexDir "classes.dex"
    if ($LASTEXITCODE -ne 0) { throw "jar add classes.dex failed" }

    & $zipalign -f 4 $unsigned $aligned
    if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

    $keystore = Join-Path $here "debug.keystore"
    if (-not (Test-Path $keystore)) {
        & $keytool -genkeypair -keystore $keystore -storepass android -alias androiddebugkey `
            -keypass android -dname "CN=Android Debug,O=Android,C=US" `
            -keyalg RSA -keysize 2048 -validity 10000
        if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
    }

    $outPath = Join-Path $here $Output
    & $apksigner sign --ks $keystore --ks-pass pass:android --key-pass pass:android `
        --out $outPath $aligned
    if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
    & $apksigner verify --verbose $outPath
    if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

    Write-Host ""
    Write-Host "Built: $outPath"
} finally {
    Pop-Location
}
