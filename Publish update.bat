@echo off
title Falar - publish an update
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\publish-update.ps1"
if errorlevel 1 (
  echo.
  echo Not published. Read the lines above ^(also saved in dist\publish-log.txt^).
)
pause
