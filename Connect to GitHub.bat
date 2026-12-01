@echo off
title Falar - put it online for phones
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\connect-github.ps1"
if errorlevel 1 (
  echo.
  echo Not done. Read the lines above.
)
pause
