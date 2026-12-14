@echo off
setlocal
chcp 65001 >nul
set "CLEAN="
set "QUIET="
set "DAEMON=--no-daemon"
set "SIGNING_REPORT="
:args
if "%~1"=="" goto start
if /i "%~1"=="--clean" set "CLEAN=1"
if /i "%~1"=="--no-pause" set "QUIET=1"
if /i "%~1"=="--daemon" set "DAEMON=--daemon"
if /i "%~1"=="--signing-report" set "SIGNING_REPORT=1"
shift
goto args
:start
cd /d "%~dp0android-app"
echo ===== ZalupaMusic: сборка Android APK =====
where node >nul 2>nul
if errorlevel 1 (echo Node.js не найден.& goto fail)
if defined CLEAN (
    if exist node_modules rmdir /s /q node_modules
    if exist .zm-build-cache rmdir /s /q .zm-build-cache
)

rem ---- search for JDK 17 or 21 (Gradle does not work with newer Java) ----
set "JDK="
if defined JAVA_HOME call :try "%JAVA_HOME%"
if not defined JDK if exist ".zm-build-cache\jdk-path.txt" for /f "usebackq delims=" %%L in (".zm-build-cache\jdk-path.txt") do call :try "%%L"
if not defined JDK if exist "%~dp0jdk-path.txt" for /f "usebackq delims=" %%L in ("%~dp0jdk-path.txt") do call :try "%%L"
if not defined JDK for %%P in ("%ProgramFiles%\Android\Android Studio\jbr" "%ProgramFiles%\Android\Android Studio\jre" "%LOCALAPPDATA%\Programs\Android Studio\jbr" "%ProgramFiles%\Android\Android Studio Preview\jbr") do call :try "%%~P"
if not defined JDK for /d %%D in ("%ProgramFiles%\Eclipse Adoptium\jdk-21*" "%ProgramFiles%\Eclipse Adoptium\jdk-17*" "%ProgramFiles%\Microsoft\jdk-21*" "%ProgramFiles%\Java\jdk-21*" "%ProgramFiles%\Java\jdk-17*") do call :try "%%~D"
if not defined JDK for %%R in ("%ProgramFiles%\Android" "%LOCALAPPDATA%\Programs" "%LOCALAPPDATA%\JetBrains" "%ProgramFiles%\JetBrains" "%ProgramFiles%\Eclipse Adoptium" "%ProgramFiles%\Microsoft" "%ProgramFiles%\Java") do if not defined JDK if exist "%%~R" for /f "delims=" %%F in ('where /r "%%~R" java.exe 2^>nul') do if not defined JDK call :tryexe "%%F"

if defined JDK goto java_ok
echo.
echo [!] Не найден JDK 17 или 21.
echo     Установи JDK 21 и повтори запуск:
echo       winget install EclipseAdoptium.Temurin.21.JDK
goto fail

:java_ok
set "JAVA_HOME=%JDK%"
echo Используется JDK: "%JAVA_HOME%"
if not exist .zm-build-cache mkdir .zm-build-cache
node -e "require('fs').writeFileSync('.zm-build-cache/jdk-path.txt', process.env.JAVA_HOME + '\n')"
if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"

echo [1/6] Проверка зависимостей...
node ..\scripts\build-cache.cjs check deps apk
if not errorlevel 1 goto deps_ok
call npm ci --prefer-offline --no-audit --no-fund
if errorlevel 1 goto fail
node ..\scripts\build-cache.cjs mark deps apk
if errorlevel 1 echo Кэш зависимостей не сохранён.
goto web
:deps_ok
echo Зависимости уже установлены.
:web

echo [2/6] Сборка веб-части...
call npm run web
if errorlevel 1 goto fail

echo [3/6] Подготовка Android-проекта...
if exist "android\gradlew.bat" if exist "android\app\src\main\AndroidManifest.xml" goto have_android
call npx --no-install cap add android
if errorlevel 1 goto fail
:have_android

echo [4/6] Значки и манифест...
set "ZM_ICON=default"
rem Desktop icon is chosen in app settings (activity-alias), base icon is always Standard
if not exist "icon-build" mkdir "icon-build"
copy /y "brand-icons\%ZM_ICON%.png" "icon-build\logo.png" >nul
if errorlevel 1 goto fail
node ..\scripts\build-cache.cjs check apk-icon apk default
if not errorlevel 1 goto icon_ok
call npx --no-install capacitor-assets generate --android --assetPath icon-build
if errorlevel 1 goto fail
node ..\scripts\build-cache.cjs mark apk-icon apk default
if errorlevel 1 echo Кэш значков не сохранён.
goto patch
:icon_ok
echo Значки не изменились.
:patch
call node scripts\patch-android.js
if errorlevel 1 goto fail

echo [5/6] Синхронизация Capacitor...
call npx --no-install cap sync android
if errorlevel 1 goto fail

echo [6/6] Компиляция APK...
cd android
if defined SIGNING_REPORT goto signing_report
if defined CLEAN (
    call gradlew.bat %DAEMON% --console=plain clean
    if errorlevel 1 goto fail
)
if defined CLEAN goto clean_build
call gradlew.bat %DAEMON% --build-cache --console=plain assembleDebug
if errorlevel 1 goto fail
goto apk_done
:clean_build
call gradlew.bat %DAEMON% --no-build-cache --console=plain assembleDebug
if errorlevel 1 goto fail
:apk_done
cd ..

if not exist "..\dist" mkdir "..\dist"
copy /y "android\app\build\outputs\apk\debug\app-debug.apk" "..\dist\ZalupaMusic.apk" >nul
if errorlevel 1 goto fail

echo.
echo Готово! APK: dist\ZalupaMusic.apk
echo Скопируй APK на телефон и установи.
if not defined QUIET explorer "..\dist"
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 0

:signing_report
call gradlew.bat %DAEMON% --console=plain signingReport
if errorlevel 1 goto fail
echo.
echo Google Cloud: use SHA1 for Variant debug and package com.zalupamusic.app.
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 0

:fail
echo.
echo Ошибка сборки. Проверь сообщения выше.
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 1

rem ---- helpers ----
:try
if defined JDK exit /b 0
if not exist "%~1\bin\java.exe" exit /b 0
set "JOK="
"%~1\bin\java.exe" -version 2>&1 | findstr /c:"version \"21." /c:"version \"17." >nul && set "JOK=1"
if defined JOK set "JDK=%~1"
exit /b 0

:tryexe
for %%G in ("%~dp1..") do call :try "%%~fG"
exit /b 0
