"""Flags for a map set: data/sets/<set>/layers/flag.json and flags/<id>.svg.

    python -I tools/build_flags.py        the world set (below)
    python -I tools/build_flags.py us     US states: see US_SOURCE

Source: flagcdn.com's SVG pack (https://flagcdn.com/svg.zip, from Flagpedia,
built on Wikimedia Commons; the flags are public domain). Download it once
into .cache/flagcdn/svg.zip (the builder asked Tyler first, 2026-11-22):

    curl -sSL -o .cache/flagcdn/svg.zip https://flagcdn.com/svg.zip
    python -I tools/build_flags.py

The SVGs are copied unchanged. Their files are named by ISO 3166-1 alpha-2,
found here from Natural Earth's countries file (the one build_data.py uses)
by the place's id. Each flag keeps its true shape: `ratio` (width / height)
comes from the SVG's own width and height. Fails loudly unless every askable
place has a flag, and if the shapes look normalised (all the same ratio).
"""

import json
import re
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZIP = ROOT / ".cache" / "flagcdn" / "svg.zip"
NE = ROOT / ".cache" / "natural-earth" / "ne_50m_admin_0_countries.geojson"
SET_ID = sys.argv[1] if len(sys.argv) > 1 else "world"
SET = ROOT / "data" / "sets" / SET_ID
OUT_DIR = SET / "layers" / "flags"
OUT = SET / "layers" / "flag.json"

# US states (2026-11-23): flagcdn's pack has no state flags, so they come
# from Wikimedia Commons, one file per place, downloaded once into
# .cache/us-flags/<id>.svg (Tyler OK'd the source; current designs, so
# Minnesota's and Utah's 2024 flags):
#   https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_<State>.svg
#   except Georgia: "Flag of Georgia (U.S. state).svg", D.C.: "Flag of the
#   District of Columbia.svg". Commons rate-limits: a few seconds apart.
US_SOURCE = ROOT / ".cache" / "us-flags"
US_LICENCE = """Flags: Wikimedia Commons, "Flag of <state>.svg" (and "Flag of Georgia
(U.S. state).svg", "Flag of the District of Columbia.svg"), downloaded
2026-11-23. US state flags are in the public domain. Copied unchanged by
tools/build_flags.py us; renamed to the set's place ids.
"""

# Ids whose alpha-2 Natural Earth doesn't give (or gives as -99).
A2_FALLBACK = {"XKX": "xk", "FRA": "fr", "NOR": "no", "TWN": "tw", "PSE": "ps", "VAT": "va"}

LICENCE = """Flags: flagcdn.com's SVG pack (https://flagcdn.com/svg.zip), by Flagpedia.net,
based on Wikimedia Commons. Flag images are in the public domain (Flagpedia's
terms: "can be used freely without restriction"). Copied unchanged by
tools/build_flags.py; renamed from ISO alpha-2 to the set's place ids.
"""


def alpha2_by_id():
    """Place id (alpha-3 as build_data.py makes it) -> alpha-2, from Natural Earth."""
    out = {}
    for f in json.loads(NE.read_text(encoding="utf-8"))["features"]:
        p = f["properties"]
        a2 = next((p.get(k) for k in ("ISO_A2_EH", "ISO_A2") if p.get(k) not in (None, "-99")), None)
        if not a2:
            continue
        for k in ("ISO_A3", "ISO_A3_EH", "ADM0_A3"):
            if p.get(k) not in (None, "-99"):
                out.setdefault(p[k], a2.lower())
    return out


def ratio_of(svg):
    tag = re.search(r"<svg\b[^>]*>", svg, re.S).group(0)
    w = re.search(r'\bwidth="([\d.]+)', tag)
    h = re.search(r'\bheight="([\d.]+)', tag)
    if w and h:
        return float(w.group(1)) / float(h.group(1))
    vb = re.search(r'viewBox="[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)"', tag)
    if vb:
        return float(vb.group(1)) / float(vb.group(2))
    raise ValueError("no size")


