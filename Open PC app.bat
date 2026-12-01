@echo off
title Falar
cd /d "%~dp0"
rem Opens the Falar PC app straight from this folder (no install), for testing changes.
if not exist "desktop\electron\electron.exe" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\get-engine.ps1" >nul
if not exist "desktop\electron\electron.exe" (
  echo Could not find the app engine. Run "Build installer.bat" to see why.
  pause
  exit /b 1
)
start "" "desktop\electron\electron.exe" "%~dp0desktop"
