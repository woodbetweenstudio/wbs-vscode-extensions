
# 2027 Dev Goals, Streaks & Daily Ship Log (Ship Log 2027)

Publisher: **Wood Between Studio**

**Make 2027 the year you ship.** Set your 2027 goals and resolutions, log what you shipped each day, keep a daily shipping streak alive, and watch the year fill in on a 52-week heatmap. Use it as a developer journal or daily standup log: pull today's git commits into your log with one click, and export a weekly or full-year recap as Markdown or JSON. Everything is stored locally in VS Code: no accounts, no telemetry, no network calls. Every core feature is free.

![Ship Log 2027 dashboard with streak, heatmap, goals and recent ships](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/wbs-ship-log/media/screenshot-dashboard.png)

![Ship Log 2027 sidebar with goals by quarter and the daily ship log](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/wbs-ship-log/media/screenshot-sidebar.png)

## Quick start

1. Click the **Ship Log 2027** icon in the Activity Bar.
2. In **2027 Goals & Resolutions**, click **+** to add a goal and tag it with a quarter (Q1–Q4 2027) and a category.
3. Run **Ship Log: Log Today's Win** (or **Ship Log: Import Today's Git Commits**) to record what you shipped.
4. Run **Ship Log: Open 2027 Dashboard** to see your streak, heatmap, goals and recent ships.

The status bar shows your live streak and today's count, for example $(flame) 5d · 2 shipped today. Click it to open the dashboard.

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($7, one-time) only adds the right column.

| Free (included) | Pro extras ($7) |
| --- | --- |
| 2027 Goals & Resolutions: add, check off, progress 0–100%, quarter and category tags, archive, filter, group | Multi-workspace rollups (ships, active days and streaks per workspace) |
| Daily Ship Log with past-day browsing | Quarterly OKR templates (built-in and your own) |
| Import Today's Git Commits | Friday Markdown retro & standup digest, offered automatically on Fridays |
| Live status bar streak indicator | Workspace names in exported recaps |
| 2027 Dashboard with KPI cards, full-year heatmap, goal actions and quick-add | |
| Weekly and full-2027 recap export (Markdown / JSON) | |

**[Get Ship Log 2027 Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/ship-log-2027-pro)** · Already bought it? Run **Ship Log: Enter Pro License Key…** from the Command Palette (or paste the key into `shipLog.proLicense`). The key is checked by format on your machine; the extension never contacts Gumroad or any server. Run **Ship Log: Get Pro** any time to see this list inside VS Code.

## Free (complete)

### 2027 Goals & Resolutions
- **Add Goal**: title, optional quarter (Q1, Q2, Q3, Q4 2027) and category (Code, Learning, Health/Fitness, Shipping, Career).
- **Check off / reopen** a goal, **edit progress** (0–100, or `+10` / `-5` to adjust), **rename**, **tag**, **archive** and restore archived goals.
- **Filter** by quarter and category, **group** by quarter or category, and show or hide archived goals.
- Goals are grouped by quarter by default, with a done/total count per quarter.

### Daily Ship Log
- **Ship Log: Log Today's Win**: one command to record something you shipped today.
- **Ship Log: Import Today's Git Commits**: adds today's commits from the git repositories in your workspace to today's log. Commits are matched to *your local day*, duplicates are skipped, and by default only commits by your `git user.email` are imported (setting `shipLog.importOnlyMyCommits`).
- Days are listed newest first; expand any past day to see its entries, or use **Browse Past Days…**.

### Streaks
- The **current streak** counts consecutive local days with at least one ship. If you haven't logged anything yet today, yesterday's streak still counts until the day ends.
- Days follow your computer's local time zone, so late-evening work counts for the day you actually did it.

