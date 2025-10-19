# Kill any existing processes
Get-Process | Where-Object {$_.Name -eq "electron"} | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# Navigate and launch
Set-Location "C:\dev\avtheory_sim_win"
npm run dev
