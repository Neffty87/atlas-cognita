"""Build the world set's lakes from Natural Earth.

Writes data/sets/world/lakes.geo.json: the big lakes the map draws over the
land in the sea's colour (Tyler, 2026-11-25). The country shapes keep their
lakes as land (Natural Earth's 1:50m countries), so nothing built from them
changes; the map just paints these on top, and a click on one is water.

Usage: python -I tools/build_lakes.py

Source: ne_50m_lakes (public domain), downloaded once into
.cache/natural-earth/ like the countries. Fails unless every lake in LAKES
is found.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_data import OUT, clean_polygon, fetch, polygons_of, slug  # noqa: E402

SOURCE = "ne_50m_lakes"

# Natural Earth's names of the lakes drawn (Tyler's first set, 2026-11-25):
# big enough to see on their region's map, and on most school maps.
LAKES = [
    # North America
    "Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario",
    "Great Bear Lake", "Great Slave Lake", "Lake Winnipeg",
    # Africa
    "Lake Victoria", "Lake Tanganyika", "Lake Malawi", "Lake Turkana", "Lake Volta",
    # Europe
    "Lake Ladoga", "Lake Onega", "Vänern",
    # Asia
    "Lake Baikal", "Lake Balkhash", "Issyk-Kul",
    # Central and South America
    "Lago Titicaca", "Lago de Nicaragua",
]


def main():
    found = {}
    for f in fetch(SOURCE):
        name = f["properties"].get("name")
        if name in LAKES:
            found.setdefault(name, []).extend(polygons_of(f["geometry"]))  # Lake Volta comes in two pieces
    missing = [n for n in LAKES if n not in found]
    if missing:
        sys.exit("not in " + SOURCE + ": " + ", ".join(missing))
    features = []
    for name in LAKES:
        polys = [p for p in (clean_polygon(r, 2) for r in found[name]) if p]
        features.append({"type": "Feature", "id": "lake:" + slug(name), "properties": {"name": name},
                         "geometry": {"type": "MultiPolygon", "coordinates": polys}})
    path = os.path.join(OUT, "lakes.geo.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, separators=(",", ":"), ensure_ascii=False)
    print(f"{len(features)} lakes -> {os.path.relpath(path)} ({os.path.getsize(path) // 1024} KB)")


if __name__ == "__main__":
    main()
