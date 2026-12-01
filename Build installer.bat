@echo off
title Falar - build the installer
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\build-installer.ps1"
if errorlevel 1 (
  echo.
  echo Something went wrong. The details are in dist\build-log.txt
)
pause
