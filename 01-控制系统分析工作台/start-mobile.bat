@echo off
setlocal
cd /d "%~dp0"

set "PORT=8080"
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

if not defined PY (
  echo Python was not found. Opening mobile.html locally instead.
  start "" "%~dp0mobile.html"
  exit /b 0
)

echo.
echo Mobile page will be available on this computer:
echo   http://127.0.0.1:%PORT%/mobile.html
echo.
echo On a phone connected to the same Wi-Fi, open:
echo   http://YOUR-PC-IP:%PORT%/mobile.html
echo.
echo Your IPv4 addresses:
ipconfig | findstr /C:"IPv4"
echo.
echo If Windows Firewall asks, allow Python on the private network.
echo Press Ctrl+C to stop the server.
echo.

%PY% -m http.server %PORT% --bind 0.0.0.0
pause
