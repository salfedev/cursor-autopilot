import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { pub } from './dispatcher';

export function watch() {
  const root = vscode.workspace.workspaceFolders?.[0];
  if (!root) return;

  const tmpDir = path.join(root.uri.fsPath, 'tmp');
  const pattern = new vscode.RelativePattern(tmpDir, 'summary-*.json');
  const watcher = vscode.workspace.createFileSystemWatcher(pattern);

  const safeRead = (filePath: string) => {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      console.log(`[Autopilot] Reading file: ${filePath}, content: ${content}`);

      const parsed = JSON.parse(content);

      if (!parsed.message && !parsed.summary && !parsed.current_status) {
        console.error(`[Autopilot] Invalid JSON structure in ${filePath}: missing message, summary, or current_status`);
        return null;
      }

      return parsed;
    } catch (error) {
      console.error(`[Autopilot] Error reading/parsing file ${filePath}:`, error);
      return null;
    }
  };

  const processedFiles = new Set<string>();

  try {
    if (fs.existsSync(tmpDir)) {
      const existingFiles = fs.readdirSync(tmpDir)
        .filter(file => file.startsWith('summary-') && file.endsWith('.json'))
        .map(file => path.join(tmpDir, file));

      existingFiles.forEach(filePath => processedFiles.add(filePath));
      console.log(`[Autopilot] Marked ${existingFiles.length} existing summary files as processed`);
    }
  } catch (error) {
    console.error('[Autopilot] Error reading existing files:', error);
  }

  const tryProcess = (filePath: string, label: string) => {
    if (processedFiles.has(filePath)) return;
    const d = safeRead(filePath);
    if (d) {
      processedFiles.add(filePath);
      pub('summary', d);
      console.log(`[Autopilot] Processing ${label}:`, filePath);
    }
  };

  watcher.onDidCreate(u => tryProcess(u.fsPath, 'new summary file'));
  watcher.onDidChange(u => tryProcess(u.fsPath, 'changed summary file'));

  // Polling fallback — VS Code watcher often misses agent-written files on Windows
  const poll = setInterval(() => {
    try {
      if (!fs.existsSync(tmpDir)) return;
      for (const file of fs.readdirSync(tmpDir)) {
        if (!file.startsWith('summary-') || !file.endsWith('.json')) continue;
        tryProcess(path.join(tmpDir, file), 'polled summary file');
      }
    } catch (error) {
      console.error('[Autopilot] Poll error:', error);
    }
  }, 3000);

  return vscode.Disposable.from(watcher, { dispose: () => clearInterval(poll) });
}
