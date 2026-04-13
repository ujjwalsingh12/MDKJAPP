@echo off
setlocal EnableDelayedExpansion

REM ── Gold Invoicing App - Database Backup ─────────────────────
REM Creates timestamped SQL dumps of both databases.
REM Safe to run while the app is running.

set APP_DIR=%~dp0
set BACKUP_DIR=%APP_DIR%backups
set PGPASSWORD=mysecret
set PG_USER=postgres
set PG_HOST=localhost

REM Create backups folder if it doesn't exist
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

REM Build timestamp: YYYY-MM-DD_HHMM
for /f "tokens=1-3 delims=/-" %%a in ("%DATE%") do (
    set DD=%%a
    set MM=%%b
    set YY=%%c
)
for /f "tokens=1-2 delims=:." %%a in ("%TIME: =0%") do (
    set HH=%%a
    set MIN=%%b
)
set TIMESTAMP=%YY%-%MM%-%DD%_%HH%%MIN%

echo =========================================
echo  Gold Invoicing App - Database Backup
echo =========================================
echo Saving to: %BACKUP_DIR%
echo Timestamp: %TIMESTAMP%
echo.

REM ── Backup gold_db_rajsi ──────────────────────────────────────
set FILE_RAJSI=%BACKUP_DIR%\rajsi_%TIMESTAMP%.sql
echo Backing up gold_db_rajsi...
pg_dump -U %PG_USER% -h %PG_HOST% -d gold_db_rajsi -f "%FILE_RAJSI%"
if errorlevel 1 (
    echo ERROR: Backup of gold_db_rajsi failed.
) else (
    echo Done: %FILE_RAJSI%
)

REM ── Backup gold_db_mdkj ───────────────────────────────────────
set FILE_MDKJ=%BACKUP_DIR%\mdkj_%TIMESTAMP%.sql
echo Backing up gold_db_mdkj...
pg_dump -U %PG_USER% -h %PG_HOST% -d gold_db_mdkj -f "%FILE_MDKJ%"
if errorlevel 1 (
    echo ERROR: Backup of gold_db_mdkj failed.
) else (
    echo Done: %FILE_MDKJ%
)

echo.
echo Backup complete. Files saved in: %BACKUP_DIR%
echo.

REM ── Optional: delete backups older than 30 days ───────────────
forfiles /p "%BACKUP_DIR%" /s /m *.sql /d -30 /c "cmd /c del @path" >nul 2>&1

pause
