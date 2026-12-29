# OpenKGP — IIT Kharagpur 3D Campus Explorer

A low-poly 3D open-world browser game/map of **IIT Kharagpur**, built from real **1:1 metric OpenStreetMap data** (`291` building footprints, `185` roads/footpaths, `TSG Lake` with its inner island, stadiums, parks, and real landmark locations) using **TypeScript, Vite, and Three.js**.

Tuned to run smoothly in Chrome on integrated laptop GPUs (measured ~60 FPS on Intel Iris Xe).

## Quickstart

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in Chrome.

To check types and create a production build:

```bash
npm run build
```

## Controls

| Key / Action | Effect |
| --- | --- |
| `WASD` / Arrow Keys | Walk / drive |
| `Shift` | Sprint / turbo cycle |
| `Space` | Jump |
| Mouse Drag / Double-click | Look around / pointer lock |
| Scroll | Zoom (street level to aerial) |
| `C` | Mount / dismount campus bicycle |
| `V` | Toggle 1st-person / 3rd-person view |
| `T` | Cycle sky (`Morning` / `Afternoon` / `Golden Hr` / `Night`) |
| `M` | Open interactive real campus map (click pin or spot to jump) |
| `L` | Toggle floating landmark labels |

## Project Structure

```text
openkgp/
├── data/
│   └── overpass_query.ql         # Reproducible OpenStreetMap Overpass query
├── scripts/
│   ├── process_osm.py            # Converts raw OSM JSON -> src/data/kgpCampus.json
│   ├── fetch_refs.py             # Optional Wikimedia Commons photo fetcher
│   ├── fetch_wiki_refs.py        # Optional Wikipedia photo fetcher
│   └── fetch_metakgp.py          # Optional MetaKGP Wiki metadata/photo fetcher
└── src/
    ├── main.ts                   # Entry point
    ├── style.css                 # HUD & map overlay styling
    ├── data/
    │   └── kgpCampus.json        # Processed 1:1 metric campus vectors (tracked)
    └── game/
        ├── constants.ts          # Palette, time-of-day presets, quality settings
        ├── types.ts              # Shared TypeScript interfaces
        ├── utils.ts              # PRNG, math helpers, lowPolyMat, auto-fit signs
        ├── engine.ts             # Renderer, camera rig, lighting & animation loop
        ├── data/
        │   └── campusData.ts     # OSM queries, landmark pins, spawn points
        ├── entities/
        │   ├── player.ts         # Player explorer + rideable bicycle
        │   └── campusEntities.ts # Real-road pedestrians, buses, totos, cars, dogs
        ├── world/
        │   ├── sky.ts            # Sky dome shader, sun/moon, clouds, birds
        │   ├── collision.ts      # Fast polygon & TSG Lake water collision
        │   ├── realWorld.ts      # Merged terrain, roads, lake, 291 footprints, trees
        │   └── landmarks/        # Modular photo-matched hero buildings
        │       ├── shared.ts     # Shared materials & signboard helper
        │       ├── mainBuilding.ts
        │       ├── academic.ts   # Vikramshila & Takshashila
        │       ├── heritage.ts   # Nehru Museum, Alumni Clock Tower, Puri Gate
        │       ├── hangouts.ts   # Tikka, TechM, Heritage/CCD, Billoo's, floodlights
        │       └── index.ts
        └── ui/
            ├── hud.ts            # Controls, toast, location pill, FPS badge
            └── minimap.ts        # Live OSM minimap & clickable fast-travel map
```

## Updating Real Campus Map Data

1. Fetch fresh OSM JSON using `data/overpass_query.ql` (via Overpass API or `overpass-turbo.eu`) and save to `data/iitkgp_osm.json` (git-ignored).
2. Run:
   ```bash
   python3 scripts/process_osm.py
   ```
3. Commit the updated `src/data/kgpCampus.json`.

## Attribution

- Map geometry & names: **© OpenStreetMap contributors** (ODbL).
- Campus history & landmark reference: **MetaKGP Wiki** (`wiki.metakgp.org`) and **Wikimedia Commons**.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on adding or refining buildings, halls, entities, and future gameplay systems.
