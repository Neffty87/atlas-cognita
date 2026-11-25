"""The world cities layer: data/sets/world/layers/city.json (Cities rounds).

    python -I tools/build_cities.py

The cities are the final list of tools/build_city_candidates.py (the
combined Kearney + Mori top 75 with Tyler's swaps in
tools/city_sources/picks.tsv), so change the list there and rerun both.

Each city: { id: "city:<slug>", name, country (the place id it is in),
at: [lon, lat] (Natural Earth's point), rank (its place in the combined
ranking), aliases (other spellings that count when typed), also (other
countries that count when typed: Hong Kong, China) }. Spellings and the
"also" countries are placeholders, Tyler's call.
"""

import json
import os
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_city_candidates import ROOT, build  # noqa: E402

OUT = os.path.join(ROOT, "data", "sets", "world", "layers", "city.json")

ALIASES = {
    "Beijing": ["Peking"],
    "Mumbai": ["Bombay"],
    "Guangzhou": ["Canton"],
    "New York": ["New York City"],
    "Washington, D.C.": ["Washington", "Washington DC"],
    "New Delhi": ["Delhi"],
    "Tel Aviv": ["Tel Aviv-Yafo"],
    "Frankfurt": ["Frankfurt am Main"],
    "Munich": ["München"],
}
ALSO = {
    "Hong Kong": ["CHN"],
}


def slug(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    out = "".join(c if c.isalnum() else "-" for c in text)
    return "-".join(p for p in out.split("-") if p)


def main():
    final = build()["final"]
    with open(os.path.join(ROOT, "data", "sets", "world", "places.json"), encoding="utf-8") as f:
        places = {p["id"]: p for p in json.load(f)["places"]}
    cities = []
    for c in final:
        if c["iso"] not in places:
            sys.exit(f"{c['name']}: no place {c['iso']} in the world set")
        city = {
            "id": "city:" + slug(c["name"]),
            "name": c["name"],
            "country": c["iso"],
            "at": [round(c["at"][0], 4), round(c["at"][1], 4)],
            "rank": c["rank"],
        }
        if c["name"] in ALIASES:
            city["aliases"] = ALIASES[c["name"]]
        if c["name"] in ALSO:
            city["also"] = ALSO[c["name"]]
        cities.append(city)
    for name in list(ALIASES) + list(ALSO):
        if not any(c["name"] == name for c in cities):
            sys.exit(f"ALIASES / ALSO name a city not on the list: {name}")
    ids = [c["id"] for c in cities]
    assert len(set(ids)) == len(ids), "two cities share an id"

    out = {"set": "world", "layer": "city", "name": "Cities",
           "source": "tools/build_cities.py (from docs/cities/candidates.md's final list)",
           "cities": cities}
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{len(cities)} cities -> {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
