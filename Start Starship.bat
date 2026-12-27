@echo off
title Starship Simulator - keep this window open
cd /d "%~dp0"
echo Keep this window open while you use Starship Simulator. Close it to quit.
echo.
start "" http://localhost:8417
node server.mjs
pause
