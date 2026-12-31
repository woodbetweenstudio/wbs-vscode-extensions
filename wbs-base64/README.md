# Base64 Encode & Decode: Selection, File & Data URI (Base64 Bench)

Publisher: **Wood Between Studio**

**Encode and decode Base64 without leaving VS Code or pasting into a website.** Select text and run **Base64 Bench: Encode Selection to Base64**, or select a Base64 string and run **Decode Base64 Selection**. With no selection, the command works on the whole file. Send the result back in place, to a new file, or to the clipboard. Everything runs locally: no network calls, no telemetry, no account. Every core feature is free.

![Base64 Bench: encode a selection to Base64 and decode Base64 in place, plus the Base64 inspector](https://raw.githubusercontent.com/woodbetweenstudio/wbs-vscode-extensions/main/wbs-base64/media/screenshot-encode-decode.png)

## Quick start

1. Select the text you want to encode or decode (or leave nothing selected to use the whole file).
2. Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run **Base64 Bench: Encode Selection to Base64** or **Base64 Bench: Decode Base64 Selection**. You can also right-click a selection and pick either command.
3. To keep the original, use the **… in New File** or **… and Copy** versions of each command.

## Free features (complete)

- **Encode** the selection, multiple selections, or the whole file to Base64, in place, to a new editor, or to the clipboard. UTF-8 safe, so accents and emoji encode correctly.
- **Decode** Base64 in place, to a new editor, or to the clipboard. Accepts the standard (`+ /`) and URL-safe (`- _`) alphabets, missing padding, line breaks, surrounding quotes, percent-encoded `%3D`, and `data:…;base64,` prefixes.
- **URL-safe Base64** encoding (Base64URL) with one command, or make it the default in settings.
- **Binary-safe decoding**: if the decoded bytes are not text (for example an encoded PNG), Base64 Bench shows a readable hex dump instead of garbled characters.
- **Inspect Base64 String**: valid or not, character count, decoded byte count, alphabet, padding, and whether the content is UTF-8 text or binary (with a guessed file type).
- **Clear errors**: invalid characters, mixed alphabets and impossible lengths are reported instead of producing silent garbage.
- **Settings**: `base64Bench.urlSafe`, `base64Bench.padding`, and `base64Bench.wrapColumns` (for example 76 for MIME-style wrapping).
- Works with no editor open: encode or decode the clipboard, or type text into an input box.

## Commands

| Command | What it does |
| --- | --- |
| Base64 Bench: Encode Selection to Base64 (or Whole File) | Replace the selection (or file) with its Base64 |
| Base64 Bench: Decode Base64 Selection (or Whole File) | Replace the selection (or file) with the decoded text |
| Base64 Bench: Encode Selection to URL-safe Base64 | Base64URL alphabet (`- _`) |
| Base64 Bench: Encode Selection to Base64 in New File | Keep the original, open the result beside it |
| Base64 Bench: Decode Base64 Selection to New File | Keep the original, open the decoded text beside it |
| Base64 Bench: Encode Selection to Base64 and Copy | Result goes to the clipboard |
| Base64 Bench: Decode Base64 Selection and Copy | Decoded result goes to the clipboard |
| Base64 Bench: Inspect Base64 String (Length, Alphabet, Content Type) | Report about a Base64 string |
| Base64 Bench: Encode File to Base64 (Pro) | Any file, including binary, to Base64 |
| Base64 Bench: Convert File to Base64 Data URI (Pro) | `data:<mime>;base64,…` with the MIME type guessed from the extension |
| Base64 Bench: Decode Base64 to File (Pro) | Write decoded bytes to a file, extension guessed from the content |
| Base64 Bench: Batch Encode Folder to Base64 Manifest (Pro) | Every file in a folder as a JSON or CSS manifest |
| Base64 Bench: Get Pro / See What Pro Adds… | Free vs Pro list |
| Base64 Bench: Enter Pro License Key… | Paste your Gumroad key |

## Free vs Pro

Everything in the left column is free, complete, and stays free. Pro ($5, one-time) only adds the right column.

| Free (included) | Pro extras ($5) |
| --- | --- |
| Encode and decode selections, multiple selections or whole text files | Encode any file, including images, fonts and PDFs, to Base64 |
| In place, new file, or clipboard | Convert a file to a Base64 data URI with the right MIME type |
| URL-safe Base64, padding and wrap settings | Decode a Base64 string or data URI back into a binary file |
| Hex dump for binary results, Base64 inspector, clear errors | Batch-encode a folder into a JSON manifest, data-URI manifest, or CSS custom properties |

[Get Base64 Bench Pro on Gumroad ($5)](https://woodbetweenstudio.gumroad.com/l/base64-bench-pro). After purchase, Gumroad shows a license key like `XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX`. Run **Base64 Bench: Enter Pro License Key…** and paste it. The key is checked on your machine by format only and is stored in your VS Code settings; the extension never contacts Gumroad or any other server.

## Privacy

Base64 Bench makes no network requests and collects no telemetry. Encoding and decoding use your editor and Node.js on your machine.

## Support

Questions: woodbetweenstudio+plugins@mail.grokbot.com

## License

MIT. Publisher: Wood Between Studio.
