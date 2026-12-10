@echo off
setlocal

cd /d "%~dp0"

echo Building the inventory backend...
call "%~dp0build.bat"
if errorlevel 1 (
    echo.
    echo Build failed. Press any key to close.
    pause >nul
    exit /b 1
)

if not exist "warehouse.exe" (
    echo.
    echo warehouse.exe was not created. Press any key to close.
    pause >nul
    exit /b 1
)

echo Starting the dashboard service...
start "KJIT C Inventory Dashboard" /min cmd /c "node web\server.js"

echo Waiting for the dashboard service...
for /l %%N in (1,1,15) do (
    powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://localhost:3000/ -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>&1
    if not errorlevel 1 goto dashboard_ready
    timeout /t 1 /nobreak >nul
)

echo The dashboard did not start on port 3000.
echo Check the server window for the error.
pause
exit /b 1

:dashboard_ready
echo Dashboard ready at http://localhost:3000/
start "" http://localhost:3000/
