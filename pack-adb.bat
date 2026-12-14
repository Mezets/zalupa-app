@echo off
setlocal
chcp 65001 >nul
set "QUIET="
if /i "%~1"=="--no-pause" set "QUIET=1"
cd /d "%~dp0"
echo ===== ZalupaMusic: упаковка ADB для релиза GitHub =====
set "WORK=%TEMP%\zm-adb-pack"
if exist "%WORK%" rmdir /s /q "%WORK%"
mkdir "%WORK%\pkg"
echo [1/3] Загрузка Android Platform-Tools...
powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile '%WORK%\pt.zip'"
if errorlevel 1 goto fail
echo [2/3] Распаковка...
powershell -NoProfile -Command "Expand-Archive -Force '%WORK%\pt.zip' '%WORK%\x'"
if errorlevel 1 goto fail
copy /y "%WORK%\x\platform-tools\adb.exe" "%WORK%\pkg\" >nul
copy /y "%WORK%\x\platform-tools\AdbWinApi.dll" "%WORK%\pkg\" >nul
copy /y "%WORK%\x\platform-tools\AdbWinUsbApi.dll" "%WORK%\pkg\" >nul
if not exist "%WORK%\pkg\adb.exe" goto fail
copy /y "install-adb.bat" "%WORK%\pkg\install-adb.bat" >nul
if errorlevel 1 goto fail
echo [3/3] Создание ZIP...
if not exist dist mkdir dist
if exist "dist\ZalupaMusic-ADB.zip" del "dist\ZalupaMusic-ADB.zip"
powershell -NoProfile -Command "Compress-Archive -Force -Path '%WORK%\pkg\*' -DestinationPath 'dist\ZalupaMusic-ADB.zip'"
if errorlevel 1 goto fail
rmdir /s /q "%WORK%"
echo.
echo Готово! dist\ZalupaMusic-ADB.zip
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 0
:fail
echo.
echo Ошибка упаковки. Проверь сообщения выше.
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 1
