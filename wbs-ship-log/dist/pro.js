'use strict';
// Shared Pro-upgrade helper (copied into each extension as src/pro.js).
//
// Etiquette rules this module enforces:
//  - Nothing free is ever locked here; it only offers, and only on request or once.
//  - At most ONE dismissible info message, after the 5th successful use of a core
//    command. "Don't show again" is stored in globalState and also hides the
//    status-bar entry. Never shown to someone who already has a key.
//  - Usage counting is a local number in globalState. No telemetry, no network.
//  - The license check itself stays the offline format check in ./license.
const license = require('./license');
function create(vscode, opts) {
    const o = Object.assign({ threshold: 5 }, opts);
    // o.product, o.name, o.cfg (config section), o.cmd (command prefix), o.gumroad,
    // o.price (number), o.features [{label, detail}], o.summary (short sentence),
    // o.statePrefix (globalState key prefix), o.statusText
    const KEY_USES = `${o.statePrefix}.coreUses`;
    const KEY_SHOWN = `${o.statePrefix}.proOfferShown`; // same key the 1.0.x releases used
    const KEY_DISMISSED = `${o.statePrefix}.proOfferDismissed`;
    let statusItem;
    let ctx;
    function cfg() {
        return vscode.workspace.getConfiguration(o.cfg);
    }
    function isPro() {
        return license.validateLicense(cfg().get('proLicense') || '', o.product);
    }
    function openUrl(url) {
        return vscode.env.openExternal(vscode.Uri.parse(url));
    }
    function openGumroad() {
        return openUrl(o.gumroad);
    }
    function uses() {
        return (ctx && ctx.globalState.get(KEY_USES)) || 0;
    }
    function dismissed() {
        return !!(ctx && ctx.globalState.get(KEY_DISMISSED));
    }
    function refreshStatusBar() {
        if (!statusItem)
            return;
        const wanted = !isPro() && !dismissed() && uses() >= o.threshold && cfg().get('showProStatusBarItem') !== false;
        if (wanted)
            statusItem.show();
        else
            statusItem.hide();
    }
    async function showPro() {
        const pro = isPro();
        const items = [];
        if (pro) {
            items.push({ label: '$(check) Pro is unlocked on this machine. Thank you!', action: 'none' });
        }
        for (const f of o.features) {
            items.push({ label: `$(star) ${f.label}`, description: pro ? 'unlocked' : 'Pro', detail: f.detail, action: pro ? 'none' : 'buy' });
        }
        if (!pro) {
            items.push({ label: `$(link-external) Get ${o.name} Pro on Gumroad ($${o.price})`, detail: 'One-time purchase. Opens woodbetweenstudio.gumroad.com in your browser.', action: 'buy' });
        }
        items.push({
            label: '$(key) Enter license key',
            detail: pro ? 'Replace the saved key.' : 'Already bought it? Paste the key from your Gumroad receipt.',
            action: 'key',
        });
        const pick = await vscode.window.showQuickPick(items, {
            title: `${o.name}: Free vs Pro`,
            placeHolder: 'Everything free stays free. Pro only adds the extras below.',
            matchOnDetail: true,
        });
        if (!pick)
            return;
        if (pick.action === 'buy')
            await openGumroad();
        else if (pick.action === 'key')
            await vscode.commands.executeCommand(`${o.cmd}.enterLicenseKey`);
    }
    async function enterKey() {
        const value = await vscode.window.showInputBox({
            title: `${o.name}: Enter Pro license key`,
            prompt: 'Paste the license key from your Gumroad receipt (XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX).',
            placeHolder: 'XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX',
            ignoreFocusOut: true,
            validateInput: (v) => (!v || license.validateLicense(v, o.product) ? undefined : 'That does not look like a Gumroad license key (4 groups of 8 letters/numbers).'),
        });
        if (!value)
            return false;
        if (!license.validateLicense(value, o.product)) {
            vscode.window.showErrorMessage(`${o.name}: that key does not match the Gumroad key format.`);
            return false;
        }
        await cfg().update('proLicense', value.trim().toUpperCase(), vscode.ConfigurationTarget.Global);
        refreshStatusBar();
        vscode.window.showInformationMessage(`${o.name} Pro unlocked. The key is stored only in your VS Code settings; nothing was sent anywhere.`);
        return true;
    }
    async function requirePro() {
        if (isPro())
            return true;
        const pick = await vscode.window.showInformationMessage(`This command is a ${o.name} Pro extra ($${o.price}). Everything else in ${o.name} stays free.`, 'Get Pro', 'Enter License Key');
        if (pick === 'Get Pro')
            await openGumroad();
        else if (pick === 'Enter License Key')
            await enterKey();
        return false;
    }
    async function offer() {
        // Mark as shown first so it can never appear twice, even if dismissed with Esc.
        await ctx.globalState.update(KEY_SHOWN, true);
        const pick = await vscode.window.showInformationMessage(`${o.name} Pro adds ${o.summary}, $${o.price}. Everything you have been using stays free.`, 'See what Pro adds', "Don't show again");
        if (pick === 'See what Pro adds') {
            await showPro();
        }
        else if (pick === "Don't show again") {
            await ctx.globalState.update(KEY_DISMISSED, true);
            refreshStatusBar();
        }
    }
    // Call after a successful core (free) command. Does not block the caller.
    function recordUse() {
        if (!ctx || isPro())
            return;
        const n = uses() + 1;
        const done = Promise.resolve(ctx.globalState.update(KEY_USES, n)).then(() => {
            refreshStatusBar();
            if (n >= o.threshold && !ctx.globalState.get(KEY_SHOWN) && !dismissed()) {
                return offer();
            }
            return undefined;
        });
        done.catch(() => { });
        return done;
    }
    function register(context) {
        ctx = context;
        context.subscriptions.push(vscode.commands.registerCommand(`${o.cmd}.getPro`, showPro), vscode.commands.registerCommand(`${o.cmd}.enterLicenseKey`, enterKey));
        if (vscode.window.createStatusBarItem) {
            statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 0);
            statusItem.name = `${o.name} Pro`;
            statusItem.text = `$(star) ${o.statusText || o.name + ' Pro'}`;
            statusItem.tooltip = `What ${o.name} Pro adds, and how to get it`;
            statusItem.command = `${o.cmd}.getPro`;
            context.subscriptions.push(statusItem);
        }
        if (vscode.workspace.onDidChangeConfiguration) {
            context.subscriptions.push(vscode.workspace.onDidChangeConfiguration((e) => {
                if (e.affectsConfiguration(o.cfg))
                    refreshStatusBar();
            }));
        }
        refreshStatusBar();
    }
    return { isPro, requirePro, recordUse, showPro, enterKey, register, refreshStatusBar };
}
module.exports = { create };
