@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   Gestionale Finanza Personale - Avvio Docker
echo ============================================
echo.

where docker >nul 2>nul
if errorlevel 1 (
    echo [ERRORE] Docker non risulta installato o non e' nel PATH.
    echo Installa Docker Desktop da https://www.docker.com/products/docker-desktop/
    echo poi riprova.
    pause
    exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
    echo Docker Desktop non sembra avviato: provo ad aprirlo...
    start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    echo Attendo che Docker sia pronto, puo' richiedere fino a un minuto...
    :waitdocker
    timeout /t 3 >nul
    docker info >nul 2>nul
    if errorlevel 1 goto waitdocker
    echo Docker e' pronto.
)

echo.
echo Costruisco e avvio i container (database, backend, webapp)...
echo (la prima volta puo' richiedere qualche minuto)
echo.
docker compose up -d --build
if errorlevel 1 (
    echo.
    echo [ERRORE] Avvio dei container fallito. Controlla i messaggi sopra.
    pause
    exit /b 1
)

echo.
echo Attendo che la webapp sia pronta su http://localhost:3000 ...
set count=0
:waitapp
set STATUS=
for /f %%S in ('curl -s -o nul -w "%%{http_code}" http://localhost:3000 2^>nul') do set STATUS=%%S
if "!STATUS!"=="200" goto ready
set /a count+=1
if !count! GEQ 90 (
    echo La webapp sta impiegando piu' tempo del previsto: apro comunque il browser...
    goto ready
)
timeout /t 2 >nul
goto waitapp

:ready
start "" "http://localhost:3000"
echo.
echo Fatto! La webapp e' stata aperta nel browser.
echo.
echo Per fermare tutto in seguito: apri questa cartella in un terminale
echo ed esegui "docker compose down".
echo.
pause
exit /b 0