### 2027 Dashboard
- KPI cards: **Current Streak**, **Longest Streak**, **Total 2027 Ships**, **Goals Completed**.
- Full **2027 shipping heatmap** (one column per week, five intensity levels, hover for the day's count).
- Goal progress bars with quick **+10%** and **Done** actions.
- Recent ship log feed with a **quick-add** form.
- Follows your VS Code light or dark theme.


### Export
- **Ship Log: Export Recap**: choose **This week** or **Full 2027 recap**, then **Markdown** or **JSON**. Open it in an editor, save it to a file, or copy it to the clipboard.

## Commands

| Command | Free/Pro |
| --- | --- |
| Ship Log: Open 2027 Dashboard | Free |
| Ship Log: Log Today's Win | Free |
| Ship Log: Import Today's Git Commits | Free |
| Ship Log: Add Goal | Free |
| Ship Log: Edit Goal Progress… | Free |
| Ship Log: Check Off / Reopen Goal | Free |
| Ship Log: Tag Goal (Quarter / Category)… | Free |
| Ship Log: Rename Goal… | Free |
| Ship Log: Archive Goal / Restore Archived Goal | Free |
| Ship Log: Filter Goals by Quarter / Category… | Free |
| Ship Log: Group Goals… | Free |
| Ship Log: Show / Hide Archived Goals | Free |
| Ship Log: Browse Past Days… | Free |
| Ship Log: Delete Ship Log Entry | Free |
| Ship Log: Export Recap | Free |
| Ship Log: Refresh | Free |
| Ship Log: Workspace Rollup (Pro) | Pro |
| Ship Log: Add Quarterly OKR Template (Pro) | Pro |
| Ship Log: Friday Retro & Standup Digest (Pro) | Pro |
| Ship Log: Get Pro / See What Pro Adds… | — |
| Ship Log: Enter Pro License Key… | — |

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `shipLog.showStatusBar` | `true` | Show the streak indicator in the status bar |
| `shipLog.weekStartsOn` | `sunday` | First day of the week in the dashboard heatmap (`sunday` or `monday`) |
| `shipLog.importOnlyMyCommits` | `true` | Import only commits by your `git user.email` |
| `shipLog.okrTemplates` | `[]` | Pro: your own quarterly OKR templates |
| `shipLog.fridayDigest.auto` | `true` | Pro: on Fridays, offer once to open the retro & standup digest |
| `shipLog.proLicense` | `""` | Optional Pro license key |
| `shipLog.showProStatusBarItem` | `true` | Show a small Pro entry after a few uses (never for licensed users) |

## Languages

The extension UI and command titles are localized in **English, Deutsch, Español and Français**. VS Code uses your display language automatically.

## Privacy

No telemetry, no accounts, and no network calls. Goals and ship log entries are stored in VS Code's local extension storage on your machine. Git history is read locally with the `git` command.

---

## Deutsch

**Ship Log 2027** hilft dir, deine Ziele und Vorsätze für 2027 festzuhalten, jeden Tag zu protokollieren, was du ausgeliefert hast, und deine tägliche Shipping-Streak zu halten. Importiere die heutigen Git-Commits mit einem Klick und exportiere einen Wochen- oder Jahresrückblick als Markdown oder JSON. Das 2027-Dashboard zeigt Kennzahlen, eine Heatmap für das ganze Jahr, Zielfortschritt und die letzten Einträge. Alles bleibt lokal: keine Telemetrie, keine Server. Alle Kernfunktionen sind kostenlos; Pro ($7) ergänzt Workspace-Übersichten, Quartals-OKR-Vorlagen und Freitags-Retro-Zusammenfassungen. Die Oberfläche ist auf Deutsch verfügbar.

## Español

**Ship Log 2027** te ayuda a definir tus metas y propósitos para 2027, registrar cada día lo que entregaste y mantener tu racha diaria de entregas. Importa los commits de git de hoy con un clic y exporta un resumen semanal o anual en Markdown o JSON. El panel 2027 muestra indicadores, un mapa de calor de todo el año, el progreso de tus metas y las entregas recientes. Todo se guarda localmente: sin telemetría ni servidores. Todas las funciones principales son gratuitas; Pro (7 $) añade resúmenes por espacio de trabajo, plantillas OKR trimestrales y retros de los viernes. La interfaz está disponible en español.

## Français

**Ship Log 2027** vous aide à définir vos objectifs et résolutions 2027, à noter chaque jour ce que vous avez livré et à entretenir votre série quotidienne de livraisons. Importez les commits git du jour en un clic et exportez un bilan hebdomadaire ou annuel en Markdown ou JSON. Le tableau de bord 2027 affiche les indicateurs clés, une carte thermique de l'année, la progression des objectifs et les livraisons récentes. Tout reste en local : aucune télémétrie, aucun serveur. Toutes les fonctions essentielles sont gratuites ; Pro (7 $) ajoute les synthèses par espace de travail, les modèles OKR trimestriels et les rétros du vendredi. L'interface est disponible en français.

---

## More from Wood Between Studio (2027 Lineup)

| Tool | What it does | Link |
| --- | --- | --- |
| JSON & CSV Bench | View, convert and clean JSON and CSV in VS Code | [Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.json-csv-bench) |
| Epoch Lens | Unix timestamp and epoch converter with hover details | [Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.epoch-lens) |
| Cron Lens | Read, explain and preview cron schedules | [Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.wbs-cron-lens) |
| Env Guard | Keep secrets and .env files from leaking | [Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.wbs-env-guard) |
| Todo Digest | Find TODO, FIXME, HACK and BUG comments and export a checklist | [Marketplace](https://marketplace.visualstudio.com/items?itemName=woodbetweenstudio.todo-digest) |
| Epoch Lens for JetBrains | Timestamp and epoch converter for IntelliJ-based IDEs | [JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37669-epoch-lens) |
| Wood Between Studio store | Pro unlocks and bundles | [Gumroad](https://woodbetweenstudio.gumroad.com) |

## Companion: 30-Day Ship Log Challenge

Want a plan for using Ship Log every day? The **[30-Day Ship Log Challenge](https://payhip.com/b/t2NJZ)** ($9) is a separate, optional guided 30-day challenge from Wood Between Studio. It includes a daily guide with one small ship task per day, printable trackers and a Markdown log template. Ship Log 2027 works fully without it; the challenge is only a structured way to build the daily habit.

## Support

woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT © Wood Between Studio
