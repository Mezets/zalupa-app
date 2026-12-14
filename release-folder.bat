@echo off
setlocal
chcp 65001 >nul
cd /d "%TEMP%"
echo ===== ZalupaMusic: освобождение папки =====
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\project-processes.ps1" -Mode Release
set "RESULT=%errorlevel%"
echo.
echo Закройте другие консоли, редакторы и окна, открытые в папке проекта.
echo Если ранее использовали Gradle Daemon, дождитесь его завершения или закройте его через свой Gradle.
echo Права доступа Windows не изменяются.
pause
exit /b %RESULT%
