@echo off
set "ZM_ICON=default"
echo.
echo Значок приложения:
echo 1 Обычный      2 Светлый      3 Тёмный
echo 4 Снежный      5 Летний       6 Осенний
echo 7 Хэллоуин     8 Дождь        9 Новый год
choice /c 123456789 /n /m "Выбери значок [1-9]: "
if errorlevel 255 exit /b 1
if errorlevel 9 (set "ZM_ICON=newyear"& exit /b 0)
if errorlevel 8 (set "ZM_ICON=rain"& exit /b 0)
if errorlevel 7 (set "ZM_ICON=halloween"& exit /b 0)
if errorlevel 6 (set "ZM_ICON=autumn"& exit /b 0)
if errorlevel 5 (set "ZM_ICON=summer"& exit /b 0)
if errorlevel 4 (set "ZM_ICON=snow"& exit /b 0)
if errorlevel 3 (set "ZM_ICON=dark"& exit /b 0)
if errorlevel 2 (set "ZM_ICON=light"& exit /b 0)
if errorlevel 1 exit /b 0
exit /b 1
