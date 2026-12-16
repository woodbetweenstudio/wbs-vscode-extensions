# Cron & Crontab Expression Explainer (Cron Lens)

Publisher: **Wood Between Studio**

**Know what a cron schedule actually does before you deploy it.** Hover any cron expression (crontab, GitHub Actions, Kubernetes CronJob, Airflow, Spring, or code) to read it in plain English and see its next run times in your time zone. Local only: no network, no telemetry. Every core feature is free.

`*/15 9-17 * * 1-5` → *Every 15 minutes, during 09:00 through 17:59, on weekdays (Monday through Friday)*

![Cron Lens demo: hover a cron expression to read it in plain English](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/cron-lens/media/demo.gif)

## Screenshots

![Hover a cron expression to read it in plain English and see the next runs](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/cron-lens/media/cron-lens-1-hover.png)

![Pro: convert cron to systemd OnCalendar and report a whole file](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/cron-lens/media/cron-lens-2-pro-oncalendar.png)

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($5, one-time) only adds the right column.

| Free (included) | Pro extras ($5) |
| --- | --- |
| Hover explanation and next 3 runs | Whole-file cron report (Markdown/CSV) |
| Explain selection/input, insert plain-English comment, copy next runs | 25 upcoming runs and extra time zones |
| Inline explanations | systemd `OnCalendar=` conversion |

**[Get Cron Lens Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/cron-lens-pro)** · Already bought it? Run **Cron Lens: Enter Pro License Key…** from the Command Palette (or paste the key into `cronLens.proLicense`). The key is checked by format on your machine; the extension never contacts Gumroad or any server. Run **Cron Lens: Get Pro** any time to see this list inside VS Code.

**[Get all five Wood Between Studio Pro unlocks for $15 with the VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle).**

## Quick start

1. Open a crontab, a GitHub Actions workflow (`schedule: - cron: ...`) or a Kubernetes CronJob.
2. Hover the expression for the explanation and the next 3 runs.
3. Select an expression and press `Ctrl+Alt+K` (`Cmd+Alt+K` on macOS), or run **Cron Lens: Insert Plain-English Comment Above Cron Line** to document it.

## Free
- Hover explanation and next 3 runs in your chosen time zone
- Supports 5-field and 6-field (seconds) cron, names (`MON-FRI`, `JAN`), lists, ranges, steps, and macros (`@daily`, `@hourly`...)
- Classic cron rule when both day-of-month and day-of-week are set (either matches)
- DST-aware next runs (skipped wall-clock times are skipped)
- Explain Selection (`Ctrl+Alt+K` / `Cmd+Alt+K`), Explain a Cron Expression…, Insert Plain-English Comment, Copy Next Run Times (5)
- Optional inline explanation at the end of each cron line

## Pro ($5, one time, Gumroad)
- Cron report for the whole file (Markdown or CSV)
- 25 upcoming runs and extra time zones side by side
- Convert cron to systemd `OnCalendar=`

Buy at https://woodbetweenstudio.gumroad.com/l/cron-lens-pro, then paste the emailed key into the `cronLens.proLicense` setting. The key is checked by format on your machine; the extension never contacts Gumroad or any server.

## Settings
`cronLens.timeZone` (default UTC), `cronLens.hover.enabled`, `cronLens.inline.enabled`, `cronLens.extraTimeZones` (Pro), `cronLens.proLicense`.

Not supported: Quartz-only tokens (`L`, `W`, `#`, `?` is treated as `*`), `@reboot`.

Publisher: Wood Between Studio · woodbetweenstudio+plugins@mail.grokbot.com
