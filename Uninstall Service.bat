@echo off
:: Removes the Status Light Windows service and its firewall rule.
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator rights...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)
cd /d "%~dp0"
node service\uninstall-service.js
netsh advfirewall firewall delete rule name="Status Light" >nul 2>&1
echo.
pause
