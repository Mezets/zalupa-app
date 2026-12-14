@echo off
cd /d "%~dp0"
echo ===== ZalupaMusic: installing ADB =====
set "DEST=%LOCALAPPDATA%\ZalupaMusic\adb"
if not exist "adb.exe" (
  echo adb.exe not found next to this file. Unpack the whole zip first, then run again.
  pause
  exit /b 1
)
mkdir "%DEST%" 2>nul
copy /y "adb.exe" "%DEST%\" >nul
copy /y "AdbWinApi.dll" "%DEST%\" >nul
copy /y "AdbWinUsbApi.dll" "%DEST%\" >nul
if errorlevel 1 (
  echo Copy failed. Close ZalupaMusic and try again.
  pause
  exit /b 1
)
"%DEST%\adb.exe" kill-server >nul 2>nul
echo.
echo DONE. ADB is installed to: %DEST%
echo Restart ZalupaMusic, open the Phone tab and connect the phone with a USB cable.
pause
