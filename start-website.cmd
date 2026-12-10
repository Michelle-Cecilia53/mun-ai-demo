@echo off
setlocal
cd /d "%~dp0"
curl.exe -fsS --max-time 2 http://127.0.0.1:8000/api/v1/health >nul 2>&1
if errorlevel 1 start "MUN.AI Backend" "%~dp0start-backend.cmd"
curl.exe -fsS --max-time 2 http://127.0.0.1:3000/ >nul 2>&1
if not errorlevel 1 (
    start "" http://127.0.0.1:3000/
    exit /b 0
)
set "BACKEND_URL=http://127.0.0.1:8000"
set "NEXT_PUBLIC_STATIC_DEMO=0"
set "NEXT_PUBLIC_DEMO_BASE="
set "MUN_NEXT_DIST_DIR=.next-local"
cd frontend
echo Open http://127.0.0.1:3000/ when Next.js is ready.
call npm.cmd run dev -- --port 3000
if errorlevel 1 pause
