# Focus Cursor and submit chat input via Enter (Windows fallback for cursor-autopilot)
$ErrorActionPreference = 'Stop'

$wshell = New-Object -ComObject WScript.Shell
$activated = $false

foreach ($title in @('Cursor', 'cursor')) {
    if ($wshell.AppActivate($title)) {
        $activated = $true
        break
    }
}

Start-Sleep -Milliseconds 300
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')

if (-not $activated) {
    Write-Warning 'Could not activate Cursor window — Enter sent to foreground app'
    exit 2
}

exit 0
