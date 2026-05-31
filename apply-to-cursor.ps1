# Apply local cursor-autopilot patches to installed Cursor extension
$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ExtRoot = Join-Path $env:USERPROFILE '.cursor\extensions\heyzgj.cursor-autopilot-0.0.8-universal'

if (-not (Test-Path $ExtRoot)) {
    Write-Error "Extension not found at $ExtRoot — install Cursor Autopilot v0.0.8 first."
}

Write-Host "Compiling TypeScript..."
Push-Location $RepoRoot
npm run compile
Pop-Location

Write-Host "Copying compiled output + scripts to $ExtRoot ..."
Copy-Item -Force "$RepoRoot\out\extension.js" "$ExtRoot\out\extension.js"
Copy-Item -Force "$RepoRoot\out\core\watcher.js" "$ExtRoot\out\core\watcher.js"
Copy-Item -Force "$RepoRoot\out\core\store.js" "$ExtRoot\out\core\store.js"
Copy-Item -Force "$RepoRoot\out\adapters\telegram.js" "$ExtRoot\out\adapters\telegram.js"
Copy-Item -Force "$RepoRoot\out\adapters\email.js" "$ExtRoot\out\adapters\email.js" -ErrorAction SilentlyContinue
Copy-Item -Force "$RepoRoot\out\adapters\feishu.js" "$ExtRoot\out\adapters\feishu.js" -ErrorAction SilentlyContinue
Copy-Item -Force "$RepoRoot\out\core\notify.js" "$ExtRoot\out\core\notify.js" -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force "$RepoRoot\scripts\*" "$ExtRoot\scripts\"

Write-Host "Done. Reload Cursor: Ctrl+Shift+P -> Developer: Reload Window"
