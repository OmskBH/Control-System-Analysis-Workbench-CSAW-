@echo off
setlocal
cd /d "%~dp0"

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
  echo Python was not found. Install Python 3 or use export_ui.py with a Python runtime.
  pause
  exit /b 1
)

%PY% export_ui.py --serve --port 8788
pause
