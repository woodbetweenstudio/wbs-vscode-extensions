# Pomodoro & Deep Work Focus Timer + 2027 Habit Log (Focus Cadence)

Publisher: **Wood Between Studio**

**Protect your deep-work time without leaving VS Code.** Focus Cadence puts a clean Pomodoro / deep-work countdown timer in the status bar, lets you tag each block with a session goal, tracks your daily focus target and streak, and shows a theme-aware **Focus & 2027 Habit Dashboard** with your last 7 days, focus by project and recent sessions. Everything runs locally: no network calls, no telemetry, no account. Every core feature is free.

![Focus Cadence dashboard](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/wbs-focus-cadence/media/screenshot-dashboard.png)

![Focus Cadence status bar timer and preset picker](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/wbs-focus-cadence/media/screenshot-statusbar.png)

## Quick start

1. Click the timer in the status bar (`$(watch) 25:00 · 25/5 Classic Pomodoro`), or open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run **Focus Cadence: Start Focus Block…**.
2. Pick a preset: **25/5 Classic Pomodoro**, **50/10 Deep Work**, **90/20 Ultradian**, or your **Custom** minutes.
3. Optionally tag the block with a goal, e.g. `Finish auth refactor`, `2027 Rust study`, or `Daily workout break`.
4. Click the status-bar timer to **pause / resume**; click the stop icon next to it to **stop**. Run **Focus Cadence: Open Dashboard** to see your progress.

Keyboard shortcut: `Ctrl+Alt+P` (`Cmd+Alt+P` on macOS) pauses or resumes, or starts a block when idle.

## Free features (complete)

