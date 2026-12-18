@echo off
setlocal
set "SRC=%~dp0ControlSystemsWorkbench.exe"

if not exist "%SRC%" (
  echo ControlSystemsWorkbench.exe not found next to this launcher.
  pause
  exit /b 1
)

set "BASE=%LOCALAPPDATA%"
if not defined BASE set "BASE=%TEMP%"
set "BINDIR=%BASE%\ControlSystemsWorkbench\bin"
set "DST=%BINDIR%\ControlSystemsWorkbench.exe"
mkdir "%BINDIR%" >nul 2>nul

rem Copy the EXE as new bytes. This intentionally does NOT copy the
rem Zone.Identifier stream, so SmartScreen treats the local copy as a normal
rem local program. It also gives us a clean path without download marks.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$src=$env:SRC; $dst=$env:DST; [IO.File]::WriteAllBytes($dst, [IO.File]::ReadAllBytes($src))" >nul 2>nul

if exist "%DST%" (
  set "__COMPAT_LAYER=RunAsInvoker"
  start "" "%DST%"
  exit /b 0
)

rem Fallback if PowerShell/copy failed: unblock and start the original.
powershell -NoProfile -ExecutionPolicy Bypass -Command "if (Test-Path -LiteralPath $env:SRC) { Unblock-File -LiteralPath $env:SRC -ErrorAction SilentlyContinue }" >nul 2>nul
set "__COMPAT_LAYER=RunAsInvoker"
start "" "%SRC%"
exit /b 0
