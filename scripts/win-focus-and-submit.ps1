# Reliably focus Cursor and submit chat (Windows)
param(
    [int]$Retries = 3,
    [switch]$SubmitOnly
)

$ErrorActionPreference = 'Stop'

Add-Type @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public class CursorWin {
    public const int SW_RESTORE = 9;
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
}
"@

function Focus-CursorWindow {
    $best = $null
    foreach ($proc in Get-Process -Name 'Cursor' -ErrorAction SilentlyContinue) {
        $hwnd = $proc.MainWindowHandle
        if ($hwnd -eq [IntPtr]::Zero) { continue }
        if (-not [CursorWin]::IsWindowVisible($hwnd)) { continue }

        $len = [CursorWin]::GetWindowTextLength($hwnd)
        $title = New-Object System.Text.StringBuilder ($len + 1)
        [void][CursorWin]::GetWindowText($hwnd, $title, $title.Capacity)

        if ($title.Length -gt 0) {
            $best = $hwnd
            if ($title.ToString() -match 'Cursor') { break }
        }
    }

    if ($null -eq $best) {
        $wshell = New-Object -ComObject WScript.Shell
        foreach ($t in @('Cursor', 'cursor')) {
            if ($wshell.AppActivate($t)) { return $true }
        }
        return $false
    }

    if ([CursorWin]::IsIconic($best)) {
        [void][CursorWin]::ShowWindow($best, [CursorWin]::SW_RESTORE)
        Start-Sleep -Milliseconds 150
    }
    [void][CursorWin]::SetForegroundWindow($best)
    Start-Sleep -Milliseconds 200
    return $true
}

Add-Type -AssemblyName System.Windows.Forms

$focused = $false
for ($i = 0; $i -lt $Retries; $i++) {
    if (Focus-CursorWindow) {
        $focused = $true
        break
    }
    Start-Sleep -Milliseconds 250
}

if (-not $focused) {
    Write-Warning 'Could not focus Cursor window'
    exit 2
}

if (-not $SubmitOnly) {
    exit 0
}

for ($i = 0; $i -lt $Retries; $i++) {
    [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
    Start-Sleep -Milliseconds 120
}
Start-Sleep -Milliseconds 80
[System.Windows.Forms.SendKeys]::SendWait('^{ENTER}')

exit 0
