#!/usr/bin/env python3
"""
Converts real IIT Kharagpur OpenStreetMap data (data/iitkgp_osm.json)
into a compact, 1:1 metric JSON dataset (src/data/kgpCampus.json)
centered near the Main Building (22.3195, 87.3100).

Coordinate system:
  +X = East  (meters)
  -Z = North (meters)
  +Z = South (meters)
  +Y = Up    (meters)
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "iitkgp_osm.json"
OUT = ROOT / "src" / "data" / "kgpCampus.json"

LAT0 = 22.3195
LON0 = 87.3100
M_LAT = 111320.0
M_LON = 111320.0 * math.cos(math.radians(LAT0))

# Tight real IIT Kharagpur campus crop (covers BRH/LBS/Nehru/Patel/MMM/LLR/MS/RK/RP,
# Puri Gate, TechM, BC Roy, TSG & Lake, Jnan Ghosh, TATA Sports, Main Bldg,
# Central Library, Takshashila, Kalidas/Gargi/Maitree, Nehru Museum, Nalanda, Hijli)
MIN_X, MAX_X = -1600.0, 1080.0
MIN_Z, MAX_Z = -440.0, 680.0


def project(lat: float, lon: float) -> tuple[float, float]:
    return (round((lon - LON0) * M_LON, 1), round(-(lat - LAT0) * M_LAT, 1))


def in_bounds(x: float, z: float, pad: float = 0.0) -> bool:
    return (MIN_X - pad) <= x <= (MAX_X + pad) and (MIN_Z - pad) <= z <= (MAX_Z + pad)


def poly_area(pts: list[list[float]]) -> float:
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return abs(a) * 0.5


def simplify_ring(pts: list[list[float]], eps: float = 0.5) -> list[list[float]]:
    if len(pts) <= 4:
        return pts
    out = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= eps:
            out.append(p)
    if len(out) > 2 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < eps:
        out.pop()
    return out


def classify_building(name: str, tags: dict) -> tuple[str, float]:
    """Returns (style_key, height_meters) based on real IIT KGP building info."""
    nl = name.lower()
    levels_raw = tags.get("building:levels")
    levels = None
    if levels_raw:
        try:
            levels = max(1, min(8, float(str(levels_raw).split(";")[0].split("-")[0])))
        except ValueError:
            levels = None

    if "main building" in nl:
        return ("main_building", 16.5)
    if "central library" in nl:
        return ("academic_cream", 15.0)
    if "nalanda" in nl:
        return ("modern_glass", 19.0)
    if "takshashila" in nl:
        return ("modern_glass", 16.0)
    if "j c bose" in nl:
        return ("academic_brick", 15.0)
    if "hall of residence" in nl or "hostel" in nl:
        h = (levels * 3.6 + 1.5) if levels else 13.5
        if any(k in nl for k in ("indira gandhi", "mother terese", "sarojini")):
            return ("hostel_pastel", h)
        if any(k in nl for k in ("lbs", "mmm", "brh")):
            return ("hostel_modern", max(h, 15.5))
        return ("hostel_cream", h)
    if "department" in nl or "dept" in nl or "school" in nl or "center" in nl or "research" in nl or "material science" in nl:
        h = (levels * 3.8 + 1.5) if levels else 12.5
        return ("academic_brick", h)
    if "canteen" in nl or "bank" in nl or "post" in nl or "market" in nl or "puri gate" in nl:
        return ("commercial", 6.5)
    if "tennis hall" in nl:
        return ("sports", 8.5)
    if "old building" in nl or "old hangar" in nl:
        return ("heritage", 10.0)
    if "block" in nl:
        return ("residential", 10.0)
    if levels:
        return ("residential", levels * 3.4 + 1.2)
    return ("default", 7.8)


def main():
    raw = json.loads(SRC.read_text(encoding="utf-8"))
    nodes: dict[int, tuple[float, float]] = {}
    ways_by_id: dict[int, dict] = {}
    for el in raw["elements"]:
        if el["type"] == "node":
            nodes[el["id"]] = project(el["lat"], el["lon"])
        elif el["type"] == "way":
            ways_by_id[el["id"]] = el

    buildings = []
    roads = []
    areas = []  # parks, pitches, stadium, swimming pool, water
    landmarks = []

    def get_pts(way: dict) -> list[list[float]]:
        return [[nodes[nid][0], nodes[nid][1]] for nid in way.get("nodes", []) if nid in nodes]

    def centroid(pts: list[list[float]]) -> tuple[float, float]:
        return (
            round(sum(p[0] for p in pts) / len(pts), 1),
            round(sum(p[1] for p in pts) / len(pts), 1),
        )

    # Process ways
    for el in raw["elements"]:
        if el["type"] != "way" or "tags" not in el:
            continue
        tags = el["tags"]
        pts = get_pts(el)
        if len(pts) < 2:
            continue
        cx, cz = centroid(pts)
        if not in_bounds(cx, cz, pad=80):
            continue

        # 1. Buildings
        if "building" in tags and len(pts) >= 4:
            ring = simplify_ring(pts, 0.45)
            if len(ring) < 3 or poly_area(ring) < 10:
                continue
            name = tags.get("name", "")
            style, height = classify_building(name, tags)
            buildings.append({
                "name": name,
                "style": style,
                "h": round(height, 1),
                "pts": ring,
                "cx": cx,
                "cz": cz,
            })
            continue

        # 2. Roads & footpaths
        if "highway" in tags:
            hw = tags["highway"]
            if hw in ("primary", "primary_link", "secondary", "tertiary", "residential", "unclassified", "service", "path", "footway", "cycleway", "steps", "track"):
                # Clip individual points softly inside wider border
                clipped = [p for p in pts if in_bounds(p[0], p[1], pad=180)]
                if len(clipped) < 2:
                    continue
                width_map = {
                    "primary": 11.0,
                    "primary_link": 7.0,
                    "secondary": 9.5,
                    "tertiary": 8.0,
                    "residential": 6.2,
                    "unclassified": 6.0,
                    "service": 4.4,
                    "cycleway": 3.0,
                    "footway": 2.4,
                    "path": 2.2,
                    "steps": 2.6,
                    "track": 3.5,
                }
                roads.append({
                    "name": tags.get("name", ""),
                    "hw": hw,
                    "w": width_map.get(hw, 5.0),
                    "pts": simplify_ring(clipped, 0.8),
                })
            continue

        # 3. Parks, Stadiums, Pitches, Swimming Pool
        leisure = tags.get("leisure", "")
        if leisure in ("park", "pitch", "stadium", "swimming_pool", "playground", "garden") and len(pts) >= 4:
            ring = simplify_ring(pts, 0.5)
            if len(ring) >= 3:
                areas.append({
                    "kind": leisure,
                    "name": tags.get("name", ""),
                    "pts": ring,
                    "holes": [],
                })
            continue

    # 4. Water relations (TSG Lake with inner island!)
    for el in raw["elements"]:
        if el["type"] == "relation" and el.get("tags", {}).get("natural") == "water":
            outer = []
            holes = []
            for m in el.get("members", []):
                w = ways_by_id.get(m["ref"])
                if not w:
                    continue
                ring = simplify_ring(get_pts(w), 0.5)
                if len(ring) < 3:
                    continue
                if m.get("role") == "inner":
                    holes.append(ring)
                else:
                    outer = ring
            if outer:
                areas.append({
                    "kind": "water",
                    "name": el["tags"].get("name", "Lake"),
                    "pts": outer,
                    "holes": holes,
                })

    # 5. Collect key named point-of-interest nodes (gates, canteens, Clock Tower, Nehru Museum, etc.)
    for el in raw["elements"]:
        if el["type"] != "node" or "tags" not in el:
            continue
        tags = el["tags"]
        name = tags.get("name", "")
        if not name:
            continue
        x, z = nodes[el["id"]]
        if not in_bounds(x, z):
            continue
        landmarks.append({
            "name": name,
            "x": x,
            "z": z,
            "amenity": tags.get("amenity", ""),
            "tourism": tags.get("tourism", ""),
        })

    # 6. Compute road-bound traffic paths (using actual named avenues!)
    traffic_roads = [
        r for r in roads
        if r["hw"] in ("primary", "secondary", "tertiary") and len(r["pts"]) >= 2
    ]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    result = {
        "origin": {"lat": LAT0, "lon": LON0},
        "bounds": {"minX": MIN_X, "maxX": MAX_X, "minZ": MIN_Z, "maxZ": MAX_Z},
        "buildings": buildings,
        "roads": roads,
        "areas": areas,
        "pois": landmarks,
        "trafficRoadCount": len(traffic_roads),
    }
    OUT.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT.stat().st_size / 1024
    print(f"Wrote {OUT} ({size_kb:.1f} KB)")
    print(f"  Buildings: {len(buildings)}")
    print(f"  Roads/paths: {len(roads)} (traffic arterial: {len(traffic_roads)})")
    print(f"  Areas (parks/pitches/water/pool): {len(areas)}")
    print(f"  POIs: {len(landmarks)}")


if __name__ == "__main__":
    main()
