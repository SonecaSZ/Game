@echo off
title OpenCode Telegram Bot
color 0A

set "BOT=%APPDATA%\npm\node_modules\@artickc\opencode-telegram-bot"
set "PATH=%APPDATA%\npm;%PATH%"

cd /d "C:\Projetos\Jogo"

echo ========================================
echo       OPENCODE TELEGRAM BOT
echo ========================================
echo.
echo Projeto: C:\Projetos\Jogo
echo Iniciando bot...
echo.

cd /d "%BOT%"

call npm start

echo.
echo O bot foi encerrado.
pause
