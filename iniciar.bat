@echo off
title MIPRES - Reporte de Suministro por lotes
cd /d "%~dp0"

echo.
echo   Iniciando la herramienta MIPRES - Suministro por lotes...
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] No se encontro Node.js en este equipo.
  echo   Descargalo gratis en https://nodejs.org  ^(version LTS^) e instala.
  echo   Luego vuelve a abrir este archivo.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo   Instalando componentes por primera vez ^(requiere internet, ~1 min^)...
  call npm install --omit=dev
  echo.
)

node servidor.js

echo.
echo   El servidor se detuvo. Puedes cerrar esta ventana.
pause
