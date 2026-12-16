# Changelog

## 1.0.7 — 2026-12-15

- Listing: display name now says "JSON to CSV / CSV to JSON Converter"; description mentions TSV and JSONL; keywords swapped (removed "csv to excel", which is not a feature); category "Other" replaced by "Visualization". README: demo GIF at the top, screenshots now served from this repository.
- No code changes. Every free feature is unchanged and stays free.

## 1.0.6 — 2026-12-11

- README: the Free vs Pro table now sits right after the description and screenshots, with links to [JSON & CSV Bench Pro](https://woodbetweenstudio.gumroad.com/l/json-csv-bench-pro) and the [$15 VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle). It says plainly that the free version is complete and stays free.
- New Command Palette entry **JSON & CSV Bench: Get Pro / Enter License**, which opens the same Free vs Pro picker (Pro page, $15 bundle, or enter a license key).
- No new popups. Every free feature is unchanged and stays free.

## 1.0.5 — 2026-12-08

- Fix: **JSON to TypeScript Interface** (Pro) no longer emits invalid TypeScript for an array root (`interface X {...}[]`); it now writes `export type X = {...}[];`, and nested indentation is corrected. Added tests.
- Listing: README now leads with the problems it solves, adds a quick start, and fixes a dangling screenshot reference. Better keywords and description.

## 1.0.4 — 2026-12-07

- Get Pro now includes a **Get all 5 Pro unlocks — $15 bundle** option that opens the [VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle) (all five Wood Between Studio Pro unlocks; $29 if bought separately).
- README Free vs Pro section now links to the bundle.
- The one dismissible Pro note after the 5th use is unchanged. No new popups. Every free feature stays free.

## 1.0.3 — 2026-12-05

- Pro upgrade path: new **JSON & CSV Bench: Get Pro / See What Pro Adds…** and **Enter Pro License Key…** commands, with a plain Free vs Pro list.
- A single, dismissible note about Pro can appear after you have used a core command 5 times (it has a "Don't show again" button), plus a small optional status-bar entry (setting `jsonCsvBench.showProStatusBarItem`). Nothing is shown to licensed users.
- Usage is counted locally only; no telemetry or network calls. Every free feature is unchanged.
- README now starts with a Free vs Pro table.

## 1.0.2 — 2026-11-13

- Free CSV table preview for CSV files and for JSON arrays of objects.
- After the first successful JSON ↔ CSV conversion, a one-time dismissible note can mention Pro extras for $5. Core features are never blocked.
- Marketplace title, description, and keywords now lead with CSV viewer, JSON to CSV, CSV to JSON, and CSV table preview.

## 1.0.1 — 2026-11-13

- Pro unlock now accepts a Gumroad license key with a local format check only. The extension does not phone home and no longer ships a signing secret.

## 1.0.0 — 2026-11-10

- First public release from Wood Between Studio.
