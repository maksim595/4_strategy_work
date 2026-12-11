@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

set "PORT=8082"
set "HTML_FILE=multi_bot_026.html"
set "PID_FILE=%~dp0python_server.pid"

if not exist "%~dp0%HTML_FILE%" (
    echo [ERROR] Файл "%HTML_FILE%" не найден
    pause
    exit /b 1
)

REM ═══════ Проверка: порт занят? ═══════
netstat -ano | findstr ":%PORT% " | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo [WARN] Порт %PORT% уже занят. Проверьте: netstat -ano ^| findstr :%PORT%
    pause
    exit /b 1
)

REM ═══════ Поиск Python ═══════
where python >nul 2>nul && (set "PY=python") || (
    where py >nul 2>nul && (set "PY=py -3") || (
        echo [ERROR] Python не найден
        pause
        exit /b 1
    )
)

echo.
echo 🚀 Запуск Python http.server на http://localhost:%PORT%
echo 📁 Папка: %~dp0
echo 🐍 Python: %PY%
echo ⏹️  Остановка: bot_stop_python.bat
echo.
echo ⚠️  ВАЖНО: этот сервер статический, БЕЗ прокси /yahoo.
echo     Источник US Stocks (Yahoo) работает только через PowerShell-сервер
echo     (bot_start.bat, порт 8084). Здесь доступен только Binance crypto.
echo.

REM ═══════ Автооткрытие браузера через 2 сек ═══════
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%/%HTML_FILE%"

cd /d "%~dp0"

REM ═══════ Запуск Python с сохранением PID (Start-Process -PassThru, без wmic) ═══════
REM Ветки через goto: путь содержит скобки "(2)" — внутри if-блоков они ломают парсинг
if "%PY%"=="python" goto ps_python
set "PSCMD=(Start-Process -FilePath 'py' -ArgumentList '-3','-m','http.server','%PORT%' -WorkingDirectory '%~dp0' -WindowStyle Hidden -PassThru).Id"
goto ps_run
:ps_python
set "PSCMD=(Start-Process -FilePath 'python' -ArgumentList '-m','http.server','%PORT%' -WorkingDirectory '%~dp0' -WindowStyle Hidden -PassThru).Id"
:ps_run
for /f %%P in ('powershell -NoProfile -Command "!PSCMD!"') do set "PID=%%P"
if "!PID!"=="" goto pid_warn
echo !PID! > "%PID_FILE%"
echo ✅ Python-сервер запущен. PID=!PID! сохранён в %PID_FILE%
goto pid_done
:pid_warn
echo [WARN] Не удалось получить PID процесса — остановка пойдёт по порту %PORT%
:pid_done

echo.
echo ⏹️ Для остановки: bot_stop_python.bat
echo.
pause
