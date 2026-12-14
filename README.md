# Color Shift

A light-mixing puzzle. Shine coloured light on a grid and match the target picture in as few moves as you can.

🎮 **[Play on itch.io](https://splotcha.itch.io/color-shift)**

---

## How to Play

1. Pick a brush colour from the palette.
2. Tap a tile. The light lands on that tile **and its four neighbours**.
3. Make every tile match the target dot in its corner.

### Light rules

| Light | Result |
|-------|--------|
| Red + Green | Yellow |
| Green + Blue | Cyan |
| Red + Blue | Magenta |
| Red + Green + Blue | White |
| Same colour again | Cancels out (Red + Red = Dark) |

- Mixed brushes (Yellow, Cyan, Magenta, White) shine several colours in **one move**.
- 🔒 Locked tiles can't be tapped, but light from neighbours still reaches them.
- Every puzzle has a **par**: the true minimum number of moves, worked out by the game's solver. Match par for ★★★.

### Controls

| Key | Action |
|-----|--------|
| `1`–`7` / right-click | Choose brush |
| `Z` / `Backspace` | Undo |
| `R` | Restart |
| `H` | Hint (caps the level at ★★) |
| `L` | Show colour letters (colour-blind aid) |
| `M` | Sound on/off |
| `Esc` | Back |

Hover a tile with the mouse to preview what it will become.

---

## Modes

- **Levels**: 100 levels in six chapters, all unlocked. Chapter 1 uses red light only; each later chapter adds one idea (a second colour, mixing, blue, mixed brushes, white) and starts easy again. New ideas get a short hands-on pop-up the first time they appear.
- **Daily Puzzle**: the same puzzle for everyone each day. Easy on Monday, hardest on Sunday.
- **Endless**: rounds that follow the campaign's difficulty curve.

Progress, stars and settings are saved in local storage.

---

## Run Locally

```bash
npm install
npm start        # desktop app (Electron)
npm run serve    # or play in a browser at http://localhost:5178
npm test         # solver and level tests
```

Requires [Node.js](https://nodejs.org/).

---

## Project Layout

- `index.html`, `css/style.css`: page and styles
- `js/engine.js`: puzzle rules, generator and exact solver (no DOM)
- `js/levels.js`: campaign, daily and endless definitions
- `js/game.js`: UI, input, saving
- `js/audio.js`: small WebAudio sound effects
- `tests/`: Node tests for the engine and every level
