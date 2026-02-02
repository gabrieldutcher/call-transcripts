# Start Krisp transcript auto-save: webhook server + public tunnel
# Transcripts are saved to: ...\Call Transcripts\transcripts\
# Close both windows to stop the automation.

$ProjectDir = "C:\Users\GabrielWeeks\Desktop\Cursor Projects\Call Transcripts"
$Port = 3847

Write-Host "Starting Krisp transcript automation..." -ForegroundColor Cyan
Write-Host ""

# Start webhook server in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$ProjectDir'; Write-Host 'Webhook server - leave this window open' -ForegroundColor Green; npm start"

Start-Sleep -Seconds 2

# Start tunnel in another new window (URL will appear there)
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$ProjectDir'; Write-Host 'Tunnel - copy the URL below and add /krisp-webhook for Krisp' -ForegroundColor Green; npx --yes localtunnel --port $Port"

Write-Host "Two windows opened:" -ForegroundColor Yellow
Write-Host "  1. Webhook server (receives transcripts)"
Write-Host "  2. Tunnel (shows your public URL)"
Write-Host ""
Write-Host "In the TUNNEL window: copy the https://....loca.lt URL, then in Krisp set:"
Write-Host "  Webhook URL = that URL + /krisp-webhook"
Write-Host "  Example: https://something.loca.lt/krisp-webhook"
Write-Host ""
Write-Host "Transcripts save to: $ProjectDir\transcripts\" -ForegroundColor Cyan
Write-Host "Leave both windows open for auto-save to work. Close them to stop." -ForegroundColor Gray
