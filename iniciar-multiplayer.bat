@echo off
chcp 65001 >nul
title ZarabatanaZ - Multiplayer (Cloudflare Tunnel)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-multiplayer.ps1"
pause
