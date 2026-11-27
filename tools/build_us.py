"""Build the US states map set from Natural Earth.

Writes the same two files as build_data.py does for the world, for a second
set the game loads with ?set=us:

  data/sets/us/places.json      the 50 states and Washington, D.C. (asked),
                                plus the neighbouring countries (drawn, never
                                asked, "backdrop": not clickable), and the one scope a round is played in
  data/sets/us/shapes.geo.json  the shapes, keyed by the same id

Sources (public domain, downloaded once into .cache/natural-earth/):
  ne_50m_admin_1_states_provinces_lakes  the states (Great Lakes cut out)
  ne_50m_admin_0_countries_lakes         Canada, Mexico and the rest around them

Ids are ISO 3166-2 ("US-CA"), so they never clash with the world set's
country ids. Alaska and Hawaii are drawn only in inset panels, not on the
main map (src/layout.js, LAYOUT.us).

  data/sets/us/layers/capital.json  each state's capital (the capitals
                                layer, same form as the world's: see
                                build_capitals.py); D.C. has none, so
                                capitals rounds ask the 50 states

Usage: python -I tools/build_us.py   (then python tools/build_pins.py us)
The script stops with an error unless all 51 places end up with a shape.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_data import ROOT, fetch, build_polys, polygons_of, place_id, NAME_OVERRIDE  # noqa: E402

OUT = os.path.join(ROOT, "data", "sets", "us")
STATES = "ne_50m_admin_1_states_provinces_lakes"
COUNTRIES = "ne_50m_admin_0_countries_lakes"
PLACES_10M = "ne_10m_populated_places"   # 1:50m has only 32 of the state capitals

# Capitals: Natural Earth's names, except these (placeholder, Tyler's call),
# and other spellings that count when typed ("St Paul" already counts as
# Saint Paul; accents, punctuation and spaces never matter).
CAPITAL_NAME = {"US-MN": "Saint Paul"}
CAPITAL_ALIASES = {}

# Names: Natural Earth's, except these (placeholder wording, Tyler's call).
STATE_NAME = {"US-DC": "Washington, D.C."}

# Census regions; the reveal line after a miss names the region
# ("Texas is in the South."; the division was dropped, Tyler 2026-11-25).
REGION_ID = {"Northeast": "northeast", "Midwest": "midwest", "South": "south", "West": "west"}

# Countries drawn around the states (never asked): any whose box reaches
# into this lon/lat box. Russia comes in for the Alaska panel.
AROUND = [[-180, 5], [-50, 84]]
CONTEXT_EXTRA = {"RUS"}

# The one scope: every state. `view` is the 48 states next to each other;
# Alaska and Hawaii sit in inset panels over Mexico and the Pacific.
SCOPES = [
    {"id": "all", "name": "All states", "regions": None, "center": -96,
     "view": [[-125, 24.4], [-66.9, 49.4]]},
]


def overlaps(polys, box):
    (w, s), (e, n) = box
    for poly in polys:
        xs = [x for x, _ in poly[0]]
        ys = [y for _, y in poly[0]]
        if max(xs) >= w and min(xs) <= e and max(ys) >= s and min(ys) <= n:
            return True
    return False


def main():
    places, pieces = {}, {}

    for f in fetch(STATES):
        p = f["properties"]
        if p["adm0_a3"] != "USA":
            continue
        pid = p["iso_3166_2"]
        region = REGION_ID[p["region"]]
        places[pid] = {
            "id": pid,
            "kind": "state" if p["type_en"] == "State" else "district",
            "name": STATE_NAME.get(pid, p["name"]),
            "region": region,
            "subregion": f"the {p['region']}",  # Tyler, 2026-11-25: shorter, no division
            "geometry": "area",
            "anchor": [round(p["longitude"], 3), round(p["latitude"], 3)],
            "askable": True,
        }
        pieces[pid] = polygons_of(f["geometry"])

    for f in fetch(COUNTRIES):
        p = f["properties"]
        pid = place_id(p)
        if pid == "USA" or pid.startswith("territory:"):
            continue
        polys = polygons_of(f["geometry"])
        if pid not in CONTEXT_EXTRA and not overlaps(polys, AROUND):
            continue
        if pid in places:
            sys.exit(f"two countries both became {pid}")
        places[pid] = {
            "id": pid, "kind": "country", "name": NAME_OVERRIDE.get(pid, p["NAME_LONG"]),
            "region": "around", "subregion": "", "geometry": "area",
            "anchor": [round(p["LABEL_X"], 3), round(p["LABEL_Y"], 3)], "askable": False,
            "backdrop": True,  # drawn for context only: a click on it is a click on the sea
        }
        pieces[pid] = polys

    shapes = []
    for pid in places:
        polys = build_polys(pieces[pid])
        geom = ({"type": "Polygon", "coordinates": polys[0]} if len(polys) == 1
                else {"type": "MultiPolygon", "coordinates": polys})
        shapes.append({"type": "Feature", "id": pid, "properties": {}, "geometry": geom})

    askable = [p for p in places.values() if p["askable"]]
    shape_ids = {s["id"] for s in shapes}
    problems = [f"askable place {p['id']} has no shape" for p in askable if p["id"] not in shape_ids]
    if len(askable) != 51:
        problems.append(f"{len(askable)} askable places, expected 51 (50 states and D.C.)")
    if problems:
        sys.exit("build failed:\n  " + "\n  ".join(problems))

    order = sorted(places.values(), key=lambda p: (not p["askable"], p["name"]))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "places.json"), "w", encoding="utf-8") as f:
        json.dump({"set": "us", "name": "US states", "noun": {"one": "state", "many": "states"},
                   "regions": {v: k for k, v in REGION_ID.items()},
                   "scopes": SCOPES, "places": order}, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, "shapes.geo.json"), "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": shapes}, f, separators=(",", ":"))

    capitals(places, {s["id"]: s["geometry"] for s in shapes})

    size = os.path.getsize(os.path.join(OUT, "shapes.geo.json")) / 1e6
    around = sorted(p["id"] for p in places.values() if not p["askable"])
    print(f"{len(askable)} askable places, each with a shape; drawn around them: {' '.join(around)}")
    print(f"wrote data/sets/us/ (shapes {size:.1f} MB)")


def inside(lon, lat, geom):
    """Whether a point is on a shape (ray casting; holes count as outside)."""
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    hit = False
    for poly in polys:
        for ring in poly:
            for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
                if (y1 > lat) != (y2 > lat) and lon < x1 + (lat - y1) * (x2 - x1) / (y2 - y1):
                    hit = not hit
    return hit


def capitals(places, geom):
    """data/sets/us/layers/capital.json: each state's capital from Natural Earth."""
    by_name = {p["name"]: p["id"] for p in places.values() if p["kind"] == "state"}
    out, problems = {}, []
    for f in fetch(PLACES_10M):
        p = f["properties"]
        if p["ADM0_A3"] != "USA" or p["FEATURECLA"] != "Admin-1 capital":
            continue
        sid = by_name.get(p["ADM1NAME"])
        if not sid:
            problems.append(f"{p['NAME']}: no state {p['ADM1NAME']}")
            continue
        if sid in out:
            problems.append(f"{sid}: two capitals, {out[sid]['name']} and {p['NAME']}")
        lon, lat = f["geometry"]["coordinates"]
        entry = {"name": CAPITAL_NAME.get(sid, " ".join(p["NAME"].split())), "at": [round(lon, 4), round(lat, 4)]}
        if CAPITAL_ALIASES.get(sid):
            entry["aliases"] = CAPITAL_ALIASES[sid]
        out[sid] = entry
    problems += [f"{sid}: no capital" for sid in by_name.values() if sid not in out]
    if problems:
        sys.exit("capitals:\n  " + "\n  ".join(problems))
    # A capital on the coast may sit just off the drawn (1:50m) shape: said, not fixed.
    off = [f"{sid} {c['name']}" for sid, c in out.items() if not inside(*c["at"], geom[sid])]
    order = dict(sorted(out.items(), key=lambda kv: places[kv[0]]["name"]))
    os.makedirs(os.path.join(OUT, "layers"), exist_ok=True)
    with open(os.path.join(OUT, "layers", "capital.json"), "w", encoding="utf-8") as fh:
        json.dump({"set": "us", "layer": "capital", "name": "Capitals", "places": order},
                  fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{len(out)} capitals; off their drawn state: {', '.join(off) or 'none'}")


if __name__ == "__main__":
    main()
