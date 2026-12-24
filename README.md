# Quiet Links for Google Sheets™

A browser extension that stops link preview pop-ups covering your cells in Google Sheets, while keeping the links usable. For Firefox, Edge and Chrome.

Free, with no account. Made by TRAQX Software. **Not connected to, or endorsed by, Google.** Google Sheets is a trademark of Google LLC.

![Before and after: the link pop-up covering cells, and the same sheet without it](pictures/screenshot-1.png)

## What it does

- Point at or select a cell with a link, and no pop-up appears.
- **Ctrl + click** (⌘ + click on a Mac) opens the link.
- If a cell has several links, Ctrl + click shows the pop-up so you can choose. If it doesn't appear, move the mouse slightly.
- Click the extension's icon to switch either part off. Open sheets change straight away.

## Good to know

- Ctrl + click also selects cells in Google Sheets. If you use it to select several cells that contain links, turn off "Ctrl + click opens the link".
- The pop-up also holds Google's buttons to copy, edit or remove a link. To use them, switch the pop-ups back on from the extension's icon.
- At the right edge of the window, the extension may not be able to tell which cell a link belongs to. It then shows the pop-up instead of guessing.
- It relies on how Google builds the page. If Google changes that, the pop-ups may come back until we update it.

## Permissions

- Access to `docs.google.com/spreadsheets`: hide the pop-up there. It runs nowhere else.
- `storage`: remember your two switches.

See [PRIVACY.md](PRIVACY.md).

## Build and test

```
npm install
npm test               # checks it in Chromium against a stand-in page (set CHROME to the browser's path)
npm run lint           # Mozilla's checker
npm run build          # makes the Firefox and the Chrome/Edge packages in dist/ (needs Python 3)
```

The extension has no outside code: everything it runs is in `src/`, unminified.

## Help

[Open an issue](https://github.com/traqx-factory/quiet-links/issues). Please don't post private spreadsheet content there.
