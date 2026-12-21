@echo off
rem SPDX-License-Identifier: Apache-2.0
rem Double-click to set the look (colours and type) of the Model Smoother page. Nothing here goes on the web.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0set-look.ps1" %*
echo.
pause
