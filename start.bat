@echo off
title Smart Library Silent Monitoring System
echo ============================================
echo   Smart Library Silent Monitoring System
echo ============================================
echo.

cd /d "%~dp0"

:: Check if port 3000 is already in use by a background process and free it
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    echo Port 3000 is currently occupied by PID %%a. Freeing port...
    taskkill /F /PID %%a >nul 2>&1
)

echo Starting server...
echo Access at: http://localhost:3000/login.html
echo.

:: Open the login page in the default browser after a short delay
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000/login.html"

:: Start the Node.js server (this blocks until you close it)
node backend/server.js

echo.
echo Server stopped.
pause