def svg_problem(text):
    """Why a downloaded file mustn't be used as a flag, or None."""
    if not re.search(r"<svg\b", text):
        return "not an SVG"
    for bad in ("<script", "javascript:", "<foreignObject", 'href="http'):
        if bad in text:
            return f"contains {bad}"
    return None


def write(facts, licence):
    ratios = {v["ratio"] for v in facts.values()}
    if len(ratios) < 5:
        sys.exit(f"flag shapes look normalised ({sorted(ratios)}): need true ratios")
    (OUT_DIR / "LICENCE.txt").write_text(licence, encoding="utf-8")
    OUT.write_text(json.dumps({"set": SET_ID, "layer": "flag", "name": "Flags", "places": facts},
                              ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    size = sum(f.stat().st_size for f in OUT_DIR.glob("*.svg"))
    print(f"{len(facts)} flags, {len(ratios)} shapes, {size / 1e6:.1f} MB -> {OUT.relative_to(ROOT)}")
    return facts


def main_us():
    places = [p for p in json.loads((SET / "places.json").read_text(encoding="utf-8"))["places"] if p["askable"]]
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True)
    facts, problems = {}, []
    for p in places:
        src = US_SOURCE / f'{p["id"]}.svg'
        if not src.exists():
            problems.append(f'{p["id"]} {p["name"]}: not downloaded')
            continue
        data = src.read_bytes()
        why = svg_problem(data.decode("utf-8", "replace"))
        if why:
            problems.append(f'{p["id"]} {p["name"]}: {why}')
            continue
        (OUT_DIR / f'{p["id"]}.svg').write_bytes(data)
        facts[p["id"]] = {"file": f'flags/{p["id"]}.svg', "ratio": round(ratio_of(data.decode("utf-8")), 4)}
    if problems:
        sys.exit("flags:\n  " + "\n  ".join(problems))
    facts = write(facts, US_LICENCE)
    for id_ in ("US-OH", "US-MN", "US-UT", "US-DC"):
        print(" ", id_, facts[id_]["ratio"])


def main():
    if SET_ID == "us":
        return main_us()
    if not ZIP.exists():
        sys.exit(f"missing {ZIP.relative_to(ROOT)}: download https://flagcdn.com/svg.zip there first")
    places = [p for p in json.loads((SET / "places.json").read_text(encoding="utf-8"))["places"] if p["askable"]]
    a2 = alpha2_by_id()
    zf = zipfile.ZipFile(ZIP)
    names = set(zf.namelist())

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True)
    facts, missing = {}, []
    for p in places:
        code = A2_FALLBACK.get(p["id"]) or a2.get(p["id"])
        if not code or f"{code}.svg" not in names:
            missing.append(f'{p["id"]} {p["name"]} ({code})')
            continue
        data = zf.read(f"{code}.svg")
        (OUT_DIR / f'{p["id"]}.svg').write_bytes(data)
        facts[p["id"]] = {"file": f'flags/{p["id"]}.svg', "ratio": round(ratio_of(data.decode("utf-8")), 4)}
    if missing:
        sys.exit("no flag for: " + ", ".join(missing))

    ratios = {v["ratio"] for v in facts.values()}
    if len(ratios) < 5:
        sys.exit(f"flag shapes look normalised ({sorted(ratios)}): need true ratios")
    (OUT_DIR / "LICENCE.txt").write_text(LICENCE, encoding="utf-8")
    OUT.write_text(json.dumps({"set": "world", "layer": "flag", "name": "Flags", "places": facts},
                              ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    size = sum(f.stat().st_size for f in OUT_DIR.glob("*.svg"))
    print(f"{len(facts)} flags, {len(ratios)} shapes, {size / 1e6:.1f} MB -> {OUT.relative_to(ROOT)}")
    for id_ in ("NPL", "CHE", "QAT", "IDN", "MCO", "TCD", "ROU"):
        print(" ", id_, facts[id_]["ratio"])


if __name__ == "__main__":
    main()
