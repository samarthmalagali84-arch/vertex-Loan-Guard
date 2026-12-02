@echo off
setlocal enabledelayedexpansion
title VERTEX - Deals With Scams (Launcher)

echo =======================================================
echo          VERTEX - Deals With Scams (Launcher)
echo =======================================================
echo.

rem 1. Ensure working directory is the project directory
cd /d "%~dp0"
echo [Working Directory] %CD%
echo.

rem 2. Check Node.js and npm
echo [1/5] Checking environment...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not found in PATH.
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] npm is not installed or not found in PATH.
    pause
    exit /b 1
)

rem 3. Check dependencies
echo [2/5] Checking dependencies...
if not exist "node_modules\" (
    echo node_modules not found. Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
)

rem 4. Prevent duplicate / orphaned processes on ports 3000, 3050, 3001
echo [3/5] Cleaning up existing port processes...
node scripts/clean_ports.cjs

rem 5. Launch services in separate dedicated windows so logs and errors stay visible
echo [4/5] Launching VERTEX microservices...

echo   - Starting Backend API on port 3050...
start "VERTEX Backend (Port 3050)" cmd /k node backend/server.js

echo   - Starting AnythingLLM on port 3001...
start "VERTEX AnythingLLM (Port 3001)" cmd /k node scripts/start_anythingllm.cjs

echo   - Starting Next.js Frontend on port 3000...
start "VERTEX Frontend (Port 3000)" cmd /k npm run dev

rem 6. Wait for all services to become healthy before opening browser
echo.
echo [5/5] Waiting for services to initialize...
node scripts/wait_for_services.cjs

if %errorlevel% neq 0 (
    echo.
    echo [WARNING] One or more services took longer than expected to initialize.
    echo Please check the individual service terminal windows for error messages.
)

rem 7. Open browser to the correct modern VERTEX Next.js frontend
echo.
echo =======================================================
echo          VERTEX SERVICES SUCCESSFULLY STARTED
echo =======================================================
echo   - Web Application (Frontend): http://localhost:3000
echo   - Backend API Service:        http://localhost:3050
echo   - AnythingLLM and RAG Engine: http://localhost:3001
echo =======================================================
echo.
echo Opening browser at http://localhost:3000...
start http://localhost:3000

rem 8. Keep launcher open until user chooses to stop
echo.
echo NOTE: Do not close the service terminal windows while using VERTEX.
if not defined VERTEX_NO_PAUSE (
    echo Press any key to stop all VERTEX services and exit.
    pause >nul
    echo Stopping VERTEX services...
    node scripts/clean_ports.cjs
    echo All VERTEX services stopped.
) else (
    echo [VERTEX Launcher] Services started successfully in background windows.
)
