@echo off
rem Double-click to play: starts the local server (if it isn't running) and opens the game.
cd /d "%~dp0"
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5180/api/ping | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "geo-trainer server (close to stop)" /min python tools\serve.py
  timeout /t 2 /nobreak >nul
)
start "" http://127.0.0.1:5180/
