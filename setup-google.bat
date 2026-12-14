@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not "%~1"=="" set "ZM_GOOGLE_OAUTH_JSON=%~1"
if not defined ZM_GOOGLE_OAUTH_JSON set /p "ZM_GOOGLE_OAUTH_JSON=Путь к прежнему Desktop OAuth JSON (один раз): "
if not defined ZM_GOOGLE_OAUTH_JSON exit /b 1
set "ZM_GOOGLE_OAUTH_JSON=%ZM_GOOGLE_OAUTH_JSON:"=%"
set "ZM_YOUTUBE_DESKTOP_CLIENT_ID="
set "ZM_YOUTUBE_DESKTOP_CLIENT_SECRET="
node scripts\google-build.cjs --configure-only
if errorlevel 1 (pause & exit /b 1)
echo Конфигурация сохранена. Теперь запускай build-exe.bat.
pause
