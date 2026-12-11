@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
set "PORT=8084"
set "PID_FILE=%~dp0server.pid"

echo.
echo ⏹️  Остановка PowerShell-сервера (порт %PORT%)
echo.

REM ═══════ 1. По PID-файлу (goto-ветки: путь со скобками "(2)" ломает if-блоки) ═══════
if not exist "%PID_FILE%" goto by_title
set /p PID=<"%PID_FILE%"
echo Читаю PID из %PID_FILE%: !PID!
if "!PID!"=="" goto pid_empty
taskkill /PID !PID! /F >nul 2>nul
if errorlevel 1 (
    echo [WARN] Не удалось убить PID=!PID! - возможно, уже завершён
) else (
    echo ✅ PID=!PID! завершён
)
del "%PID_FILE%"
goto check_port

:pid_empty
echo [WARN] PID-файл пуст
del "%PID_FILE%"
goto by_title

:by_title
echo [WARN] PID-файл не найден/пуст. Ищу по заголовку окна BOT_SERVER_%PORT%...
for /f "tokens=2" %%P in ('tasklist /FI "WINDOWTITLE eq BOT_SERVER_%PORT%*" /FO LIST ^| findstr "PID:"') do (
    echo   Убиваю PID=%%P...
    taskkill /PID %%P /F >nul 2>nul
)

:check_port
REM ═══════ 2. Проверка порта (широкий kill powershell.exe НЕ используется) ═══════
echo.
echo [Проверка] Порт %PORT%...
ping -n 2 127.0.0.1 >nul
netstat -ano | findstr ":%PORT% " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo ✅ Порт %PORT% СВОБОДЕН. Сервер остановлен.
) else (
    echo ⚠️  Порт %PORT% всё ещё занят.
    echo    Проверьте: netstat -ano ^| findstr :%PORT%
)

echo.
pause
