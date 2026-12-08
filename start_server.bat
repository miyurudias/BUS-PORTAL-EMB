@echo off
setlocal
cd /d "%~dp0"

set "PHP_BIN="
set "PHP_ARGS="

where php >nul 2>nul
if %errorlevel%==0 (
    for /f "delims=" %%I in ('where php') do (
        set "PHP_BIN=%%I"
        goto :found_php
    )
)

for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\PHP.PHP.*") do (
    if exist "%%~fD\php.exe" (
        set "PHP_BIN=%%~fD\php.exe"
        set "PHP_ARGS=-d extension_dir=%%~fD\ext -d extension=pdo_sqlite -d extension=sqlite3 -d extension=mbstring"
        goto :found_php
    )
)

echo [ERROR] PHP 8+ not found. Please install PHP or XAMPP first.
pause
exit /b 1

:found_php
"%PHP_BIN%" -r "exit(extension_loaded('pdo_sqlite') ? 0 : 1);" >nul 2>nul
if not %errorlevel%==0 (
    for %%F in ("%PHP_BIN%") do set "PHP_DIR=%%~dpF"
    if exist "%PHP_DIR%ext\php_pdo_sqlite.dll" (
        set "PHP_ARGS=-d extension_dir=%PHP_DIR%ext -d extension=pdo_sqlite -d extension=sqlite3 -d extension=mbstring"
    )
)

echo Starting Embilipitiya Bus Portal on http://localhost:8000 ...
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /R /C:"IPv4 Address"') do (
    for /f "tokens=*" %%B in ("%%A") do echo Mobile / LAN URL: http://%%B:8000
)
echo Press Ctrl+C to stop the server.
"%PHP_BIN%" %PHP_ARGS% -S 0.0.0.0:8000 -t "%~dp0"
