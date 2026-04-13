@echo off
setlocal

echo =========================================
echo  Gold Invoicing App - Build and Start
echo =========================================
echo.

REM Check Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo ERROR: Docker is not running. Start Docker Desktop first.
    pause
    exit /b 1
)

echo [1/3] Building React frontend...
cd "%~dp0frontend"
call npm install
if errorlevel 1 (echo ERROR: npm install failed & pause & exit /b 1)
call npm run build
if errorlevel 1 (echo ERROR: npm build failed & pause & exit /b 1)
cd "%~dp0"

echo [2/3] Starting Docker services (db + backend)...
docker compose up -d --build
if errorlevel 1 (echo ERROR: docker compose failed & pause & exit /b 1)

echo [3/3] Waiting for app to be ready...
timeout /t 5 /nobreak >nul
start http://localhost:5003

echo.
echo App is running at http://localhost:5003
echo To stop: docker compose down
