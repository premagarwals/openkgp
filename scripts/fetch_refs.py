#!/usr/bin/env python3
"""
Polite Wikimedia Commons fetcher for IIT Kharagpur reference photos.
Uses minimal batched queries + proper User-Agent + delays to avoid 429 rate limits.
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

API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {
    "User-Agent": "OpenKGP-CampusMap/0.2 (https://github.com/openkgp; openkgp@example.org) Python/3.14"
}

# Just 4 compact OR-grouped searches + 1 category listing -> tons of photos in 5 requests!
BATCH_QUERIES = [
    ("academic", 'filetype:bitmap "IIT Kharagpur" (Nalanda OR Vikramshila OR Takshashila OR Library OR Kalidas OR Netaji OR VGSOM)'),
    ("heritage_gate", 'filetype:bitmap "IIT Kharagpur" ("Puri Gate" OR "Clock Tower" OR "Nehru Museum" OR Hijli OR Gymkhana OR "Jnan Ghosh")'),
    ("halls", 'filetype:bitmap "IIT Kharagpur" ("Hall of Residence" OR Patel OR Azad OR Nehru OR LBS OR RK OR RP OR MMM OR LLR OR HJB OR BRH)'),
    ("campus", 'filetype:bitmap "IIT Kharagpur" ("Tech Market" OR Hospital OR "Scholars Avenue" OR Department OR lake OR Tikka)'),
]


def api_get(params: dict) -> dict:
    params["format"] = "json"
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < 2:
                wait = 6 * (attempt + 1)
                print(f"  Rate-limited (429), sleeping {wait}s...")
                time.sleep(wait)
                continue
            raise
    return {}


def slug(s: str) -> str:
    s = re.sub(r"^File:", "", s)
    s = re.sub(r"\.[a-zA-Z0-9]+$", "", s)
    s = re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_").lower()
    return s[:72]


def download(url: str, dest: Path) -> bool:
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = resp.read()
            if len(data) < 3000:
                return False
            dest.write_bytes(data)
            return True
        except Exception as exc:
            if attempt == 0:
                time.sleep(3)
                continue
            print(f"  WARN {dest.name}: {exc}")
            return False
    return False


def main():
    manifest_path = OUT_DIR / "manifest.json"
    existing = json.loads(manifest_path.read_text()) if manifest_path.exists() else []
    seen_titles = {e["title"] for e in existing}
    candidates = []

    for tag, q in BATCH_QUERIES:
        try:
            res = api_get({
                "action": "query",
                "generator": "search",
                "gsrsearch": q,
                "gsrnamespace": "6",
                "gsrlimit": "15",
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": "800",
            })
            pages = res.get("query", {}).get("pages", {})
            print(f"Query [{tag}]: {len(pages)} hits")
            for page in pages.values():
                title = page.get("title", "")
                if title in seen_titles:
                    continue
                if not title.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                    continue
                info_list = page.get("imageinfo")
                if not info_list:
                    continue
                info = info_list[0]
                if info.get("width", 0) < 300 or info.get("height", 0) < 200:
                    continue
                url = info.get("thumburl") or info.get("url")
                if not url:
                    continue
                seen_titles.add(title)
                candidates.append((tag, title, url, info.get("mime", "image/jpeg"), info.get("thumbwidth") or info.get("width"), info.get("thumbheight") or info.get("height")))
        except Exception as exc:
            print(f"WARN query {tag}: {exc}")
        time.sleep(2.5)

    print(f"Downloading {len(candidates)} new reference photos...")
    for tag, title, url, mime, w, h in candidates:
        ext = ".png" if mime == "image/png" else ".webp" if mime == "image/webp" else ".jpg"
        fname = f"{tag}__{slug(title)}{ext}"
        dest = OUT_DIR / fname
        if dest.exists() or download(url, dest):
            existing.append({"file": fname, "tag": tag, "title": title, "w": w, "h": h})
            print(f"  OK {fname}")
        time.sleep(0.45)

    manifest_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")
    print(f"\nTotal real IIT KGP photos saved: {len(existing)} in {OUT_DIR}")


if __name__ == "__main__":
    main()
