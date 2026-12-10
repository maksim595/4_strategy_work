@echo off
chcp 65001 >nul
setlocal

set "PORT=8082"
set "PID_FILE=%~dp0python_server.pid"

echo.
echo ══════════════════════════════════════════════
echo  ⏹️  Остановка Python-сервера на порту %PORT%
echo ══════════════════════════════════════════════
echo.

REM ═══════ 1. По PID-файлу (ветки goto: путь со скобками ломает if-блоки) ═══════
if not exist "%PID_FILE%" goto by_port
set /p PID=<"%PID_FILE%"
echo Читаю PID из %PID_FILE%: %PID%
if "%PID%"=="" goto pid_empty
taskkill /PID %PID% /F >nul 2>nul
if errorlevel 1 (
    echo [WARN] Не удалось убить PID=%PID% (возможно, уже завершён)
) else (
    echo ✅ PID=%PID% завершён
)
del "%PID_FILE%"
goto check_port

:pid_empty
echo [WARN] PID-файл пуст
del "%PID_FILE%"

:by_port
echo [WARN] PID-файл не найден/пуст. Убиваю ТОЛЬКО слушателя порта %PORT%...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
    if not "%%P"=="4" (
        echo   Убиваю PID=%%P...
        taskkill /PID %%P /F >nul 2>nul
    )
)

:check_port
REM ═══════ 2. Проверка порта (широкий kill python.exe НЕ используется — пункт 30) ═══════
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
echo ══════════════════════════════════════════════
pause
