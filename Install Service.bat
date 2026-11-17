@echo off
:: Installs Status Light as a Windows service (auto-starts at boot, runs hidden).
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator rights...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)
cd /d "%~dp0"
if not exist node_modules\node-windows call npm install
echo Opening port 3000 in Windows Firewall...
netsh advfirewall firewall delete rule name="Status Light" >nul 2>&1
netsh advfirewall firewall add rule name="Status Light" dir=in action=allow protocol=TCP localport=3000
node service\install-service.js
echo.
pause
