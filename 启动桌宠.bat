@echo off
setlocal
set "ROOT=%~dp0"
set "ELECTRON_EXE=%ROOT%node_modules\electron\dist\electron.exe"
set "VBS_LAUNCHER=%ROOT%静默启动桌宠.vbs"

if not exist "%ELECTRON_EXE%" (
  echo [Momo and Yuki] Electron is not installed.
  echo Please run: npm.cmd ci
  pause
  exit /b 1
)

if exist "%VBS_LAUNCHER%" (
  start "" wscript.exe "%VBS_LAUNCHER%"
  exit /b 0
)

start "" "%ELECTRON_EXE%" "%ROOT%"
exit /b 0
