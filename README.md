# Crucible Bellows

A single-screen 2D HTML5 Canvas foundry puzzle game with zero external dependencies.

## Features
- **Split Foundry Environment:** Cool slate-steel Factory Floor (left) and warm brick Furnace Area (right), responsive 16:9 layout with HiDPI scaling.
- **Interactive Air Bladders & Molten-Slag Bellows:** Click any bellows (or press `E` / `F` nearby) to compress it, build pressure, and transfer heat along glowing conduits into linked furnaces.
- **Temperature & Cooling System:** Three furnaces (`FORGE`, `CRUCIBLE`, `SLAG`) with live `°C` readouts, mounted heat gauges, green safe-zone brackets (`650°C–1050°C`), dynamic glow, and cooling over time.
- **Gravity Rotation:** Every 5th bellows action smoothly rotates gravity 90° clockwise (`↓ → ← → ↑ → →`), shifting movable foundry crates/ingots and molten slag droplets.
- **Two Playable Levels:**
  - **Level 1 · First Heat:** Beginner-friendly introduction with calm cooling.
  - **Level 2 · Cross-Draft:** Cross-linked furnace nodes, extra active cooling slag crusts, faster cooling, and gravity-draft insulation.
- **Complete Loop:** Main Menu with level selection & How to Play, Victory Screen (`NEXT LEVEL` / `PLAY AGAIN`), Game Over Screen (`RESTART`), and synthesized Web Audio API sound effects with Sound ON/OFF toggles.

## Controls
- **`WASD` / Arrow Keys:** Move & jump (`S` / `↓` to fast-fall).
- **Click Bellows / `E` / `F`:** Compress an air bladder to heat its connected furnace.
- **Click Floor:** Move toward that spot (click above player or double-click to jump).

## How to Play
Open [index.html](index.html) directly in any modern browser.
