# TODO FIXME Finder: Comment Tree & Export (Todo Digest)

Publisher: **Wood Between Studio**

**See every TODO, FIXME, HACK and BUG comment in your project in one tree, jump to any of them, and export the list.** Todo Digest scans the workspace with the VS Code file API (no ripgrep or extra search binary needed), skips large and binary files, and keeps everything on your machine. Every core feature is free.

![Todo Digest demo: TODO and FIXME comments in one tree, and the exported checklist](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/todo-digest/media/demo.gif)

## Screenshots

![Every TODO, FIXME, HACK and BUG comment in one tree; click to jump](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/todo-digest/media/todo-digest-1-tree-and-jump.png)

![Export the TODO list as Markdown](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/todo-digest/media/todo-digest-2-export.png)

![Pro: GitHub-style issue checklist export](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/todo-digest/media/todo-digest-3-pro-issue-checklist.png)

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($7, one-time) only adds the right column.

| Free (included) | Pro extras ($7) |
| --- | --- |
| Activity-bar tree, grouped by tag or file; jump to line | Export a GitHub-style issue checklist |
| Custom tags and assignees | Export a standalone HTML report |
| Export Markdown, CSV or JSON |  |

**[Get Todo Digest Pro on Gumroad](https://woodbetweenstudio.gumroad.com/l/todo-digest-pro)** · Already bought it? Run **Todo Digest: Enter Pro License Key…** from the Command Palette (or paste the key into `todoDigest.proLicense`). The key is checked by format on your machine; the extension never contacts Gumroad or any server. Run **Todo Digest: Get Pro** any time to see this list inside VS Code.

**[Get all five Wood Between Studio Pro unlocks for $15 with the VS Code Pro Bundle](https://woodbetweenstudio.gumroad.com/l/vscode-pro-bundle).**

## Quick start

1. Open a folder in VS Code and click the **Todo Digest** icon in the Activity Bar.
2. Click any comment to jump to its line. Group by tag or by file.
3. Run **Todo Digest: Export Markdown** (or **Export CSV** / **Export JSON**) from the Command Palette to get the checklist in a new editor tab.

## What problems it solves

- "What did we leave unfinished before the release?": one tree of every TODO/FIXME with file and line.
- "Send the list to my team": export Markdown, CSV or JSON.
- "Who owns this?": parses assignees such as `TODO(@sam): add tests`.
- "We use our own tags": add them in `todoDigest.tags`.

## Free (complete)

All of the following are included in the free extension and stay free:

- Activity-bar tree grouped by tag or file
- Refresh, jump to line
- Default tags plus your own tags in settings
- Export Markdown, CSV, or JSON into a new editor tab
- Parses optional assignees such as `TODO(@name): write tests`

## Pro extras

Every core feature listed above is free. Pro only adds extras:

- Export a GitHub-style issue checklist
- Export a standalone HTML report

Pro is sold at [https://woodbetweenstudio.gumroad.com/l/todo-digest-pro](https://woodbetweenstudio.gumroad.com/l/todo-digest-pro) for $7. After purchase, paste the Gumroad license key from your receipt into `todoDigest.proLicense`. The key is stored locally. The extension checks the key format on your machine and does not contact Gumroad or any other server.

## Settings

| Setting | Purpose |
| --- | --- |
| `todoDigest.tags` | Extra tags to scan |
| `todoDigest.include` | Glob of files to scan |
| `todoDigest.maxFileBytes` | Skip files larger than this |
| `todoDigest.proLicense` | Optional Pro license key |

## Privacy

No telemetry, accounts, or network calls. Scanning stays inside your workspace folders.

## Support

woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT © Wood Between Studio