- **Status bar timer**: always-visible countdown such as `$(watch) 17:42 · Focus: Finish auth refactor`, with one-click pause/resume and a one-click stop button. Breaks show as `$(coffee) 04:12 · Break`; paused blocks show `$(debug-pause)`.
- **Presets**: 25/5 Classic Pomodoro, 50/10 Deep Work, 90/20 Ultradian, plus a free custom preset set with `focusCadence.customFocusMinutes` and `focusCadence.customBreakMinutes`.
- **Session goal tag**: optional goal label when a block starts, with your recent goals offered as quick picks.
- **Daily focus target & streak**: default 120 min/day (`focusCadence.dailyGoalMinutes`). Tracks your current and best streak of days that reached the goal, and total 2027-season deep-work hours (Dec 1, 2026 – Dec 31, 2027).
- **Dashboard** (`Focus Cadence: Open Dashboard`): live SVG timer ring with Start / Pause / Reset / Skip Break / Stop, KPI cards (today's focus minutes vs daily goal, current streak, total 2027 hours, sessions completed), 7-day bar chart with a goal line, focus breakdown per workspace/project, and recent session history. Follows your VS Code color theme.
- **Automatic breaks**: the break starts when a focus block finishes (can be turned off), and a notification tells you when a block or break ends.
- **Early stops are honest**: stopping a focus block after at least one minute logs the partial time you actually focused.
- **Export** (`Focus Cadence: Export Focus Log`): CSV (RFC 4180 escaped) or Markdown with summary, per-project totals and a session table.
- **Survives reloads**: a running timer keeps its end time if VS Code reloads, and catches up if a block ended while VS Code was closed.
- **Localized**: English, Deutsch, Español, Français.

History is stored only in VS Code's local `globalState` on your machine.

## Commands

| Command | What it does |
| --- | --- |
| Focus Cadence: Start Focus Block… | Choose a preset and optional goal, then start |
| Focus Cadence: Pause / Resume Timer | Toggle pause |
| Focus Cadence: Stop Timer | Stop; logs partial focus of 1+ minute |
| Focus Cadence: Reset Current Phase | Restart the current phase, paused |
| Focus Cadence: Skip Break | End the break and return to ready |
| Focus Cadence: Timer Menu (Pause, Resume, Stop…) | All timer actions in one quick pick |
| Focus Cadence: Open Dashboard | Focus & 2027 habit dashboard |
| Focus Cadence: Set Daily Focus Goal… | Change the daily minute goal |
| Focus Cadence: Export Focus Log | CSV or Markdown |
| Focus Cadence: Manage Custom Presets (Pro) | Save unlimited named presets |
| Focus Cadence: Set Weekly Project Budget (Pro) | Weekly minute target per project |
| Focus Cadence: Weekly Focus Report (Pro) | Markdown report for the week |
| Focus Cadence: Get Pro / See What Pro Adds… | Free vs Pro list |
| Focus Cadence: Enter Pro License Key… | Paste your Gumroad key |

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($5, one-time) only adds the right column.

| Free (included) | Pro extras ($5) |
| --- | --- |
| Status bar timer, pause/resume/stop, breaks | Unlimited named custom presets |
| 25/5, 50/10, 90/20 and one custom preset | Per-project weekly time-budget targets on the dashboard |
| Session goals, daily target, streaks, 2027 hours | End-of-week Markdown focus reports (optionally opened automatically) |
| Dashboard, CSV and Markdown export | |

**[Get Focus Cadence Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/focus-cadence-pro)** · Already bought it? Run **Focus Cadence: Enter Pro License Key…** or paste the key into `focusCadence.proLicense`. The key is checked by format on your machine; the extension never contacts Gumroad or any server.

After you complete 5 focus blocks, the extension may show one dismissible note about Pro (with a "Don't show again" button). It never appears for licensed users and never blocks a free feature.

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `focusCadence.dailyGoalMinutes` | `120` | Daily focus goal in minutes |
| `focusCadence.defaultPreset` | `classic` | `classic`, `deep`, `ultradian` or `custom` |
| `focusCadence.customFocusMinutes` | `25` | Free custom focus length |
| `focusCadence.customBreakMinutes` | `5` | Free custom break length |
| `focusCadence.askForGoal` | `true` | Ask for a session goal when starting |
| `focusCadence.autoStartBreak` | `true` | Start the break automatically |
| `focusCadence.notifyOnComplete` | `true` | Notify when a block or break ends |
| `focusCadence.autoWeeklyReport` | `false` | Pro: open last week's report automatically |
| `focusCadence.proLicense` | `""` | Optional Pro license key |
| `focusCadence.showProStatusBarItem` | `true` | Allow the small optional Pro entry |

## Deutsch

**Focus Cadence** ist ein Pomodoro- und Deep-Work-Timer für VS Code mit Statusleisten-Countdown, Sitzungszielen, Tagesziel, Fokusserien und einem Dashboard für Ihre 2027-Gewohnheiten. Klicken Sie auf den Timer in der Statusleiste, um einen Fokusblock zu starten, zu pausieren oder fortzusetzen. Export als CSV oder Markdown. Alles läuft lokal: keine Telemetrie, keine Netzwerkzugriffe. Alle Kernfunktionen sind kostenlos; Pro (5 $, optional) ergänzt nur Extras wie unbegrenzte eigene Voreinstellungen, wöchentliche Projektbudgets und Wochenberichte.

## Español

**Focus Cadence** es un temporizador Pomodoro y de trabajo profundo para VS Code con cuenta atrás en la barra de estado, objetivos de sesión, meta diaria, rachas de enfoque y un panel de hábitos 2027. Haz clic en el temporizador de la barra de estado para iniciar, pausar o reanudar un bloque. Exporta a CSV o Markdown. Todo funciona localmente: sin telemetría ni conexiones de red. Todas las funciones principales son gratuitas; Pro (5 $, opcional) solo añade extras como preajustes personalizados ilimitados, presupuestos semanales por proyecto e informes semanales.

## Français

**Focus Cadence** est un minuteur Pomodoro et de travail en profondeur pour VS Code, avec compte à rebours dans la barre d'état, objectifs de session, objectif quotidien, séries de concentration et tableau de bord d'habitudes 2027. Cliquez sur le minuteur de la barre d'état pour démarrer, mettre en pause ou reprendre un bloc. Export CSV ou Markdown. Tout fonctionne en local : aucune télémétrie, aucun accès réseau. Toutes les fonctions principales sont gratuites ; Pro (5 $, facultatif) n'ajoute que des extras comme des préréglages personnalisés illimités, des budgets hebdomadaires par projet et des rapports hebdomadaires.

## More from Wood Between Studio (2027 Lineup)

| Tool | What it does | Link |
| --- | --- | --- |
| JSON & CSV Bench | View CSV as a table, convert JSON ↔ CSV, format and validate JSON | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.json-csv-bench) |
| Epoch Lens | Unix timestamp and date conversion at a glance | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.epoch-lens) · [JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37669-epoch-lens) |
| Cron Lens | Explain cron expressions in plain English | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.wbs-cron-lens) |
| Env Guard | Keep secrets and .env files safe | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.wbs-env-guard) |
| Todo Digest | Summarize TODO/FIXME comments across your workspace | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.todo-digest) |
| Wood Between Studio store | Pro unlocks and bundles | [Gumroad](https://woodbetweenstudio.gumroad.com) |

## Privacy

No telemetry, accounts, or network calls. Your focus log stays in VS Code's local storage.

## Support

woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT © Wood Between Studio
