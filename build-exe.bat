@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "MODE=fast"
set "CLEAN="
set "QUIET="
set "AUTO_ICON="
set "GOOGLE_MODE="
if "%~1"=="" goto menu
:args
if "%~1"=="" goto start
if /i "%~1"=="--release" set "MODE=release"
if /i "%~1"=="--fast" set "MODE=fast"
if /i "%~1"=="--clean" set "CLEAN=1"
if /i "%~1"=="--no-pause" set "QUIET=1"
if /i "%~1"=="--default-icon" set "AUTO_ICON=1"
if /i "%~1"=="--offline" set "GOOGLE_MODE=--offline"
shift
goto args
:menu
echo.
echo ===== ZalupaMusic 0.6.10: выбор сборки =====
echo [1] Быстрая сборка ^(для разработки^)
echo [2] Полная оптимизация ^(для релиза^)
echo [3] Чистая сборка ^(быстрый режим, dist сохраняется^)
echo [0] Выход
echo.
choice /c 1230 /n /m "Выберите режим: "
if errorlevel 255 goto menu_fail
if errorlevel 4 goto cancel
if errorlevel 3 goto menu_clean
if errorlevel 2 goto menu_release
if errorlevel 1 goto start
goto cancel
:menu_clean
set "CLEAN=1"
goto start
:menu_release
set "MODE=release"
goto start
:menu_fail
echo Не удалось открыть меню выбора.
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 1
:cancel
cd /d "%TEMP%"
exit /b 0
:start
echo ===== ZalupaMusic: сборка Windows =====
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\project-processes.ps1" -Mode Check
if errorlevel 1 goto fail
where node >nul 2>nul
if errorlevel 1 (echo Node.js не найден. Установи Node.js.& goto fail)
where cargo >nul 2>nul
if errorlevel 1 (echo Rust не найден. Установи Rust через rustup.& goto fail)
if defined VCToolsInstallDir goto check_link
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if exist "%VSWHERE%" for /f "usebackq delims=" %%V in (`"%VSWHERE%" -latest -prerelease -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "ZM_VS=%%V"
if defined ZM_VS call "%ZM_VS%\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64
:check_link
where cl.exe >nul 2>nul || goto missing_msvc
where link.exe >nul 2>nul || goto missing_msvc
goto msvc_ready
:missing_msvc
echo Установи Visual Studio Build Tools: «Разработка классических приложений на C++», MSVC x64/x86 и Windows SDK.
goto fail
:msvc_ready
node scripts\google-build.cjs %GOOGLE_MODE% --configure-only --preflight
if errorlevel 1 goto fail
node scripts\cargo-preflight.cjs
if errorlevel 1 goto fail
node scripts\prepare-studio-font.cjs
if defined CLEAN (
    echo Очистка локальных результатов сборки...
    if exist node_modules rmdir /s /q node_modules
    if exist "src-tauri\.zm-build-cache" rmdir /s /q "src-tauri\.zm-build-cache"
    if exist .zm-build-cache rmdir /s /q .zm-build-cache
    if exist "src-tauri\target" rmdir /s /q "src-tauri\target"
)
echo [1/4] Проверка зависимостей...
node scripts\build-cache.cjs check deps exe
if not errorlevel 1 goto deps_ok
call npm ci --prefer-offline --no-audit --no-fund
if errorlevel 1 goto fail
node scripts\build-cache.cjs mark deps exe
if errorlevel 1 echo Кэш зависимостей не сохранён.
goto icon
:deps_ok
echo Зависимости уже установлены.
:icon
set "ZM_ICON=default"
if defined AUTO_ICON goto icon_check
call scripts\choose-app-icon.bat
if errorlevel 1 goto fail
:icon_check
echo [2/4] Проверка значка приложения...
node scripts\build-cache.cjs check exe-icon exe "%ZM_ICON%"
if not errorlevel 1 goto icon_ok
call npm run tauri -- icon "src\brand-icons\%ZM_ICON%.png"
if errorlevel 1 goto fail
node scripts\build-cache.cjs mark exe-icon exe "%ZM_ICON%"
if errorlevel 1 echo Кэш значков не сохранён.
goto build
:icon_ok
echo Значок не изменился.
:build
echo [3/4] Компиляция EXE...
if /i "%MODE%"=="release" goto release
rem Separate targets keep the fast and full-release caches independent.
set "CARGO_TARGET_DIR=%CD%\src-tauri\target\fast"
set "CARGO_PROFILE_RELEASE_LTO=false"
set "CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16"
set "CARGO_PROFILE_RELEASE_INCREMENTAL=true"
echo Быстрый режим: инкрементальная компиляция Rust.
goto compile
:release
set "CARGO_TARGET_DIR=%CD%\src-tauri\target"
set "CARGO_PROFILE_RELEASE_LTO=true"
set "CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1"
set "CARGO_PROFILE_RELEASE_INCREMENTAL=false"
echo Релизный режим: полная оптимизация размера.
:compile
node scripts\google-build.cjs %GOOGLE_MODE%
if errorlevel 1 goto fail
echo [4/4] Упаковка...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\project-processes.ps1" -Mode Check
if errorlevel 1 goto fail
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\publish-exe.ps1" -Source "%CARGO_TARGET_DIR%\release\zalupamusic.exe"
if errorlevel 1 goto fail
echo.
echo Готово! dist\ZalupaMusic.exe и dist\ZalupaMusic.zip
if not defined QUIET explorer dist
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 0
:fail
echo.
echo Ошибка сборки. Проверь сообщения выше.
cd /d "%TEMP%"
if not defined QUIET pause
exit /b 1
