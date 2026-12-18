param(
    [string]$VsDevCmd = "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat",
    [string]$WebView2Package = "$env:USERPROFILE\.nuget\packages\microsoft.web.webview2\1.0.2903.40"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$native = Join-Path $here "native"

foreach ($required in @($VsDevCmd, $WebView2Package, (Join-Path $native "main.cpp"))) {
    if (-not (Test-Path $required)) {
        throw "Missing required path: $required"
    }
}

$web = Join-Path $native "web"
New-Item -ItemType Directory -Force $web | Out-Null

# Regenerate the fully inlined HTML so the EXE never writes web assets to disk.
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) { $python = Get-Command py -ErrorAction SilentlyContinue }
if ($python) {
    & $python.Source (Join-Path $here "build_inline.py")
    if ($LASTEXITCODE -ne 0) { throw "build_inline.py failed" }
} elseif (-not (Test-Path (Join-Path $web "inlined.html"))) {
    throw "inlined.html is missing and Python is not available"
}

$include = Join-Path $WebView2Package "build\native\include"
$lib = Join-Path $WebView2Package "build\native\x64"
$outputExe = Join-Path $native "ControlSystemsWorkbench.exe"

$command = @"
call "$VsDevCmd" >nul
cd /d "$native"
rc /nologo /fo app.res app.rc
cl /nologo /std:c++17 /utf-8 /EHsc /O2 /MT /DUNICODE /D_UNICODE /I"$include" main.cpp app.res /link /SUBSYSTEM:WINDOWS /OUT:"$outputExe" /LIBPATH:"$lib" WebView2LoaderStatic.lib ole32.lib oleaut32.lib user32.lib gdi32.lib shell32.lib shlwapi.lib advapi32.lib comctl32.lib
"@

cmd /c $command
if ($LASTEXITCODE -ne 0) {
    throw "Compilation failed with exit code $LASTEXITCODE"
}

Copy-Item $outputExe (Join-Path $here "ControlSystemsWorkbench.exe") -Force
Write-Host ""
Write-Host "Built: $(Join-Path $here 'ControlSystemsWorkbench.exe')"
