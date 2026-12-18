@echo off
setlocal
cd /d "%~dp0.."

set "PORT=8766"
set "URL=http://127.0.0.1:%PORT%/interface/index.html"
set "PY="

if exist "E:\deepseek\resources\runtime\primary-runtime\dependencies\python\python.exe" (
  set "PY=E:\deepseek\resources\runtime\primary-runtime\dependencies\python\python.exe"
)
if not defined PY (
  python -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  py -3 -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=py -3"
)

if defined PY (
  start "Root Locus Image UI" /min cmd /c "%PY% -m http.server %PORT% --bind 127.0.0.1"
  timeout /t 1 /nobreak >nul
  start "" "%URL%"
  exit /b 0
)

start "" "%~dp0index.html"
