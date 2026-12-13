@echo off
setlocal
set "ROOT=%~dp0"
if not exist "%ROOT%node_modules\electron\dist\electron.exe" (
  echo [Momo and Yuki] Electron is not installed.
  echo Please run: npm.cmd install --save-dev electron
  pause
  exit /b 1
)
for %%F in ("%ROOT%*.vbs") do (
  start "" wscript.exe "%%~fF"
  goto :launched
)
echo [Momo and Yuki] Silent launcher not found.
pause
exit /b 1
:launched
exit /b 0
