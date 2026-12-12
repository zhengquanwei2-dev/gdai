@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restart-verified.ps1" %*
set "gdai_exit=%errorlevel%"
if not "%gdai_exit%"=="0" if "%~1"=="" pause
exit /b %gdai_exit%
