@echo off
chcp 65001 >nul
title Kortex
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 programm\start.py
  goto ende
)
python --version >nul 2>nul
if not errorlevel 1 (
  python programm\start.py
  goto ende
)
echo Python fehlt noch. Hol es dir kostenlos auf https://www.python.org/downloads/
echo Beim Installieren unten den Haken bei "Add python.exe to PATH" setzen, danach diese Datei noch einmal starten.
:ende
pause
