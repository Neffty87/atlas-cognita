"""Build the world map set from Natural Earth.

Turns the Natural Earth 1:50m countries file into the two data files the game
reads:

  data/sets/world/places.json     every place (id, kind, name, region, ...)
                                  and the scopes a round can be played in
  data/sets/world/shapes.geo.json the shapes, keyed by the same id

Usage: python tools/build_data.py

The source file is downloaded once into .cache/natural-earth/ (public domain,
from the nvkelso/natural-earth-vector GitHub repo). The script stops with an
error unless every one of the 197 askable places ends up with a shape.
"""

import json
import unicodedata
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CACHE = os.path.join(ROOT, ".cache", "natural-earth")
OUT = os.path.join(ROOT, "data", "sets", "world")
NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{}.geojson"
SOURCE_50M = "ne_50m_admin_0_countries"
SOURCE_10M = "ne_10m_admin_0_countries"  # only fetched if a place is missing at 1:50m

# The 193 UN members, by ISO 3166 three-letter code.
UN_MEMBERS = """
AFG ALB DZA AND AGO ATG ARG ARM AUS AUT AZE BHS BHR BGD BRB BLR BEL BLZ BEN BTN
BOL BIH BWA BRA BRN BGR BFA BDI CPV KHM CMR CAN CAF TCD CHL CHN COL COM COG COD
CRI CIV HRV CUB CYP CZE DNK DJI DMA DOM ECU EGY SLV GNQ ERI EST SWZ ETH FJI FIN
FRA GAB GMB GEO DEU GHA GRC GRD GTM GIN GNB GUY HTI HND HUN ISL IND IDN IRN IRQ
IRL ISR ITA JAM JPN JOR KAZ KEN KIR PRK KOR KWT KGZ LAO LVA LBN LSO LBR LBY LIE
LTU LUX MDG MWI MYS MDV MLI MLT MHL MRT MUS MEX FSM MDA MCO MNG MNE MAR MOZ MMR
NAM NRU NPL NLD NZL NIC NER NGA MKD NOR OMN PAK PLW PAN PNG PRY PER PHL POL PRT
QAT ROU RUS RWA KNA LCA VCT WSM SMR STP SAU SEN SRB SYC SLE SGP SVK SVN SLB SOM
ZAF SSD ESP LKA SDN SUR SWE CHE SYR TJK TZA THA TLS TGO TON TTO TUN TUR TKM TUV
UGA UKR ARE GBR USA URY UZB VUT VEN VNM YEM ZMB ZWE
""".split()
# Plus four that aren't UN members but are asked anyway.
EXTRA_ASKABLE = ["XKX", "TWN", "PSE", "VAT"]  # Kosovo, Taiwan, Palestine, Vatican City
ASKABLE = set(UN_MEMBERS) | set(EXTRA_ASKABLE)

# Natural Earth leaves ISO_A3 as -99 for a few countries. Keyed by ADM0_A3.
ID_FALLBACK = {"FRA": "FRA", "NOR": "NOR", "KOS": "XKX"}
# Pieces drawn as part of another place (keyed by ADM0_A3).
FOLD_INTO = {"SOL": "SOM", "CYN": "CYP", "ALD": "FIN"}  # Somaliland, N. Cyprus, Åland

# Overseas territories that Natural Earth draws as pieces of a country's
# shape. Each piece within 4 degrees of these points is split off (to the nearest) as
# a territory of its own (drawn, never asked), so hovering or clicking it
# isn't the country (Tyler, 2026-11-18). Keyed by place id:
# (name, [lon, lat], region).
SPLIT_OFF = {
    "FRA": [("French Guiana", [-53.0, 4.0], "south-america"),
            ("Guadeloupe", [-61.5, 16.2], "north-america"),
            ("Martinique", [-61.0, 14.6], "north-america"),
            ("Réunion", [55.5, -21.1], "africa"),
            ("Mayotte", [45.1, -12.8], "africa")],
    "NLD": [("Bonaire", [-68.3, 12.2], "north-america"),
            ("Saba and Sint Eustatius", [-63.1, 17.55], "north-america")],
    "NZL": [("Tokelau", [-171.8, -9.0], "oceania")],
}

