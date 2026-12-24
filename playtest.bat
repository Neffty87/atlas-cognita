@echo off
rem Double-click to try out changes in the browser. It runs the pages in this
rem folder as they are now (refresh the page to get the latest), with a history
rem of its own: rounds played here never reach the app's.
rem The first time, that history starts as a copy of the app's, so Stats has
rem something to show. Delete .cache\playtest-log.jsonl to copy it afresh.
cd /d "%~dp0"
if not exist .cache mkdir .cache
if not exist .cache\playtest-log.jsonl if exist "%APPDATA%\com.atlas-cognita.game\clicks.jsonl" copy "%APPDATA%\com.atlas-cognita.game\clicks.jsonl" .cache\playtest-log.jsonl >nul
powershell -NoProfile -Command "try { if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5205/).Content -match '<title>Atlas Cognita') { exit 0 } } catch { }; exit 1"
if errorlevel 1 (
  start "Atlas Cognita playtest (close to stop)" /min python tools\serve.py 5205 --log .cache/playtest-log.jsonl
  powershell -NoProfile -Command "for ($i = 0; $i -lt 20; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:5205/).Content -match '<title>Atlas Cognita') { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
  if errorlevel 1 (
    echo Atlas Cognita could not start: something else may be using port 5205.
    pause
    exit /b 1
  )
)
if not "%~1"=="nobrowser" start "" http://127.0.0.1:5205/
