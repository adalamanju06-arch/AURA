@echo off
setlocal
cd /d "%~dp0"
python remote.py key
if errorlevel 1 (
  pause
  exit /b 1
)
start "" notepad.exe "%~dp0.aura-remote\Connection.txt"
