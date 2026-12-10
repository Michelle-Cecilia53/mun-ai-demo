@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=%~dp0.venv\Scripts\python.exe"
if not exist "%PYTHON%" (
    echo Python environment missing. See README.md for backend setup.
    pause
    exit /b 1
)
curl.exe --silent --fail --max-time 2 http://127.0.0.1:8000/api/v1/health >nul 2>&1
if not errorlevel 1 (
    echo Backend is already running at http://127.0.0.1:8000/docs
    pause
    exit /b 0
)
"%PYTHON%" -m alembic -c backend/alembic.ini upgrade head
if errorlevel 1 goto failed
echo API docs: http://127.0.0.1:8000/docs
echo Press Ctrl+C to stop the backend.
"%PYTHON%" -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
if errorlevel 1 goto failed
exit /b 0

:failed
echo Backend startup failed. See the error above.
pause
exit /b 1
