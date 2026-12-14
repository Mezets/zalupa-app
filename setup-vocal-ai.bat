@echo off
setlocal
cd /d "%~dp0"
node scripts\prepare-vocal-ai.cjs %*
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" echo AI setup failed. Check internet and Node.js.
pause
exit /b %RC%
