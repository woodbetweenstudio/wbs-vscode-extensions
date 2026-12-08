# CSV Viewer & JSON to CSV Converter (JSON & CSV Bench)

Publisher: **Wood Between Studio**

**Stop pasting data into random websites.** Open any CSV (or a JSON array of objects) as a clean table, convert JSON to CSV and CSV back to JSON, and format, validate, minify or repair JSON, all inside VS Code. Your data never leaves your machine: no network calls, no telemetry, no account. Every core feature is free.



## Quick start

1. Open a `.csv` or a `.json` file that holds an array of objects.
2. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and type **JSON & CSV Bench**.
3. Pick **Preview CSV as Table**, **Convert JSON to CSV**, **Convert CSV to JSON**, **Validate JSON**, or **Repair Trailing Commas and Format**.

## What problems it solves

- "I need to look at this CSV without opening Excel": **Preview CSV as Table**.
- "My API returns JSON, my analyst wants CSV": **Convert JSON to CSV** (and back).
- "This JSON has a trailing comma and the parser says unexpected token": **Repair Trailing Commas and Format**, or **Validate JSON** to jump to the first error.
- "Is this CSV broken?": **Validate CSV** checks column counts and unclosed quotes and tells you the line.
- "Make these keys stable for a diff": **Sort JSON Keys** (recursive).

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($5, one-time) only adds the right column.

| Free (included) | Pro extras ($5) |
| --- | --- |
| CSV table preview, JSON ↔ CSV conversion | Validate JSON against a JSON Schema file |
| Format, minify, validate, sort keys, repair trailing commas (JSON, JSONC, JSONL) | Diff the two visible JSON editors |
| Validate and normalize CSV | Generate TypeScript interfaces from JSON |

**[Get JSON & CSV Bench Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/json-csv-bench-pro)** · Already bought it? Run **JSON & CSV Bench: Enter Pro License Key…** from the Command Palette (or paste the key into `jsonCsvBench.proLicense`). The key is checked by format on your machine; the extension never contacts Gumroad or any server. Run **JSON & CSV Bench: Get Pro** any time to see this list inside VS Code.

**[Get all five Wood Between Studio Pro unlocks for $15 with the VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle).**

## Free (complete)

All of the following are included in the free extension and stay free:

- Preview CSV as a table, or preview a JSON array of objects as a table
- Convert JSON arrays of objects to CSV, and CSV back to JSON
- Format and minify JSON (selection or whole file)
- Validate JSON, JSONC, and JSONL, then jump to the first error
- Repair trailing commas and format
- Sort object keys recursively
- Validate CSV column counts and quoted fields
- Normalize CSV quoting

Open the Command Palette and type `JSON & CSV Bench`, or `Preview CSV as Table`.

## Pro extras

Every core feature listed above is free. Pro only adds extras, for $5:

- Validate the current document against a JSON Schema file
- Diff the two visible JSON editors
- Generate a TypeScript interface from JSON

Pro is sold at [https://woodbetweenstudio.gumroad.com/l/json-csv-bench-pro](https://woodbetweenstudio.gumroad.com/l/json-csv-bench-pro) for $5. After purchase, paste the Gumroad license key from your receipt into `jsonCsvBench.proLicense`. The key is stored locally. The extension checks the key format on your machine and does not contact Gumroad or any other server.

After you have used a core command 5 times, the extension may show one dismissible note about Pro (with a "Don't show again" button). It never appears for licensed users and never blocks a free feature.

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `jsonCsvBench.indent` | `2` | Indent size for formatted JSON |
| `jsonCsvBench.proLicense` | `""` | Optional Pro license key |

## Privacy

No telemetry, accounts, or network calls.

## Support

woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT © Wood Between Studio
