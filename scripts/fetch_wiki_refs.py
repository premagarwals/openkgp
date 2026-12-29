#!/usr/bin/env python3
"""
Fetches real IIT Kharagpur campus photographs from:
1) English Wikipedia articles (IIT Kharagpur, Nehru Museum, etc.)
2) Wikimedia Commons Category:Indian Institute of Technology Kharagpur + subcategories
Uses just a few clean API calls with polite delays.
"""
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "data" / "refs"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": "OpenKGP-CampusMap/0.3 (IIT Kharagpur 3D campus project; https://openkgp.local) Python/3.14"
}

WIKI_ARTICLES = [
    "Indian Institute of Technology Kharagpur",
    "Nehru Museum of Science and Technology",
    "Technology Students' Gymkhana, IIT Kharagpur",
    "Vinod Gupta School of Management",
    "Kharagpur",
]


def get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def slug(s: str) -> str:
    s = re.sub(r"^File:", "", s)
    s = re.sub(r"\.[a-zA-Z0-9]+$", "", s)
    s = re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_").lower()
    return s[:72]


def download(url: str, dest: Path) -> bool:
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = resp.read()
        if len(data) < 3500:
            return False
        dest.write_bytes(data)
        return True
    except Exception as exc:
        print(f"  WARN {dest.name}: {exc}")
        return False


def main():
    manifest_path = OUT_DIR / "manifest.json"
    existing = json.loads(manifest_path.read_text()) if manifest_path.exists() else []
    seen_titles = {e["title"] for e in existing}
    file_titles: list[tuple[str, str]] = []

    # 1. Grab image filenames straight from Wikipedia articles (fast, curated!)
    titles_q = urllib.parse.urlencode({
        "action": "query",
        "titles": "|".join(WIKI_ARTICLES),
        "prop": "images",
        "imlimit": "max",
        "format": "json",
    })
    res = get_json(f"https://en.wikipedia.org/w/api.php?{titles_q}")
    for page in res.get("query", {}).get("pages", {}).values():
        pt = slug(page.get("title", "wiki"))[:16]
        for im in page.get("images", []):
            ft = im["title"]
            fl = ft.lower()
            if not fl.endswith((".jpg", ".jpeg", ".png", ".webp")):
                continue
            if any(skip in fl for skip in ("logo", "icon", "flag", "map", "seal", "emblem", "symbol", "crest", "commons-logo", "wikimedia", "question_book", "oojs")):
                continue
            if ft not in seen_titles:
                seen_titles.add(ft)
                file_titles.append((f"wiki_{pt}", ft))
    time.sleep(1.0)

    # 2. Check Commons subcategories of IIT Kharagpur (cat scan)
    sub_q = urllib.parse.urlencode({
        "action": "query",
        "list": "categorymembers",
        "cmtitle": "Category:Indian Institute of Technology Kharagpur",
        "cmtype": "subcat|file",
        "cmlimit": "100",
        "format": "json",
    })
    sub_res = get_json(f"https://commons.wikimedia.org/w/api.php?{sub_q}")
    subcats = []
    for m in sub_res.get("query", {}).get("categorymembers", []):
        t = m["title"]
        if m["ns"] == 14:
            subcats.append(t)
        elif m["ns"] == 6 and t.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            if t not in seen_titles:
                seen_titles.add(t)
                file_titles.append(("commons", t))
    print(f"Found {len(subcats)} Commons subcats:", subcats[:12])
    time.sleep(1.0)

    # Inspect up to 6 key campus building subcats
    for sc in subcats[:8]:
        sl = sc.lower()
        if any(skip in sl for skip in ("alumni", "faculty", "people", "logo", "student")):
            continue
        q = urllib.parse.urlencode({
            "action": "query",
            "list": "categorymembers",
            "cmtitle": sc,
            "cmtype": "file",
            "cmlimit": "50",
            "format": "json",
        })
        sr = get_json(f"https://commons.wikimedia.org/w/api.php?{q}")
        tag = slug(sc.replace("Category:", ""))[:20]
        for m in sr.get("query", {}).get("categorymembers", []):
            t = m["title"]
            if t.lower().endswith((".jpg", ".jpeg", ".png", ".webp")) and t not in seen_titles:
                seen_titles.add(t)
                file_titles.append((tag, t))
        time.sleep(0.8)

    print(f"Total unique candidate photos: {len(file_titles)}")

    # 3. Resolve thumbnail URLs via Commons API in batches of 35
    for i in range(0, len(file_titles), 35):
        batch = file_titles[i : i + 35]
        tag_map = {t: tag for tag, t in batch}
        q = urllib.parse.urlencode({
            "action": "query",
            "titles": "|".join(t for _, t in batch),
            "prop": "imageinfo",
            "iiprop": "url|mime|size",
            "iiurlwidth": "800",
            "format": "json",
        })
        try:
            r = get_json(f"https://commons.wikimedia.org/w/api.php?{q}")
        except Exception as exc:
            print(f"WARN batch {i}: {exc}")
            continue
        for page in r.get("query", {}).get("pages", {}).values():
            t = page.get("title", "")
            infos = page.get("imageinfo")
            if not infos:
                continue
            info = infos[0]
            if info.get("width", 0) < 350 or info.get("height", 0) < 220:
                continue
            url = info.get("thumburl") or info.get("url")
            mime = info.get("mime", "image/jpeg")
            ext = ".png" if mime == "image/png" else ".webp" if mime == "image/webp" else ".jpg"
            tag = tag_map.get(t, "kgp")
            fname = f"{tag}__{slug(t)}{ext}"
            dest = OUT_DIR / fname
            if dest.exists() or download(url, dest):
                existing.append({"file": fname, "tag": tag, "title": t, "w": info.get("thumbwidth") or info.get("width"), "h": info.get("thumbheight") or info.get("height")})
                print(f"  OK {fname}")
            time.sleep(0.35)
        time.sleep(1.0)

    manifest_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")
    print(f"\nDONE! Total real IIT KGP photos in {OUT_DIR}: {len(existing)}")


if __name__ == "__main__":
    main()
