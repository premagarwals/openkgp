# Contributing to OpenKGP

Welcome! OpenKGP is split into small, self-contained modules so multiple contributors can refine buildings, roads, entities, and future gameplay mechanics in parallel with minimal merge conflicts.

## Where to Edit

- **Refining or adding a hero building / monument**
  1. Create or edit a focused file in `src/game/world/landmarks/` (e.g. `nalanda.ts`, `lbsHall.ts`, `gymkhana.ts`).
  2. Reuse `LandmarkMaterials` and `addSign()` from `landmarks/shared.ts`.
  3. Register it in `src/game/world/landmarks/index.ts`.
  4. If the hero replaces a generic OpenStreetMap extrusion, add a matching exclusion condition in `src/game/world/realWorld.ts` so there is no double-box Z-fighting.
- **Adding a fast-travel pin or updating spawn orientation**
  - Edit `REAL_LANDMARKS` in `src/game/data/campusData.ts` (`spawnYaw`: `0` = South, `Math.PI` = North, `Math.PI / 2` = East, `-Math.PI / 2` = West).
- **People, dogs, cycles, totos, buses, cars**
  - Edit `src/game/entities/campusEntities.ts`.
- **Player controls or cycle physics**
  - Edit `src/game/entities/player.ts`.
- **Minimap, HUD, or overlays**
  - Edit `src/game/ui/minimap.ts`, `src/game/ui/hud.ts`, and `src/style.css`.

## Performance Budget (Integrated Laptop GPUs)

- Keep meshes **low-poly** with `flatShading: true` (`lowPolyMat()`).
- Prefer `InstancedMesh` or `mergeGeometries()` for repeated props/trees/buildings instead of hundreds of separate `THREE.Mesh` objects.
- Avoid allocating `THREE.Vector3` inside per-frame loops.
- Keep `data/refs/` and raw OSM dumps git-ignored; do **not** commit large reference photo sets.

## Branch & PR Checklist

1. Create a feature branch (e.g. `git checkout -b landmark/nalanda`).
2. Run `npm run build` and confirm `tsc --noEmit` and Vite succeed with zero errors.
3. Verify no console/WebGL errors and smooth FPS in Chrome.
4. Open a PR with a brief note and screenshot(s) of the updated area.