# Names: Natural Earth's NAME_LONG, except these (placeholder wording, Tyler's call).
NAME_OVERRIDE = {
    "USA": "United States", "RUS": "Russia", "KOR": "South Korea", "PRK": "North Korea",
    "LAO": "Laos", "CZE": "Czechia", "COG": "Republic of the Congo", "CPV": "Cabo Verde",
    "BRN": "Brunei", "SWZ": "Eswatini", "VAT": "Vatican City", "FSM": "Micronesia",
    "FLK": "Falkland Islands", "PSE": "Palestine", "XKX": "Kosovo",
}

# Regions follow Natural Earth's CONTINENT, except island countries it files
# under "Seven seas", which take their UN region instead.
REGION_FROM_UN = {"Africa": "africa", "Asia": "asia", "Europe": "europe",
                  "Oceania": "oceania", "Antarctica": "antarctica"}
REGION_FROM_CONTINENT = {"Africa": "africa", "Asia": "asia", "Europe": "europe",
                         "North America": "north-america", "South America": "south-america",
                         "Oceania": "oceania", "Antarctica": "antarctica"}

# Where a round can be played. `view` is the lon/lat box the map fits to
# [[west, south], [east, north]]; `center` is the projection's middle longitude.
# Placeholders for Tyler to judge.
SCOPES = [
    {"id": "world", "name": "World", "regions": None, "center": 10,
     "view": [[-180, -58], [180, 84]], "zoom": True},
    {"id": "africa", "name": "Africa", "regions": ["africa"], "center": 15,
     "view": [[-26, -36], [60, 38]]},
    {"id": "asia", "name": "Asia", "regions": ["asia"], "center": 90,
     "view": [[25, -11], [150, 56]]},
    {"id": "europe", "name": "Europe", "regions": ["europe"], "center": 15,
     "view": [[-25, 34], [45, 71]]},
    {"id": "north-america", "name": "North America", "regions": ["north-america"], "center": -95,
     "view": [[-170, 6], [-52, 75]]},
    {"id": "south-america", "name": "South America", "regions": ["south-america"], "center": -60,
     "view": [[-92, -56], [-34, 13]]},
    {"id": "oceania", "name": "Oceania", "regions": ["oceania"], "center": 165,
     "view": [[110, -48], [-168, 15]]},
]


def fetch(name):
    path = os.path.join(CACHE, name + ".geojson")
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        print(f"downloading {name} ...")
        urllib.request.urlretrieve(NE_URL.format(name), path)
    with open(path, encoding="utf-8") as f:
        return json.load(f)["features"]


def slug(text):
    out = "".join(c.lower() if c.isalnum() else "-" for c in text)
    return "-".join(p for p in out.split("-") if p)


def place_id(p):
    """The id a Natural Earth feature is drawn under (before folding)."""
    adm = p["ADM0_A3"]
    if adm in FOLD_INTO:
        return FOLD_INTO[adm]
    if p["ISO_A3"] not in ("-99", None):
        return p["ISO_A3"]
    if adm in ID_FALLBACK:
        return ID_FALLBACK[adm]
    return "territory:" + slug(p["NAME_LONG"])


# ----- geometry -----

def ring_area(ring):
    """Planar signed area in lon/lat; positive means counter-clockwise."""
    s = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        s += x1 * y2 - x2 * y1
    return s / 2


def clean_ring(ring, digits):
    out = []
    for x, y in ring:
        pt = [round(x, digits), round(y, digits)]
        if not out or out[-1] != pt:
            out.append(pt)
    if out and out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else None


def clean_polygon(rings, digits):
    """Round, drop collapsed rings, and wind for D3 (outer ring clockwise)."""
    outer = clean_ring(rings[0], digits)
    if outer is None:
        return None
    if ring_area(outer) > 0:
        outer.reverse()
    poly = [outer]
    for hole in rings[1:]:
        h = clean_ring(hole, digits)
        if h is None:
            continue
        if ring_area(h) < 0:
            h.reverse()
        poly.append(h)
    return poly


