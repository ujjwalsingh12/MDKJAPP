@echo off
setlocal EnableDelayedExpansion

echo =========================================
echo  Gold Invoicing App - First Time Setup
echo =========================================
echo.
echo Run this ONCE after installing PostgreSQL and Python.
echo.

set APP_DIR=%~dp0

REM ── 1. Check Python ──────────────────────────────────────────
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found in PATH.
    echo Install Python 3.11 or 3.12 from https://python.org
    echo Make sure to check "Add Python to PATH" during install.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('python --version 2^>^&1') do echo Found: %%v

REM ── 2. Check psql ────────────────────────────────────────────
psql --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: psql not found in PATH.
    echo Add PostgreSQL bin directory to PATH.
    echo Default location: C:\Program Files\PostgreSQL\15\bin
    echo.
    echo How to add to PATH:
    echo   1. Search "Environment Variables" in Start Menu
    echo   2. Edit "Path" under System Variables
    echo   3. Add: C:\Program Files\PostgreSQL\15\bin
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('psql --version 2^>^&1') do echo Found: %%v

REM ── 3. Python virtual environment ────────────────────────────
echo.
echo [1/5] Creating Python virtual environment...
cd /d "%APP_DIR%backend"
if exist venv (
    echo venv already exists, skipping creation.
) else (
    python -m venv venv
    if errorlevel 1 (echo ERROR: Failed to create venv & pause & exit /b 1)
)

REM ── 4. Install Python dependencies ───────────────────────────
echo.
echo [2/5] Installing Python dependencies...
call venv\Scripts\activate
pip install --upgrade pip -q
pip install -r requirements.txt
if errorlevel 1 (echo ERROR: pip install failed & pause & exit /b 1)
echo Dependencies installed.

REM ── 5. Create .env from template ─────────────────────────────
echo.
echo [3/5] Setting up environment config...
cd /d "%APP_DIR%"
if not exist .env (
    copy .env.local .env >nul
    echo Created .env from .env.local template.
    echo.
    echo IMPORTANT: Open .env and set a real SECRET_KEY before going live.
) else (
    echo .env already exists - not overwriting.
    echo If you need to reset it, delete .env and re-run this script.
)

REM ── 6. Initialise databases ───────────────────────────────────
echo.
echo [4/5] Setting up PostgreSQL databases...
set PGPASSWORD=mysecret

REM Check if PostgreSQL is reachable
psql -U postgres -h localhost -c "SELECT 1" >nul 2>&1
if errorlevel 1 (
    echo ERROR: Cannot connect to PostgreSQL on localhost:5432
    echo Make sure PostgreSQL is installed and the service is running.
    echo Start it with: net start postgresql-x64-15
    echo ^(adjust the service name to match your installed version^)
    pause & exit /b 1
)

REM Create gold_db_rajsi if it doesn't exist
psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_database WHERE datname='gold_db_rajsi'" 2>nul | find "1" >nul
if errorlevel 1 (
    echo Creating database gold_db_rajsi...
    psql -U postgres -h localhost -c "CREATE DATABASE gold_db_rajsi;"
    echo Loading schema for gold_db_rajsi...
    psql -U postgres -h localhost -d gold_db_rajsi -f "%APP_DIR%schema_rajsi.sql"
    if errorlevel 1 (echo WARNING: schema_rajsi.sql had errors - check output above)
) else (
    echo gold_db_rajsi already exists, skipping.
)

REM Create gold_db_mdkj if it doesn't exist
psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_database WHERE datname='gold_db_mdkj'" 2>nul | find "1" >nul
if errorlevel 1 (
    echo Creating database gold_db_mdkj...
    psql -U postgres -h localhost -c "CREATE DATABASE gold_db_mdkj;"
    echo Loading schema for gold_db_mdkj...
    psql -U postgres -h localhost -d gold_db_mdkj -f "%APP_DIR%schema_mdkj.sql"
    if errorlevel 1 (echo WARNING: schema_mdkj.sql had errors - check output above)
) else (
    echo gold_db_mdkj already exists, skipping.
)

REM ── 7. Done ───────────────────────────────────────────────────
echo.
echo [5/5] Setup complete!
echo.
echo =========================================
echo  Setup finished successfully.
echo  Double-click start.bat to launch the app.
echo =========================================
echo.
pause
