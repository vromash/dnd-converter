# DnD Converter

An Obsidian plugin: a D&D converter panel in the right sidebar. Unlike generic
unit converters, it is built for the table — the units and the coins follow
the rules (5e), and the panel sits one click away while you play.

- **Length / weight**: feet ↔ meters, miles ↔ kilometers, pounds ↔ kilograms — type into either field, the other updates live.
- **More conversions** (collapsible section): temperature °F ↔ °C, ounces ↔ grams, gallons ↔ liters.
- **Coins**: copper / silver / electrum / gold / platinum — pick "from → to" (5e rates: 1 gp = 10 sp = 100 cp, 1 pp = 10 gp, 1 ep = 5 sp).
- A **⇄** button in every row swaps the units/coins.
- Open it via the ruler icon in the left ribbon or the "Open DnD converter" command.
- Values and coin selections are remembered between sessions.

## Installation

### Via BRAT (recommended)

1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin.
2. Command palette → **BRAT: Add a beta plugin for testing**.
3. Enter `vromash/dnd-converter` — BRAT installs the plugin and auto-updates
   it on new releases.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the
   [latest release](https://github.com/vromash/dnd-converter/releases/latest).
2. Put them into `<vault>/.obsidian/plugins/dnd-converter/`.
3. Restart Obsidian and enable **DnD Converter** in Community plugins.

## License

[MIT](LICENSE)
