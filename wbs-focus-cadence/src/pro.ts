// Pro-upgrade helper, ported to TypeScript from the shared WBS src/pro.js.
//
// Etiquette rules:
//  - Nothing free is ever locked here; it only offers, and only on request or once.
//  - At most ONE dismissible info message, after the 5th completed focus session.
//    "Don't show again" is stored in globalState and also hides the status-bar entry.
//  - Usage counting is a local number in globalState. No telemetry, no network.
import * as vscode from 'vscode';
import { validateLicense } from './license';

export interface ProFeature {
  label: string;
  detail: string;
}

export interface ProOptions {
  product: string;
  name: string;
  cfg: string;
  cmd: string;
  gumroad: string;
  price: number;
  features: ProFeature[];
  summary: string;
  statePrefix: string;
  statusText?: string;
  threshold?: number;
}

const BUNDLE_URL = 'https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle';

export function createPro(opts: ProOptions) {
  const threshold = opts.threshold ?? 5;
  const KEY_USES = `${opts.statePrefix}.coreUses`;
  const KEY_SHOWN = `${opts.statePrefix}.proOfferShown`;
  const KEY_DISMISSED = `${opts.statePrefix}.proOfferDismissed`;
  let statusItem: vscode.StatusBarItem | undefined;
  let ctx: vscode.ExtensionContext | undefined;
  const t = vscode.l10n.t;

  const cfg = () => vscode.workspace.getConfiguration(opts.cfg);
  const isPro = () => validateLicense(cfg().get('proLicense') || '', opts.product);
  const openUrl = (url: string) => vscode.env.openExternal(vscode.Uri.parse(url));
  const uses = () => (ctx && ctx.globalState.get<number>(KEY_USES)) || 0;
  const dismissed = () => !!(ctx && ctx.globalState.get<boolean>(KEY_DISMISSED));

  function refreshStatusBar(): void {
    if (!statusItem) return;
    const wanted = !isPro() && !dismissed() && uses() >= threshold && cfg().get('showProStatusBarItem') !== false;
    if (wanted) statusItem.show();
    else statusItem.hide();
  }

  async function showPro(): Promise<void> {
    const pro = isPro();
    type Item = vscode.QuickPickItem & { action: 'none' | 'buy' | 'bundle' | 'key' };
    const items: Item[] = [];
    if (pro) items.push({ label: t('$(check) Pro is unlocked on this machine. Thank you!'), action: 'none' });
    for (const f of opts.features) {
      items.push({ label: `$(star) ${f.label}`, description: pro ? t('unlocked') : 'Pro', detail: f.detail, action: pro ? 'none' : 'buy' });
    }
    if (!pro) {
      items.push({
        label: t('$(link-external) Get {0} Pro on Gumroad ({1})', opts.name, String(opts.price)),
        detail: t('One-time purchase. Opens woodbetweenstudio.gumroad.com in your browser.'),
        action: 'buy',
      });
    }
    items.push({
      label: t('$(package) Get all 5 Pro unlocks — $15 bundle'),
      detail: t('JSON & CSV Bench, Todo Digest, Env Guard, Epoch Lens, and Cron Lens Pro. $29 if bought separately.'),
      action: 'bundle',
    });
    items.push({
      label: t('$(key) Enter license key'),
      detail: pro ? t('Replace the saved key.') : t('Already bought it? Paste the key from your Gumroad receipt.'),
      action: 'key',
    });
    const pick = await vscode.window.showQuickPick(items, {
      title: t('{0}: Free vs Pro', opts.name),
      placeHolder: t('Everything free stays free. Pro only adds the extras below.'),
      matchOnDetail: true,
    });
    if (!pick) return;
    if (pick.action === 'buy') await openUrl(opts.gumroad);
    else if (pick.action === 'bundle') await openUrl(BUNDLE_URL);
    else if (pick.action === 'key') await vscode.commands.executeCommand(`${opts.cmd}.enterLicenseKey`);
  }

  async function enterKey(): Promise<boolean> {
    const value = await vscode.window.showInputBox({
      title: t('{0}: Enter Pro license key', opts.name),
      prompt: t('Paste the license key from your Gumroad receipt (XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX).'),
      placeHolder: 'XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX',
      ignoreFocusOut: true,
      validateInput: (v) => (!v || validateLicense(v, opts.product) ? undefined : t('That does not look like a Gumroad license key (4 groups of 8 letters/numbers).')),
    });
    if (!value) return false;
    if (!validateLicense(value, opts.product)) {
      vscode.window.showErrorMessage(t('{0}: that key does not match the Gumroad key format.', opts.name));
      return false;
    }
    await cfg().update('proLicense', value.trim().toUpperCase(), vscode.ConfigurationTarget.Global);
    refreshStatusBar();
    vscode.window.showInformationMessage(t('{0} Pro unlocked. The key is stored only in your VS Code settings; nothing was sent anywhere.', opts.name));
    return true;
  }

  async function requirePro(): Promise<boolean> {
    if (isPro()) return true;
    const getPro = t('Get Pro');
    const enter = t('Enter License Key');
    const pick = await vscode.window.showInformationMessage(
      t('This command is a {0} Pro extra (${1}). Everything else in {0} stays free.', opts.name, String(opts.price)),
      getPro,
      enter,
    );
    if (pick === getPro) await openUrl(opts.gumroad);
    else if (pick === enter) await enterKey();
    return false;
  }

  async function offer(): Promise<void> {
    if (!ctx) return;
    await ctx.globalState.update(KEY_SHOWN, true);
    const see = t('See what Pro adds');
    const never = t("Don't show again");
    const pick = await vscode.window.showInformationMessage(
      t('{0} Pro adds {1}, ${2}. Everything you have been using stays free.', opts.name, opts.summary, String(opts.price)),
      see,
      never,
    );
    if (pick === see) await showPro();
    else if (pick === never) {
      await ctx.globalState.update(KEY_DISMISSED, true);
      refreshStatusBar();
    }
  }

  function recordUse(): void {
    if (!ctx || isPro()) return;
    const c = ctx;
    const n = uses() + 1;
    Promise.resolve(c.globalState.update(KEY_USES, n))
      .then(() => {
        refreshStatusBar();
        if (n >= threshold && !c.globalState.get(KEY_SHOWN) && !dismissed()) return offer();
        return undefined;
      })
      .catch(() => undefined);
  }

  function register(context: vscode.ExtensionContext): void {
    ctx = context;
    context.subscriptions.push(
      vscode.commands.registerCommand(`${opts.cmd}.getPro`, showPro),
      vscode.commands.registerCommand(`${opts.cmd}.enterLicenseKey`, enterKey),
    );
    statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 0);
    statusItem.name = `${opts.name} Pro`;
    statusItem.text = `$(star) ${opts.statusText || opts.name + ' Pro'}`;
    statusItem.tooltip = t('What {0} Pro adds, and how to get it', opts.name);
    statusItem.command = `${opts.cmd}.getPro`;
    context.subscriptions.push(statusItem);
    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration(opts.cfg)) refreshStatusBar();
      }),
    );
    refreshStatusBar();
  }

  return { isPro, requirePro, recordUse, showPro, enterKey, register, refreshStatusBar };
}
