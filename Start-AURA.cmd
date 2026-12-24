@echo off
setlocal
cd /d "%~dp0"
curl.exe -fs --max-time 3 -o NUL http://127.0.0.1:8000/health
if not errorlevel 1 (
  echo AURA is already running at http://127.0.0.1:8000
  exit /b 0
)
if not exist .venv\Scripts\python.exe (
  python -m venv .venv || exit /b 1
)
if not exist .venv\aura-ready (
  .venv\Scripts\python.exe -m pip install -r requirements.txt || exit /b 1
  echo ready>.venv\aura-ready
)
if not exist dist\index.html (
  call npm.cmd ci || exit /b 1
  call npm.cmd run build || exit /b 1
)
echo AURA dashboard at http://127.0.0.1:8000
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
