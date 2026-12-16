#!/usr/bin/env python3
"""Builds the catalog photos from free-license Wikimedia Commons files.

Reads scripts/catalog-images.json ({"<product key>": ["File:<title>", ...]}), downloads a
1600px rendition of each file (Commons applies the EXIF rotation in renditions), centre-crops
it to 4:3 and writes frontend/public/images/catalog/<key>-<n>.webp (1200px) and
<key>-<n>-640.webp. It also writes scripts/catalog-credits.json (author, license, source page)
for the README.

Requires `cwebp` (brew install webp) and `sips` (macOS).
Run: python3 -I scripts/build-catalog-images.py [--keep-existing]
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "scripts" / "catalog-images.json"
CREDITS = ROOT / "scripts" / "catalog-credits.json"
OUT = ROOT / "frontend" / "public" / "images" / "catalog"
UA = {"User-Agent": "TechStoreDemo/1.0 (catalog image build script)"}
API = "https://commons.wikimedia.org/w/api.php?"
ALLOWED = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [1-4]\.0)", re.I)


def fetch(url: str) -> bytes:
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError(f"rate limited: {url}")


def file_info(title: str) -> dict:
    params = dict(action="query", format="json", titles=title, prop="imageinfo",
                  iiprop="url|extmetadata", iiurlwidth=1600)
    pages = json.loads(fetch(API + urllib.parse.urlencode(params)))["query"]["pages"]
    info = next(iter(pages.values()))["imageinfo"][0]
    meta = info["extmetadata"]

    def text(key: str) -> str:
        return re.sub(r"<[^>]+>", "", meta.get(key, {}).get("value", "")).strip()

    return {
        "title": title,
        "thumb": info["thumburl"],
        "page": info["descriptionurl"],
        "license": text("LicenseShortName"),
        "author": re.sub(r"\s+", " ", text("Artist"))[:120] or "Unknown",
    }


def pixel_size(image: pathlib.Path) -> tuple:
    """Real width and height (a rendition can be smaller than requested for small originals)."""
    out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(image)],
                         check=True, capture_output=True, text=True).stdout
    return tuple(int(v) for v in re.findall(r"pixel(?:Width|Height): (\d+)", out))


def crop_box(width: int, height: int) -> tuple:
    """Largest centred 4:3 box."""
    if width * 3 > height * 4:
        w = height * 4 // 3
        return ((width - w) // 2, 0, w, height)
    h = width * 3 // 4
    return (0, (height - h) // 2, width, h)


def main() -> None:
    manifest = json.loads(MANIFEST.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    credits = []
    with tempfile.TemporaryDirectory() as tmp:
        for key, titles in manifest.items():
            for n, title in enumerate(titles, start=1):
                info = file_info(title)
                if not ALLOWED.match(info["license"]):
                    sys.exit(f"{title}: license {info['license']!r} is not allowed")
                credits.append({"file": f"{key}-{n}.webp",
                                **{k: info[k] for k in ("title", "author", "license", "page")}})
                print(f"{key}-{n}: {info['license']} · {title}")
                if "--keep-existing" in sys.argv and (OUT / f"{key}-{n}-640.webp").exists():
                    continue
                src = pathlib.Path(tmp) / f"{key}-{n}.src"
                src.write_bytes(fetch(info["thumb"]))
                png = src.with_suffix(".png")  # sips converts any input; cwebp reads PNG reliably
                subprocess.run(["sips", "-s", "format", "png", str(src), "--out", str(png)],
                               check=True, capture_output=True)
                x, y, w, h = crop_box(*pixel_size(png))
                for width, suffix in ((1200, ""), (640, "-640")):
                    target = OUT / f"{key}-{n}{suffix}.webp"
                    subprocess.run(["cwebp", "-quiet", "-q", "72", "-m", "6", "-metadata", "none",
                                    "-crop", str(x), str(y), str(w), str(h),
                                    "-resize", str(width), "0", str(png), "-o", str(target)],
                                   check=True)
                time.sleep(1)
    CREDITS.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
