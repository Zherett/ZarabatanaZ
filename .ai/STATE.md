# Project State — ZarabatanaZ

## Architecture & Stack
- **Stack:** React + TypeScript + Vite + Tailwind CSS + Three.js (`c:\Users\Zheret\Documents\GitHub\ZarabatanaZ`).
- **Current Version:** `0.23.0` (`package.json` L4 & `src/components/GameOverlays.tsx` L207: `ZARABATANAZ · v0.23.0 BETA`).
- **Core Split:** `src/game/` owns Three.js rendering, physics, AI, procedural textures, and audio; `src/components/` owns React HUD, menus, inventory, briefing, and workshop modals.
- **HUD Bridge:** `GameEngine.ts` pushes snapshots via `emitHud()` matching `GameHudState` (`src/game/types.ts`), initialized in `src/App.tsx`.

## Settled Decisions & Constraints
- **Shell Commands:** Windows PowerShell blocks `npm.ps1`; always run `npm.cmd run lint` (`tsc --noEmit`) and `npm.cmd run build` (`vite build`).
- **Auto-Versioning:** Global rule (`C:\Users\Zheret\.gemini\config\GEMINI.md`) auto-bumps SemVer in `package.json` + `src/components/GameOverlays.tsx` in the final edit batch before lint/build.
- **Drop Caps:** Floor item caps apply to world/chest/balloon/enemy spawns; player drops and stripped attachments must pass `bypassFloorCap: true`.
- **No Git:** Workspace has no `.git` directory.

## Active Files
- `src/game/GameEngine.ts` — Main 3D loop, player movement/parkour, weapons, attachments, strip-from-floor hold mechanic, robot AI, drops, and HUD emission.
- `src/game/maze.ts` — House-in-construction map geometry, walls, windows, beams, rebar, baseboards, and perimeter wall.
- `src/game/textures.ts` — Procedural canvas textures (brick, concrete, wood, cardboard, balloons).
- `src/game/robotModels.ts` — Tank, spider, and boss 3D models & materials.
- `src/game/galleryRange.ts` — Shooting range & sniper mode geometry, displays, and targets.
- `src/game/types.ts` & `src/App.tsx` — Shared game types and top-level React state wiring.
- `src/components/GameHUD.tsx` — Crosshair, prompts, circular hold-to-strip progress ring, weapon/status HUD.
- `src/components/GameOverlays.tsx` — Main menu, `TacticalModeCard`, redesigned `InventoryModal`, version banner.
- `src/components/ModeBriefingModal.tsx` — Compact mode briefing & Robot Invasion difficulty selector.
- `src/components/ArsenalCarouselModal.tsx` — 3D Workshop showcase with variant arrows & enemy HP bars.
- `src/components/WeaponIcons.tsx` — Vectorized SVG icons for weapons, attachments, and consumables.

## Current Status & Next Milestone
- **Status:** Clean build (`0.23.0`), all tasks through hold-to-strip floor weapon attachments completed and verified.
- **Next:** Awaiting user's next request.
