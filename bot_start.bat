@echo off
chcp 65001 >nul
setlocal
set "PORT=8084"
set "HTML_FILE=multi_bot_027.html"
set "PID_FILE=%~dp0server.pid"

if not exist "%~dp0%HTML_FILE%" (
    echo [ERROR] Файл "%HTML_FILE%" не найден
    pause
    exit /b 1
)

netstat -ano | findstr ":%PORT% " | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo [WARN] Порт %PORT% уже занят
    pause
    exit /b 1
)

echo.
echo 🚀 Запуск PowerShell-сервера на http://localhost:%PORT%
echo 📁 Папка: %~dp0
echo.

REM Автооткрытие браузера
start "" cmd /c "ping -n 3 127.0.0.1 >nul && start http://localhost:%PORT%/%HTML_FILE%"

REM Запуск server.ps1 в новом окне PowerShell
start "BOT_SERVER_%PORT%" powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0server.ps1" -Port %PORT% -Root "%~dp0." -Quiet

REM Подождать и найти PID нового PowerShell (goto-ветки: путь со скобками "(2)" ломает for-блоки)
ping -n 3 127.0.0.1 >nul
set "SRV_PID="
for /f "tokens=2" %%P in ('tasklist /FI "WINDOWTITLE eq BOT_SERVER_%PORT%*" /FO LIST ^| findstr "PID:"') do set "SRV_PID=%%P"
if defined SRV_PID goto pid_ok
echo [WARN] Не удалось определить PID сервера - остановка пойдёт по заголовку окна
goto after_pid
:pid_ok
echo %SRV_PID%>"%PID_FILE%"
echo ✅ Сервер запущен. PID=%SRV_PID% сохранён в %PID_FILE%
:after_pid

echo.
echo ⏹️ Для остановки: bot_stop_powershell.bat
pause