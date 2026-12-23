@echo off
title QURTOP — Sayt + Telegram Bot
cd /d "%~dp0"
start "QURTOP Telegram Bot" /min cmd /c "python bot\qurtop_bot.py"
npm run build
npx vite --host 0.0.0.0
pause
