@echo off
setlocal

set APP_DIR=%~dp0

echo =========================================
echo  Gold Invoicing App
echo =========================================
echo.

REM ── Ensure PostgreSQL service is running ──────────────────────
REM Try common service names for PostgreSQL 15 and 14
set PG_SERVICE=
sc query postgresql-x64-15 >nul 2>&1 && set PG_SERVICE=postgresql-x64-15
if "!PG_SERVICE!"=="" sc query postgresql-x64-14 >nul 2>&1 && set PG_SERVICE=postgresql-x64-14

if "!PG_SERVICE!"=="" (
    echo WARNING: Could not detect PostgreSQL service name.
    echo If the app fails to connect, start PostgreSQL manually.
    echo   net start postgresql-x64-15
    echo.
) else (
    sc query !PG_SERVICE! | find "RUNNING" >nul 2>&1
    if errorlevel 1 (
        echo Starting PostgreSQL service (!PG_SERVICE!)...
        net start !PG_SERVICE! >nul 2>&1
        timeout /t 3 /nobreak >nul
        echo PostgreSQL started.
    ) else (
        echo PostgreSQL is running.
    )
)

REM ── Start Flask via Waitress ──────────────────────────────────
cd /d "%APP_DIR%backend"

if not exist venv\Scripts\activate.bat (
    echo ERROR: Python venv not found. Run setup.bat first.
    pause & exit /b 1
)

call venv\Scripts\activate

if not exist .env (
    if exist "%APP_DIR%.env" (
        REM Load from parent directory
        set DOTENV_PATH=%APP_DIR%.env
    ) else (
        echo ERROR: .env not found. Run setup.bat first.
        pause & exit /b 1
    )
)

REM Open browser after short delay (runs in background)
start "" /B cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:5003"

echo App starting at http://localhost:5003 ...
echo.
echo Close this window to stop the server.
echo.

REM Run Flask via Waitress. --call uses the app factory (create_app).
waitress-serve --port=5003 --call wsgi:create_app
