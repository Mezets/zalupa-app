@echo off
setlocal
set "ADB=adb.exe"
if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if defined ANDROID_HOME if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if /i "%~1"=="pair" goto pair
if /i "%~1"=="connect" goto connect
if /i "%~1"=="install" goto install
echo wifi-adb.bat pair IP:PAIR_PORT
echo wifi-adb.bat connect IP:DEBUG_PORT
echo wifi-adb.bat install IP:DEBUG_PORT "path\app.apk"
exit /b 1
:pair
if "%~2"=="" exit /b 1
"%ADB%" pair "%~2"
exit /b %errorlevel%
:connect
if "%~2"=="" exit /b 1
"%ADB%" connect "%~2"
exit /b %errorlevel%
:install
if "%~2"=="" exit /b 1
if not exist "%~3" exit /b 1
"%ADB%" -s "%~2" install -r "%~3"
exit /b %errorlevel%
