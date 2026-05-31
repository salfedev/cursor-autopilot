"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const child_process_1 = require("child_process");
const path = __importStar(require("path"));
const store_1 = require("./core/store");
const dispatcher_1 = require("./core/dispatcher");
const watcher_1 = require("./core/watcher");
const adapters_1 = require("./adapters");
const inject_1 = require("./core/inject");
const OPEN_COMMANDS = [
    'composer.startComposerPrompt',
    'composer.newAgentChat',
    'aichat.openSidebarChat',
];
const FOCUS_COMMANDS = [
    'aichat.newfollowupaction',
    'composer.focusComposer',
    'workbench.action.focusActiveEditorGroup',
];
const SUBMIT_COMMANDS = [
    'composer.submitComposerPrompt',
    'aichat.submitFollowupAction',
    'composer.sendPrompt',
    'composer.startGeneration',
    'cursor.chat.send',
    'workbench.action.chat.submit',
];
const SEND_KEYBIND = 'cursor.sendKeyBinding';
const INJECT_ATTEMPTS = 3;
function activate(ctx) {
    console.log('[Autopilot] Extension activation started');
    try {
        const cursorInjectDisposable = vscode.commands.registerCommand('cursorInject.send', async (text) => {
            console.log('[cursorInject] Command executed with text:', text);
            if (!text) {
                text = await vscode.window.showInputBox({
                    prompt: 'Enter text to inject into Cursor Chat',
                    placeHolder: 'Type your message here...'
                });
            }
            if (!text || text.trim() === '') {
                console.log('[cursorInject] No text provided, cancelling...');
                return;
            }
            await injectTextToChat(text);
        });
        ctx.subscriptions.push(cursorInjectDisposable);
        console.log('[Autopilot] cursorInject.send command registered successfully');
        const testDisposable = vscode.commands.registerCommand('autopilot.test', async () => {
            const testMessage = `Test message from Autopilot ${new Date().toLocaleTimeString()} 🚀`;
            vscode.window.showInformationMessage(`Testing injection: ${testMessage}`);
            await injectTextToChat(testMessage);
        });
        ctx.subscriptions.push(testDisposable);
        console.log('[Autopilot] autopilot.test command registered successfully');
        const store = (0, store_1.load)();
        console.log('[Autopilot] Configuration loaded:', JSON.stringify(store, null, 2));
        const actives = [];
        const needsConfiguration = store.adapters.some((name) => {
            const config = store[name];
            if (name === 'telegram') {
                return !config?.token || config.token === 'YOUR_BOT_TOKEN_HERE';
            }
            if (name === 'email') {
                return !config?.user || config.user === 'your-email@gmail.com';
            }
            if (name === 'feishu') {
                return !config?.appId || config.appId === 'cli_xxxxxxxxxxxxxxxxx';
            }
            return false;
        });
        if (needsConfiguration) {
            vscode.window.showWarningMessage('Cursor Autopilot: Please configure your adapters in .autopilot.json to start receiving notifications.', 'Open Config').then(selection => {
                if (selection === 'Open Config') {
                    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
                    if (workspaceFolder) {
                        const configPath = workspaceFolder.uri.fsPath + '/.autopilot.json';
                        vscode.workspace.openTextDocument(configPath).then(doc => {
                            vscode.window.showTextDocument(doc);
                        });
                    }
                }
            });
        }
        store.adapters.forEach((name) => {
            const factory = adapters_1.adapterMap[name];
            if (!factory)
                return vscode.window.showWarningMessage(`Unknown adapter: ${name}`);
            try {
                const adapter = factory(store[name] || {});
                actives.push(adapter);
                console.log(`[Autopilot] Adapter ${name} initialized successfully`);
            }
            catch (err) {
                console.error(`[Autopilot] Adapter ${name} init failed:`, err);
                vscode.window.showErrorMessage(`Adapter ${name} init failed: ${err}`);
            }
        });
        actives.forEach(a => a.onReply(r => {
            const resp = r.trim() === '1' ? 'Continue ✅' : r.trim() === '2' ? 'Stop ❌' : r;
            (0, inject_1.sendToChat)(resp);
        }));
        (0, dispatcher_1.sub)('summary', s => {
            if (!(0, store_1.load)().enabled)
                return;
            console.log('[Autopilot] Processing summary:', s);
            actives.forEach(a => a.send(s).catch(e => console.error('[Autopilot] Send failed:', e)));
        });
        const w = (0, watcher_1.watch)();
        if (w) {
            ctx.subscriptions.push(w);
            console.log('[Autopilot] File watcher initialized');
        }
        else {
            console.log('[Autopilot] File watcher not initialized - no workspace folder');
        }
        const statusMessage = needsConfiguration
            ? `Autopilot ${store.enabled ? 'ON' : 'OFF'} | adapters: ${store.adapters.join(',')} | ⚠️ Configuration needed`
            : `Autopilot ${store.enabled ? 'ON' : 'OFF'} | adapters: ${store.adapters.join(',')} | ✅ Ready`;
        vscode.window.showInformationMessage(statusMessage);
        console.log('[Autopilot] Extension activation completed successfully');
    }
    catch (error) {
        console.error('[Autopilot] Extension activation failed:', error);
        vscode.window.showErrorMessage(`Cursor Autopilot activation failed: ${error}`);
    }
}
async function injectTextToChat(text) {
    console.log('[cursorInject] Injecting text:', text);
    const cmds = await vscode.commands.getCommands(true);
    let previousClipboard = '';
    try {
        previousClipboard = await vscode.env.clipboard.readText();
    }
    catch {
        previousClipboard = '';
    }
    for (let attempt = 1; attempt <= INJECT_ATTEMPTS; attempt++) {
        console.log(`[cursorInject] Attempt ${attempt}/${INJECT_ATTEMPTS}`);
        try {
            await focusApplicationWindow(false);
            await runFirstAvailable(cmds, FOCUS_COMMANDS);
            await delay(150);
            if (attempt === 1) {
                const injected = await tryDirectInject(cmds, text);
                if (injected) {
                    await trySubmitAll(cmds);
                    await focusApplicationWindow(true);
                    return;
                }
            }
            await runFirstAvailable(cmds, OPEN_COMMANDS);
            await delay(300);
            await runFirstAvailable(cmds, FOCUS_COMMANDS);
            await delay(200);
            console.log('[cursorInject] Pasting text...');
            await vscode.env.clipboard.writeText(text);
            if (cmds.includes(SEND_KEYBIND)) {
                await vscode.commands.executeCommand(SEND_KEYBIND, {
                    text: process.platform === 'darwin' ? 'cmd+v' : 'ctrl+v'
                });
            }
            else {
                await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
            }
            await delay(150);
            await trySubmitAll(cmds);
            await focusApplicationWindow(true);
            await delay(200);
        }
        catch (err) {
            console.warn(`[cursorInject] Attempt ${attempt} error:`, err);
        }
        if (attempt < INJECT_ATTEMPTS) {
            await delay(400);
        }
    }
    if (previousClipboard) {
        try {
            await vscode.env.clipboard.writeText(previousClipboard);
        }
        catch {
            // ignore
        }
    }
}
async function runFirstAvailable(cmds, ids) {
    for (const id of ids) {
        if (cmds.includes(id)) {
            await vscode.commands.executeCommand(id);
            console.log(`[cursorInject] Executed: ${id}`);
            return true;
        }
    }
    return false;
}
async function tryDirectInject(cmds, text) {
    const candidates = [
        ['composer.startComposerPrompt', { text }],
        ['composer.startComposerPrompt', { prompt: text }],
        ['composer.newAgentChat', { text }],
        ['workbench.action.chat.open', text],
    ];
    for (const [id, arg] of candidates) {
        if (!cmds.includes(id))
            continue;
        try {
            await vscode.commands.executeCommand(id, arg);
            console.log(`[cursorInject] Direct inject via ${id}`);
            await delay(200);
            return true;
        }
        catch (err) {
            console.warn(`[cursorInject] Direct inject ${id} failed:`, err);
        }
    }
    return false;
}
async function trySubmitAll(cmds) {
    console.log('[cursorInject] Submitting...');
    let any = false;
    for (const id of SUBMIT_COMMANDS) {
        if (!cmds.includes(id))
            continue;
        try {
            await vscode.commands.executeCommand(id);
            console.log(`[cursorInject] Submitted via: ${id}`);
            any = true;
        }
        catch (err) {
            console.warn(`[cursorInject] Submit ${id} failed:`, err);
        }
        await delay(80);
    }
    if (cmds.includes(SEND_KEYBIND)) {
        const keys = process.platform === 'darwin'
            ? ['cmd+enter', 'enter']
            : process.platform === 'win32'
                ? ['enter', 'ctrl+enter']
                : ['ctrl+enter', 'enter'];
        for (const key of keys) {
            try {
                await vscode.commands.executeCommand(SEND_KEYBIND, { text: key });
                console.log(`[cursorInject] Keybind: ${key}`);
                any = true;
            }
            catch (err) {
                console.warn(`[cursorInject] Keybind ${key} failed:`, err);
            }
            await delay(80);
        }
    }
    return any;
}
async function focusApplicationWindow(submitOnly) {
    console.log(`[cursorInject] Focus window (submitOnly=${submitOnly})`);
    if (process.platform === 'win32') {
        const script = path.join(__dirname, '..', 'scripts', 'win-focus-and-submit.ps1');
        const args = submitOnly ? ' -SubmitOnly' : '';
        await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${script}"${args}`).catch(err => {
            console.warn('[cursorInject] Windows focus script failed:', err);
            const legacy = path.join(__dirname, '..', 'scripts', 'win-submit.ps1');
            return execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${legacy}"`).catch(() => { });
        });
    }
    else if (process.platform === 'darwin') {
        await execPromise(`osascript -e 'tell application "Cursor" to activate'`);
        await delay(250);
        if (submitOnly) {
            await execPromise(`osascript -e 'tell application "System Events" to keystroke return using {command down}'`);
        }
    }
    else if (process.platform === 'linux') {
        await execPromise(`wmctrl -a "Cursor"`).catch(() => { });
        await delay(250);
        if (submitOnly) {
            await execPromise(`xdotool key ctrl+Return`).catch(() => { });
        }
    }
}
function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
}
function execPromise(cmd) {
    return new Promise((resolve, reject) => {
        (0, child_process_1.exec)(cmd, (err) => (err ? reject(err) : resolve()));
    });
}
function deactivate() { }
//# sourceMappingURL=extension.js.map