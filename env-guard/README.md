# Dotenv .env Compare & Validator (Env Guard)

Publisher: **Wood Between Studio**

**Find out which environment variables are missing before your app crashes in staging.** Compare `.env` with `.env.example` to see missing, extra, empty and duplicate keys, validate syntax and jump to the first problem, sort keys, and mask secret values on screen. Everything stays on your machine: no network calls, no uploads. Every core feature is free.

![Env Guard demo: compare .env with .env.example, then sort, mask and validate](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/env-guard/media/demo.gif)

## Screenshots

![Compare .env with .env.example: missing, extra, empty and duplicate keys](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/env-guard/media/env-guard-1-compare.png)

![Sort keys, mask values and validate syntax](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/env-guard/media/env-guard-2-sort-mask-validate.png)

![Pro: multi-environment matrix report](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/env-guard/media/env-guard-3-pro-matrix.png)

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($7, one-time) only adds the right column.

| Free (included) | Pro extras ($7) |
| --- | --- |
| Compare .env with .env.example, find missing/duplicate/empty keys | Multi-env matrix report across all `.env*` files |
| Validate syntax and jump to the first issue | HTML comparison report |
| Sort keys, value masking, .gitignore check |  |

**[Get Env Guard Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/env-guard-pro)** · Already bought it? Run **Env Guard: Enter Pro License Key…** from the Command Palette (or paste the key into `envGuard.proLicense`). The key is checked by format on your machine; the extension never contacts Gumroad or any server. Run **Env Guard: Get Pro** any time to see this list inside VS Code.

**[Get all five Wood Between Studio Pro unlocks for $15 with the VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle).**

## Quick start

1. Open your `.env` file.
2. Open the Command Palette and type **Env Guard**.
3. Run **Env Guard: Compare with .env.example** for the missing/extra/empty/duplicate report, or **Env Guard: Validate Current File** to jump to the first syntax issue.

## What problems it solves

- "A teammate added a variable and my app broke": see keys missing from your `.env`.
- "Which keys are leftovers?": see extra keys that are not in `.env.example`.
- "Why is this value empty?": empty keys are listed.
- "Did I commit my secrets?": a warning appears when `.env` exists but `.gitignore` does not appear to ignore it.
- "Messy file": sort keys while keeping comment blocks with the key they precede.

## Free (complete)

All of the following are included in the free extension and stay free:

- Compare the current env file with `.env.example` (or `.env.sample` / `.env.template`)
- Validate syntax and duplicate keys, then jump to the first issue
- Sort keys while keeping comment blocks with the key they precede
- Optional value masking in the editor
- Warning when a `.env` file exists but `.gitignore` does not appear to ignore it

## Pro extras

Every core feature listed above is free. Pro only adds extras:

- Multi-env matrix report (`.env`, `.env.development`, `.env.production`, and other `.env*` files against the example)
- HTML report of the current comparison

Pro is sold at [https://woodbetweenstudio.gumroad.com/l/env-guard-pro](https://woodbetweenstudio.gumroad.com/l/env-guard-pro) for $7. After purchase, paste the Gumroad license key from your receipt into `envGuard.proLicense`. The key is stored locally. The extension checks the key format on your machine and does not contact Gumroad or any other server.

## Settings

| Setting | Purpose |
| --- | --- |
| `envGuard.exampleFile` | Workspace path of the example file |
| `envGuard.maskValues` | Decorate values in the editor |
| `envGuard.warnMissingGitignore` | Warn if `.env` is not ignored |
| `envGuard.proLicense` | Optional Pro license key |

## Privacy

No telemetry, accounts, or network calls. Values are never uploaded.

## Support

woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT © Wood Between Studio
