# SPDX-License-Identifier: Apache-2.0
# Starts the look editor's small local server (hidden), opens Chrome on it, and stops the server when you close that Chrome window.
# -Check: start the server, test that it answers, stop it, and say what happened (no browser).
param([switch]$Check, [int]$Port = 8766)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$url = "http://127.0.0.1:$Port/admin/"

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { Write-Host "Node.js was not found on this computer, so the look editor cannot start. Install Node.js, then try again."; exit 1 }
$busy = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) { Write-Host "Something is already using port $Port. If it is an earlier look editor, close its Chrome window or end the 'node' program that is listening on that port, then try again."; exit 1 }

Write-Host "Starting the look editor (nothing leaves this computer)..."
$server = Start-Process -FilePath $node -ArgumentList @('scripts/admin-server.mjs', "$Port") -WorkingDirectory $repo -WindowStyle Hidden -PassThru
try {
  $up = $false
  for ($i = 0; $i -lt 50 -and -not $up; $i++) {
    Start-Sleep -Milliseconds 200
    try { $up = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $up = $false }
  }
  if (-not $up) { Write-Host "The look editor did not start. Nothing was changed."; exit 1 }
  if ($Check) { Write-Host "Check passed: the look editor started at $url and answered. Stopping it now."; return }

  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $chrome) { Write-Host "Chrome was not found. Open $url in Chrome yourself. Press Enter here when you are done, and the editor will stop."; Read-Host | Out-Null; return }
  # A profile of its own, so this window is separate from your everyday Chrome and we can tell when you close it.
  $profile = Join-Path $env:LOCALAPPDATA 'model-smoother-look-editor'
  Write-Host "Chrome is opening the look editor. Click the small bread button at the top right. Publish saves the look into the site files."
  Write-Host "Close that Chrome window when you are finished; the editor stops by itself."
  $browser = Start-Process -FilePath $chrome -ArgumentList @("--user-data-dir=$profile", '--no-first-run', '--no-default-browser-check', '--new-window', $url) -PassThru
  $browser.WaitForExit()
  Start-Sleep -Seconds 2   # Chrome may hand the window to a helper process; wait until none of its windows for this profile remain
  while (Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" | Where-Object { $_.CommandLine -like "*$profile*" }) { Start-Sleep -Seconds 2 }
} finally {
  if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force }
  Write-Host "The look editor has stopped."
}
Write-Host "If you pressed Publish, the new look is saved in look.css in the site folder: $repo"
Write-Host "It goes live the next time the site is deployed."
