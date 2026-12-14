@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo ===== ZalupaMusic: сборка всех файлов релиза =====
echo.
echo ### 1/3 exe
cd /d "%~dp0"
call "%~dp0build-exe.bat" --release --no-pause --default-icon
if errorlevel 1 goto fail
echo.
echo ### 2/3 apk
cd /d "%~dp0"
call "%~dp0build-apk.bat" --no-pause
if errorlevel 1 goto fail
echo.
echo ### 3/3 adb package
cd /d "%~dp0"
call "%~dp0pack-adb.bat" --no-pause
if errorlevel 1 goto fail
echo.
echo ================================================
echo Готово! Файлы релиза GitHub находятся в dist:
echo    dist\ZalupaMusic.exe
echo    dist\ZalupaMusic.apk
echo    dist\ZalupaMusic-ADB.zip
echo ================================================
explorer "%~dp0dist"
cd /d "%TEMP%"
pause
exit /b 0
:fail
echo.
echo Ошибка одного из этапов. Проверь сообщения выше.
cd /d "%TEMP%"
pause
exit /b 1
