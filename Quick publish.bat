@echo off
title Falar - quick publish
cd /d "%~dp0"
rem One click: small update, no questions. Optional note:  Quick publish.bat "New family lesson"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\publish-update.ps1" -Quick -Notes "%~1"
if errorlevel 1 (
  echo.
  echo Not published. Read the lines above ^(also saved in dist\publish-log.txt^).
  pause
  exit /b 1
)
echo.
echo This window closes in 5 seconds...
timeout /t 5 >nul