def polygons_of(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    raise ValueError("unexpected geometry " + geom["type"])


def bbox_of(polys):
    xs = [x for poly in polys for x, _ in poly[0]]
    ys = [y for poly in polys for _, y in poly[0]]
    return min(xs), min(ys), max(xs), max(ys)


def dissolve(polys):
    """Merge pieces that share a border into one shape (a folded-in place:
    Somaliland into Somalia), so no line is drawn between them. Natural
    Earth's neighbours share their border points exactly, so a shared edge
    is the same two points walked in opposite directions: drop those, and
    join what's left back into rings. Holes are kept as they were."""
    edges = []
    holes = []
    for poly in polys:
        ring = poly[0]
        edges += [(tuple(a), tuple(b)) for a, b in zip(ring, ring[1:])]
        holes += poly[1:]
    present = set(edges)
    left = [e for e in edges if (e[1], e[0]) not in present]
    if len(left) == len(edges):
        return polys  # nothing shared
    starts = {}
    for e in left:
        starts.setdefault(e[0], []).append(e)
    rings = []
    while starts:
        a = next(iter(starts))
        ring = [list(a)]
        at = a
        while at in starts:
            e = starts[at].pop()
            if not starts[at]:
                del starts[at]
            at = e[1]
            ring.append(list(at))
            if at == a:
                break
        if ring[0] != ring[-1] or len(ring) < 4:
            sys.exit("dissolve: a merged outline didn't close")
        rings.append(ring)
    # Outer rings run clockwise (clean_polygon); any ring left running the
    # other way would be a hole made by the merge, which none of ours have.
    outers = [r for r in rings if ring_area(r) < 0]
    if len(outers) != len(rings):
        sys.exit("dissolve: the merge made a hole")
    out = [[r] for r in outers]
    out[max(range(len(out)), key=lambda i: abs(ring_area(out[i][0])))] += holes
    return out


def build_polys(raw_polys):
    # Small places keep more precision so they don't collapse to nothing.
    w, s, e, n = bbox_of(raw_polys)
    digits = 3 if max(e - w, n - s) < 2 else 2
    polys = [p for p in (clean_polygon(r, digits) for r in raw_polys) if p]
    if not polys:  # everything collapsed: keep the biggest piece at full precision
        biggest = max(raw_polys, key=lambda r: abs(ring_area(r[0])))
        polys = [clean_polygon(biggest, 5)]
    return polys


# ----- main -----

def main():
    features = fetch(SOURCE_50M)
    places = {}   # id -> place record
    pieces = {}   # id -> list of raw polygons

    for f in features:
        p = f["properties"]
        pid = place_id(p)
        pieces.setdefault(pid, []).extend(polygons_of(f["geometry"]))
        if p["ADM0_A3"] in FOLD_INTO:
            continue  # the main part names and places it
        if pid in places:
            sys.exit(f"two features both became {pid}: {places[pid]['name']} and {p['NAME_LONG']}")
        region = REGION_FROM_CONTINENT.get(p["CONTINENT"]) or REGION_FROM_UN.get(p["REGION_UN"])
        askable = pid in ASKABLE
        if region is None and askable:
            sys.exit(f"no region for {pid} ({p['CONTINENT']}, {p['REGION_UN']})")
        region = region or "open-ocean"  # remote territories, never asked
        places[pid] = {
            "id": pid,
            "kind": "country" if askable else "territory",
            "name": NAME_OVERRIDE.get(pid, p["NAME_LONG"]),
            "region": region,
            "subregion": p["SUBREGION"],
            "geometry": "area",
            "anchor": [round(p["LABEL_X"], 3), round(p["LABEL_Y"], 3)],
            "askable": askable,
        }

    # Anything askable but missing at 1:50m comes from the 1:10m file.
    missing = sorted(ASKABLE - set(places))
    if missing:
        print("not in the 1:50m file, taking from 1:10m:", " ".join(missing))
        for f in fetch(SOURCE_10M):
            p = f["properties"]
            pid = place_id(p)
            if pid in missing and pid not in places:
                pieces[pid] = polygons_of(f["geometry"])
                region = REGION_FROM_CONTINENT.get(p["CONTINENT"]) or REGION_FROM_UN.get(p["REGION_UN"])
                places[pid] = {"id": pid, "kind": "country",
                               "name": NAME_OVERRIDE.get(pid, p["NAME_LONG"]), "region": region,
                               "subregion": p["SUBREGION"], "geometry": "area",
                               "anchor": [round(p["LABEL_X"], 3), round(p["LABEL_Y"], 3)],
                               "askable": True}

    # Overseas territories drawn as part of a country become their own places.
    for pid, parts in SPLIT_OFF.items():
        keep = []
        split = {name: [] for name, _, _ in parts}
        for poly in pieces[pid]:
            ring = poly[0]
            cx = sum(x for x, _ in ring) / len(ring)
            cy = sum(y for _, y in ring) / len(ring)
            near = sorted((abs(cx - lx) + abs(cy - ly), name) for name, (lx, ly), _ in parts
                          if abs(cx - lx) <= 4 and abs(cy - ly) <= 4)
            (split[near[0][1]] if near else keep).append(poly)   # the nearest point wins
        pieces[pid] = keep
        for name, (lx, ly), region in parts:
            if not split[name]:
                sys.exit(f"SPLIT_OFF: nothing of {pid} near {name}")
            plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
            tid = "territory:" + slug(plain)   # ids stay ASCII: Réunion -> reunion
            places[tid] = {"id": tid, "kind": "territory", "name": name, "region": region,
                           "subregion": "", "geometry": "area", "anchor": [lx, ly], "askable": False}
            pieces[tid] = split[name]

    shapes = []
    for pid, place in places.items():
        polys = build_polys(pieces[pid])
        if pid in FOLD_INTO.values():
            before = len(polys)
            polys = dissolve(polys)
            if len(polys) != before:
                print(f"{pid}: merged {before} pieces into {len(polys)}")
        geom = ({"type": "Polygon", "coordinates": polys[0]} if len(polys) == 1
                else {"type": "MultiPolygon", "coordinates": polys})
        shapes.append({"type": "Feature", "id": pid, "properties": {}, "geometry": geom})

    # ----- checks: fail loudly -----
    askable = [p for p in places.values() if p["askable"]]
    shape_ids = {s["id"] for s in shapes}
    problems = []
    if len(UN_MEMBERS) != 193 or len(set(UN_MEMBERS)) != 193:
        problems.append(f"the UN member list has {len(set(UN_MEMBERS))} codes, not 193")
    for pid in sorted(ASKABLE - set(places)):
        problems.append(f"askable place {pid} is missing")
    for p in askable:
        if p["id"] not in shape_ids:
            problems.append(f"askable place {p['id']} has no shape")
        if p["region"] not in {r for s in SCOPES if s["regions"] for r in s["regions"]}:
            problems.append(f"askable place {p['id']} is in no region scope ({p['region']})")
    if len(askable) != 197:
        problems.append(f"{len(askable)} askable places, expected 197")
    if problems:
        sys.exit("build failed:\n  " + "\n  ".join(problems))

    order = sorted(places.values(), key=lambda p: (not p["askable"], p["name"]))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "places.json"), "w", encoding="utf-8") as f:
        json.dump({"set": "world", "name": "World", "scopes": SCOPES, "places": order},
                  f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, "shapes.geo.json"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": shapes}, f, separators=(",", ":"))

    size = os.path.getsize(os.path.join(OUT, "shapes.geo.json")) / 1e6
    print(f"{len(askable)} askable places, each with a shape; "
          f"{len(places) - len(askable)} more drawn but never asked.")
    for scope in SCOPES[1:]:
        n = sum(1 for p in askable if p["region"] in scope["regions"])
        print(f"  {scope['name']}: {n}")
    print(f"wrote data/sets/world/ (shapes {size:.1f} MB)")


if __name__ == "__main__":
    main()
