@echo off
rem Double-click to play: starts the local server (if it isn't running) and opens the game.
cd /d "%~dp0"
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5180/api/ping | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "Atlas Cognita server (close to stop)" /min python tools\serve.py
  rem Wait until it answers (up to about 10 s), so the browser doesn't open on an error page.
  powershell -NoProfile -Command "for ($i = 0; $i -lt 20; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5180/api/ping | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"
)
start "" http://127.0.0.1:5180/
