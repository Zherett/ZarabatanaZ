# Session Handoff

## Active Objective
All planned features and fixes up through **v0.23.0** of **ZarabatanaZ** (3D Three.js + React + TypeScript blowgun FPS) are completed, built, and verified (`npm.cmd run lint` and `npm.cmd run build` passed with 0 errors). Ready for the user's next feature request or polish pass.

## Completed
- `package.json` & `src/components/GameOverlays.tsx` — Project bumped to **`0.23.0`** (`ZARABATANAZ · v0.23.0 BETA`).
- `src/game/maze.ts` & `src/game/textures.ts` — Overhauled house-in-construction map (thinner brick walls, concrete beams/pillars, exposed rebar, boarded exterior windows, outer perimeter wall with glass shards, fixed baseboard z-fighting, fixed red balloon tongue).
- `src/game/GameEngine.ts` — Implemented parkour vaulting over low walls/windows with +2m sound detection, cardboard box chests & ammo drops, robot AI improvements (attack-origin investigation, spider shortest-path climbing, 4 Robot Invasion difficulties Easy/Normal/Advanced/Hard, death fall animation, floor item caps with `bypassFloorCap: true`), articulated `+10` belt ammo holder + 3-phase inspect animation, drone altitude fix (`5.75m+`), target distant z-fighting fix (`polygonOffset`), and **hold `[E]` / interact to strip attachments from floor weapons** (mouthpiece first, then ammo holder, smart equip/drop + left-hand animation).
- `src/game/robotModels.ts` — Added `polygonOffset` to robot head target materials; tank/spider variants & dark cardboard spider boss.
- `src/game/galleryRange.ts` — Overhauled Sniper & Shooting Range visuals (brick/concrete/wood), added belt holder to range/sniper/gallery, renamed `PORTA-DARDOS +3`.
- `src/components/GameHUD.tsx`, `src/game/types.ts`, `src/App.tsx` — Added circular SVG progress ring below crosshair (`stripAttachmentProgress`, `stripAttachmentLabel`, `stripAttachmentColor`) with keyboard key or `GamepadButtonIcon`.
- `src/components/GameOverlays.tsx` & `src/components/WeaponIcons.tsx` — Redesigned `InventoryModal` (top bag-tier + 6 supply/consumable chips, fixed-height accessory slots, vectorized icons), polished opaque `TacticalModeCard` menus, removed redundant labels.
- `src/components/ModeBriefingModal.tsx` — Compact zero-scroll mode briefing modals with 3-card difficulty strip (`INIMIGOS`, `EM CAMPO`, `CHEFE`).
- `src/components/ArsenalCarouselModal.tsx` — Variant navigation arrows (weapons, scissors, targets, bags, enemies, attachments), enemy HP bars per difficulty, renamed `PORTA-DARDOS +3`.

## Key Files & Symbols
- `package.json` (L4): `version` (`"0.23.0"`).
- `src/components/GameOverlays.tsx` (L207): UI version banner (`ZARABATANAZ · v0.23.0 BETA`); also hosts `TacticalModeCard` and `InventoryModal`.
- `src/game/GameEngine.ts`: Core Three.js engine — `emitHud()`, `rebuildEquippedWeaponMesh()` (~L1374), `updateWeaponTransform()` (~L8122), inspect animation (~L7478–L7648), flying drones (L1874, L8438), floor weapon strip-attachment logic & drop caps.
- `src/game/types.ts` & `src/App.tsx`: `GameHudState` contract (any new HUD field must be added to `types.ts`, initialized in `App.tsx`, and emitted in `GameEngine.ts`).
- `src/components/GameHUD.tsx`: In-game HUD, crosshair, interaction prompts, and circular strip-attachment ring (`top-[57%]`).
- `src/game/maze.ts`: Construction map geometry, walls, windows, baseboards (~L905–L921, ~L1078–L1091), perimeter wall.
- `src/game/textures.ts`: Procedural canvas textures (bricks, concrete, wood planks, cardboard, balloon faces ~L1046–L1088).

## Constraints & Rejected Approaches
- **Constraint (Windows PowerShell):** `npm` (`npm.ps1`) is blocked by ExecutionPolicy. Always use `npm.cmd run lint` (`tsc --noEmit`) and `npm.cmd run build` (`vite build`).
- **Constraint (Auto-Versioning):** Global rule in `C:\Users\Zheret\.gemini\config\GEMINI.md` requires bumping SemVer (`PATCH` for fixes/tweaks, `MINOR` for new features, ask before `MAJOR`) in `package.json` and `src/components/GameOverlays.tsx` in the same final edit batch before lint/build, and reporting `Versão: X → Y` at the end of the reply (skip for non-code turns or `"sem versionar"`).
- **Constraint (Floor Drops):** Always pass `bypassFloorCap: true` when dropping player-unequipped or stripped items/attachments so they never vanish due to floor item limits.
- **Constraint (Workspace):** Not a git repository (no `.git` folder); do not rely on `git diff` or `git status`.
- **Rejected:** Calling `formatGamepadButtonLabel` in `GameHUD.tsx` (does not exist — use the imported `<GamepadButtonIcon />` component instead).
- **Rejected:** Generic `if (this.currentWeaponGroup) {` edit targets in `GameEngine.ts` (matches both `rebuildEquippedWeaponMesh()` and `updateWeaponTransform()` — always include surrounding lines).

## Current Blockers / Open Questions
- None.

## Exact Next Step
1. Wait for the user's next instruction, then use `read_symbol.py` or targeted searches on the relevant file(s) listed in `Key Files & Symbols` before editing.
