#!/usr/bin/env python3
"""
Fetches real IIT Kharagpur landmark info + reference photos from MetaKGP Wiki
(https://wiki.metakgp.org/api.php) using polite MediaWiki API batch queries.
"""
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REFS_DIR = ROOT / "data" / "refs"
META_DIR = ROOT / "data" / "metakgp"
REFS_DIR.mkdir(parents=True, exist_ok=True)
META_DIR.mkdir(parents=True, exist_ok=True)

API = "https://wiki.metakgp.org/api.php"
HEADERS = {
    "User-Agent": "OpenKGP-CampusMap/0.4 (IIT Kharagpur 3D campus explorer; openkgp@local) Python/3.14"
}

PAGES = [
    "Main Building",
    "Central Library",
    "Nalanda Classroom Complex",
    "Vikramshila",
    "Takshashila",
    "Kalidas Auditorium",
    "Netaji Auditorium",
    "Technology Students' Gymkhana",
    "Gymkhana",
    "TSG Lake",
    "Jnan Ghosh Stadium",
    "Tata Sports Complex",
    "Puri Gate",
    "Clock Tower",
    "Alumni Clock Tower",
    "Nehru Museum of Science and Technology",
    "Hijli Shaheed Bhavan",
    "Tech Market",
    "B. C. Roy Technology Hospital",
    "Tikka",
    "Chedi's",
    "Heritage",
    "Billoo's",
    "Scholars' Avenue",
    "2.2",
    "PAN Loop",
    "Patel Hall of Residence",
    "Azad Hall of Residence",
    "Nehru Hall of Residence",
    "Rajendra Prasad Hall of Residence",
    "Radhakrishnan Hall of Residence",
    "Lal Bahadur Shastri Hall of Residence",
    "Lala Lajpat Rai Hall of Residence",
    "Madan Mohan Malaviya Hall of Residence",
    "Meghnad Saha Hall of Residence",
    "Homi Jehangir Bhabha Hall of Residence",
    "Bidhan Chandra Roy Hall of Residence",
    "Sarojini Naidu / Indira Gandhi Hall of Residence",
    "Mother Teresa Hall of Residence",
    "Vidyasagar Hall of Residence",
    "Vinod Gupta School of Management",
]


def get_json(params: dict) -> dict:
    params["format"] = "json"
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def slug(s: str) -> str:
    s = re.sub(r"^File:", "", s)
    s = re.sub(r"\.[a-zA-Z0-9]+$", "", s)
    s = re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_").lower()
    return s[:64]


def download(url: str, dest: Path) -> bool:
    if url.startswith("//"):
        url = "https:" + url
    elif url.startswith("/"):
        url = "https://wiki.metakgp.org" + url
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = resp.read()
        if len(data) < 2500:
            return False
        dest.write_bytes(data)
        return True
    except Exception as exc:
        print(f"  WARN {dest.name}: {exc}")
        return False


def main():
    pages_out = []
    image_titles: list[tuple[str, str]] = []
    seen_imgs: set[str] = set()

    # Fetch page summaries & image lists in batches of 10
    for i in range(0, len(PAGES), 10):
        batch = PAGES[i : i + 10]
        try:
            res = get_json({
                "action": "query",
                "titles": "|".join(batch),
                "redirects": "1",
                "prop": "extracts|images",
                "exintro": "1",
                "explaintext": "1",
                "exlimit": "max",
                "imlimit": "max",
            })
        except Exception as exc:
            print(f"WARN batch {i}: {exc}")
            continue

        for p in res.get("query", {}).get("pages", {}).values():
            if "missing" in p:
                continue
            title = p.get("title", "")
            extract = (p.get("extract") or "").strip()
            imgs = [im["title"] for im in p.get("images", []) if im["title"].lower().endswith((".jpg", ".jpeg", ".png", ".webp"))]
            pages_out.append({"title": title, "extract": extract[:900], "images": imgs})
            for ft in imgs:
                if ft in seen_imgs:
                    continue
                fl = ft.lower()
                if any(skip in fl for skip in ("logo", "icon", "crest", "emblem", "seal", "map")):
                    continue
                seen_imgs.add(ft)
                image_titles.append((slug(title)[:20], ft))
        time.sleep(0.5)

    (META_DIR / "pages.json").write_text(json.dumps(pages_out, indent=2), encoding="utf-8")
    print(f"Fetched {len(pages_out)} MetaKGP pages, {len(image_titles)} candidate images")

    # Resolve image URLs in batches of 25
    downloaded = []
    for i in range(0, len(image_titles), 25):
        batch = image_titles[i : i + 25]
        tag_map = {t: tag for tag, t in batch}
        try:
            res = get_json({
                "action": "query",
                "titles": "|".join(t for _, t in batch),
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": "800",
            })
        except Exception as exc:
            print(f"WARN imageinfo {i}: {exc}")
            continue

        for p in res.get("query", {}).get("pages", {}).values():
            ft = p.get("title", "")
            infos = p.get("imageinfo")
            if not infos:
                continue
            info = infos[0]
            if info.get("width", 0) < 250 or info.get("height", 0) < 180:
                continue
            url = info.get("thumburl") or info.get("url")
            if not url:
                continue
            mime = info.get("mime", "image/jpeg")
            ext = ".png" if mime == "image/png" else ".webp" if mime == "image/webp" else ".jpg"
            tag = tag_map.get(ft, "meta")
            fname = f"meta_{tag}__{slug(ft)}{ext}"
            dest = REFS_DIR / fname
            if dest.exists() or download(url, dest):
                downloaded.append({"file": fname, "tag": tag, "title": ft, "url": url})
                print(f"  OK {fname}")
            time.sleep(0.2)
        time.sleep(0.4)

    (META_DIR / "manifest.json").write_text(json.dumps(downloaded, indent=2), encoding="utf-8")
    print(f"\nDONE! Saved {len(downloaded)} MetaKGP photos + {len(pages_out)} page notes.")


if __name__ == "__main__":
    main()
