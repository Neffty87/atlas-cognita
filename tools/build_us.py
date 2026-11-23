"""Build the US states map set from Natural Earth.

Writes the same two files as build_data.py does for the world, for a second
set the game loads with ?set=us:

  data/sets/us/places.json      the 50 states and Washington, D.C. (asked),
                                plus the neighbouring countries (drawn, never
                                asked), and the one scope a round is played in
  data/sets/us/shapes.geo.json  the shapes, keyed by the same id

Sources (public domain, downloaded once into .cache/natural-earth/):
  ne_50m_admin_1_states_provinces_lakes  the states (Great Lakes cut out)
  ne_50m_admin_0_countries_lakes         Canada, Mexico and the rest around them

Ids are ISO 3166-2 ("US-CA"), so they never clash with the world set's
country ids. Alaska and Hawaii are drawn only in inset panels, not on the
main map (src/layout.js, LAYOUT.us).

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

# Names: Natural Earth's, except these (placeholder wording, Tyler's call).
STATE_NAME = {"US-DC": "Washington, D.C."}

# Census regions; the reveal line after a miss names the division too
# ("Texas is in the South (West South Central)"). Placeholder wording.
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
            "subregion": f"the {p['region']} ({p['region_sub']})",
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

    size = os.path.getsize(os.path.join(OUT, "shapes.geo.json")) / 1e6
    around = sorted(p["id"] for p in places.values() if not p["askable"])
    print(f"{len(askable)} askable places, each with a shape; drawn around them: {' '.join(around)}")
    print(f"wrote data/sets/us/ (shapes {size:.1f} MB)")


if __name__ == "__main__":
    main()
