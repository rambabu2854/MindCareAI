@echo off
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" "%~dp0setup.cjs"
  pause
  exit /b
)
where node >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" (
    "C:\Program Files\nodejs\node.exe" "%~dp0setup.cjs"
  ) else (
    echo Install Node.js 22 or 24 LTS, then try again.
  )
) else (
  node "%~dp0setup.cjs"
)
pause

