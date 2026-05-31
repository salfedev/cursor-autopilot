# Local Cursor Autopilot patches (bannana-kombat)

Fork of [heyzgj/cursor-autopilot](https://github.com/heyzgj/cursor-autopilot) with local fixes.

**Branch:** `sal/local-patches` (our working branch — not the upstream PR branch)

## Fixes included

- Windows auto-submit (PowerShell focus + Enter)
- Resilient inject when Cursor is unfocused (retries, Win32 focus)
- Normal reply text on Telegram (`message` field, not meta-summary)
- File watcher polling fallback on Windows
- Plain-text Telegram sends (no Markdown breakage)

## Apply after extension install/update

```powershell
cd tools/cursor-autopilot
npm install
.\apply-to-cursor.ps1
```

Then reload Cursor.

## Workflow

1. Edit `src/` on branch `sal/local-patches`
2. Run `npm run compile`
3. Run `.\apply-to-cursor.ps1`
4. Commit on `sal/local-patches` only — do **not** push to `fix/windows-submit-and-reply-format`

## Remotes

- `origin` → `salfedev/cursor-autopilot` (our fork)
- `upstream` → `heyzgj/cursor-autopilot` (optional, for reference)
