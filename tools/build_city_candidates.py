"""Candidate list for a world-cities quiz: Kearney + Mori combined, topped up by size.

Not game data: it writes docs/cities/candidates.md for Tyler to pick a cutoff from.

    python -I tools/build_city_candidates.py

Inputs:
  tools/city_sources/kearney_gci_2025.tsv   Kearney Global Cities Index 2025 (158 cities)
  tools/city_sources/mori_gpci_2025.tsv     Mori Global Power City Index 2025 (48 cities)
  .cache/natural-earth/ne_10m_populated_places.geojson   (build_us.py downloads it)
  data/sets/world/places.json, data/sets/world/layers/capital.json

Score: Mori ranks only 48 cities, so its rank is first put on Kearney's scale
(Mori's 1st = the best Kearney rank among Mori's cities, its last = the worst,
evenly in between). A city in both gets the mean of the two; a city in one
gets that one. Lower is better.

Size: Natural Earth's POP2025 (UN World Urbanization Prospects urban
agglomeration, a projection from the 2014 revision) where it has one, else
POP_MAX. The top-up is the largest places not within TOPUP_KM of a listed city.
"""

import json
import math
import os
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "city_sources")
NE = os.path.join(ROOT, ".cache", "natural-earth", "ne_10m_populated_places.geojson")
OUT = os.path.join(ROOT, "docs", "cities", "candidates.md")

CORE = 75           # top of the combined ranking kept as is (Tyler, 2026-11-25)
TOPUP = 50          # how many size top-up rows to list
TOPUP_SHOWN = (25, 50)  # core + this many top-up rows, in the region table
TOPUP_KM = 50       # a place this close to a listed city is the same city
CAPITAL_KM = 30     # a listed city this close to its country's capital is that capital
CUTOFFS = (50, 75, 100, 130)

# Kearney's name -> Natural Earth's NAME, where they differ.
NE_NAME = {
    "New Delhi": "Delhi",            # NE's New Delhi is the district; Delhi has the urban area
    "Washington, D.C.": "Washington, D.C.",
    "Kyiv": "Kiev",
    "Ho Chi Minh": "Ho Chi Minh City",
    "Makkah": "Mecca",
    "Yangon": "Rangoon",
    "Saint Petersburg": "St. Petersburg",
    "Düsseldorf": "Düsseldorf",
    "Kuwait City": "Kuwait",
    "Bangalore": "Bengaluru",
}

REGION_NAME = {
    "africa": "Africa", "asia": "Asia", "europe": "Europe",
    "north-america": "North America", "south-america": "South America",
    "oceania": "Oceania",
}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return "".join(c for c in s.lower() if c.isalnum())


def read_tsv(name):
    rows = []
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            rank, city, iso = line.rstrip("\n").split("\t")
            rows.append((int(rank), city, iso))
    return rows


def km(a, b):
    (lon1, lat1), (lon2, lat2) = a, b
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def people(q):
    return (q["POP2025"] or 0) * 1000 or (q["POP_MAX"] or 0)


def build():
    """Everything the document shows; build_cities.py takes `final` from it."""
    kearney = read_tsv("kearney_gci_2025.tsv")
    mori = read_tsv("mori_gpci_2025.tsv")
    assert [r for r, _, _ in kearney] == list(range(1, 159)), "Kearney ranks should be 1..158"
    assert [r for r, _, _ in mori] == list(range(1, 49)), "Mori ranks should be 1..48"

    with open(os.path.join(ROOT, "data", "sets", "world", "places.json"), encoding="utf-8") as f:
        places = {p["id"]: p for p in json.load(f)["places"]}
    with open(os.path.join(ROOT, "data", "sets", "world", "layers", "capital.json"), encoding="utf-8") as f:
        capitals = json.load(f)["places"]
    with open(NE, encoding="utf-8") as f:
        ne = [x["properties"] for x in json.load(f)["features"]]

    # Every city in either index, keyed by its name.
    cities = {}
    for rank, name, iso in kearney:
        cities[name] = {"name": name, "iso": iso, "kearney": rank, "mori": None}
    for rank, name, iso in mori:
        c = cities.setdefault(name, {"name": name, "iso": iso, "kearney": None, "mori": None})
        assert c["iso"] == iso, name
        c["mori"] = rank

    # Mori's rank on Kearney's scale.
    k_of_mori = sorted(c["kearney"] for c in cities.values() if c["mori"] and c["kearney"])
    n = len(mori)
    for c in cities.values():
        if c["mori"]:
            x = (c["mori"] - 1) / (n - 1) * (len(k_of_mori) - 1)
            lo, hi = math.floor(x), math.ceil(x)
            c["mori_k"] = k_of_mori[lo] + (k_of_mori[hi] - k_of_mori[lo]) * (x - lo)
        else:
            c["mori_k"] = None
        got = [v for v in (c["kearney"], c["mori_k"]) if v is not None]
        c["score"] = sum(got) / len(got)

    # Natural Earth match: same country, same name (or the NE_NAME alias), biggest wins.
    by_country = {}
    for q in ne:
        by_country.setdefault(q["ADM0_A3"], []).append(q)
    missing = []
    for c in cities.values():
        want = norm(NE_NAME.get(c["name"], c["name"]))
        hits = [q for q in by_country.get(c["iso"], [])
                if want in {norm(q["NAME"]), norm(q["NAMEASCII"] or ""), norm(q["NAME_EN"] or "")}
                or want in {norm(a) for a in (q["NAMEALT"] or "").split("|") if a}]
        if not hits:
            missing.append(c["name"])
            continue
        q = max(hits, key=people)
        c["ne"] = q
        c["at"] = (q["LONGITUDE"], q["LATITUDE"])
        c["people"] = people(q)
        c["uncounted"] = not q["POP2025"]
    if missing:
        sys.exit("no Natural Earth match for: " + ", ".join(missing))

    for c in cities.values():
        cap = capitals.get(c["iso"])
        c["capital"] = bool(cap) and km(c["at"], cap["at"]) < CAPITAL_KM
        place = places.get(c["iso"])
        c["country"] = place["name"] if place else c["iso"]
        c["region"] = place["region"] if place else "?"

    ranked = sorted(cities.values(), key=lambda c: (c["score"], c["kearney"] or 999))

    # Size top-up: the largest places that aren't one of the top CORE. Index
    # cities below CORE compete here on size, under their index name and rank.
    taken = [c["at"] for c in ranked[:CORE]]
    tail = ranked[CORE:]
    topup = []
    for q in sorted(ne, key=people, reverse=True):
        if not q["POP2025"]:
            continue  # only UN figures: NE's own estimates rank e.g. Amaravati, Hechi too high
        at = (q["LONGITUDE"], q["LATITUDE"])
        if any(km(at, t) < TOPUP_KM for t in taken):
            continue
        iso = q["ADM0_A3"] if q["ADM0_A3"] in places else q["SOV_A3"]
        place = places.get(iso)
        cap = capitals.get(iso)
        index = next((c for c in tail if c["iso"] == iso and km(at, c["at"]) < TOPUP_KM), None)
        topup.append({
            "name": index["name"] if index else q["NAME"], "iso": iso,
            "people": people(q), "uncounted": False,
            "country": place["name"] if place else iso,
            "region": place["region"] if place else "?",
            "capital": bool(cap) and km(at, cap["at"]) < CAPITAL_KM,
            "rank": ranked.index(index) + 1 if index else None,
        })
        taken.append(at)
        if len(topup) == TOPUP:
            break

    # Reference shares: people in million-plus urban areas (UN figures), by region.
    ref = {}
    for q in ne:
        if (q["POP2025"] or 0) >= 1000:
            iso = q["ADM0_A3"] if q["ADM0_A3"] in places else q["SOV_A3"]
            region = places[iso]["region"] if iso in places else "?"
            ref[region] = ref.get(region, 0) + q["POP2025"]
    ref_total = sum(ref.values())

    # Tyler's picks: the top CORE, minus his removals, plus his additions.
    picks = {"add": [], "remove": []}
    with open(os.path.join(SRC, "picks.tsv"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            what, name = line.rstrip("\n").split("\t")
            picks[what].append(name)
    pos = {c["name"]: i for i, c in enumerate(ranked)}
    for name in picks["add"] + picks["remove"]:
        if name not in pos:
            sys.exit(f"picks.tsv: no city named {name!r}")
    if any(pos[n] < CORE for n in picks["add"]) or any(pos[n] >= CORE for n in picks["remove"]):
        sys.exit("picks.tsv: add only from outside the top CORE, remove only from inside it")
    final = sorted([c for c in ranked[:CORE] if c["name"] not in picks["remove"]]
                   + [ranked[pos[n]] for n in picks["add"]], key=lambda c: pos[c["name"]])
    for c in ranked:
        c["rank"] = pos[c["name"]] + 1

    return {"ranked": ranked, "topup": topup, "ref": ref, "ref_total": ref_total,
            "final": final, "picks": picks}


def main():
    b = build()
    write(b["ranked"], b["topup"], b["ref"], b["ref_total"], b["final"], b["picks"])
    print(f"{len(b['ranked'])} ranked, {len(b['topup'])} top-up -> {os.path.relpath(OUT, ROOT)}")


def fmt_people(c):
    m = c["people"] / 1e6
    s = f"{m:.1f}" if m >= 1 else f"{m:.2f}"
    return s + ("*" if c["uncounted"] else "")


def write(ranked, topup, ref, ref_total, final, picks):
    regions = list(REGION_NAME)
    L = []
    L.append("# World cities: candidate list")
    L.append("")
    L.append("Built by `tools/build_city_candidates.py` (rerun it; don't edit by hand). "
             "Not game data: this is for choosing the list and its cutoff.")
    L.append("")
    L.append(f"**Tyler's pick (2026-11-25): the top {CORE} of the ranked list, nothing added "
             "by size, with his own changes (`tools/city_sources/picks.tsv`): added "
             + ", ".join(picks["add"]) + "; removed " + ", ".join(picks["remove"])
             + f".** That's the final list just below, {len(final)} cities. "
             "The size top-up further down is kept for reference.")
    L.append("")

    L.append(f"## Final list ({len(final)} cities)")
    L.append("")
    counts = {r: sum(1 for c in final if c["region"] == r) for r in regions}
    L.append(", ".join(f"{REGION_NAME[r]} {counts[r]}" for r in regions)
             + f"; {sum(1 for c in final if c['capital'])} capitals. "
             "In the order of the combined ranking.")
    L.append("")
    L.append("| # | City | Country | Region | Ranked | Capital |")
    L.append("|---:|---|---|---|---:|:---:|")
    for i, c in enumerate(final, 1):
        added = " (added)" if c["name"] in picks["add"] else ""
        L.append(f"| {i} | {c['name']}{added} | {c['country']} | {REGION_NAME.get(c['region'], '?')} "
                 f"| {c['rank']} | {'yes' if c['capital'] else ''} |")
    L.append("")
    L.append("**How it's ranked.** Kearney's Global Cities Index 2025 (158 cities) and Mori's "
             "Global Power City Index 2025 (48 cities). Mori's rank is put on Kearney's scale "
             "first (its 1st = the best Kearney rank among Mori's cities, its 48th = the worst). "
             "In both: the mean of the two. In one: that one. Lower score is better. "
             "A city Mori doesn't cover (e.g. Miami) isn't marked down for it.")
    L.append("")
    L.append("**People** is millions in the urban area: the UN's figure for 2025 (World "
             "Urbanization Prospects, via Natural Earth), or Natural Earth's own estimate where "
             "the UN has none (marked \\*, usually lower and less comparable). "
             "**Capital** means it's the answer in the game's Capitals quiz.")
    L.append("")

    # Region shares.
    L.append("## Region shares at each cutoff")
    L.append("")
    L.append("Share of the list in each of the game's regions (the Middle East is in Asia; "
             "Mexico and Central America are in North America). \"Top N\" is the combined "
             f"ranking alone; \"{CORE} + N\" is its top {CORE} plus the first N of the size "
             "top-up. The last column is each region's share of the people living in "
             "million-plus urban areas.")
    L.append("")
    lists = [(f"Top {n}", ranked[:n]) for n in CUTOFFS]
    lists += [(f"{CORE} + {n} by size", ranked[:CORE] + topup[:n]) for n in TOPUP_SHOWN]
    lists.append(("**Final**", final))
    L.append("| Region | " + " | ".join(name for name, _ in lists) + " | Urban people |")
    L.append("|---" * (len(lists) + 2) + "|")

    def share(rows, test):
        k = sum(1 for c in rows if test(c))
        return f"{k} ({100 * k / len(rows):.0f}%)"
    for r in regions:
        cells = [share(rows, lambda c: c["region"] == r) for _, rows in lists]
        cells.append(f"{100 * ref.get(r, 0) / ref_total:.0f}%")
        L.append(f"| {REGION_NAME[r]} | " + " | ".join(cells) + " |")
    L.append("| *Capitals* | " + " | ".join(share(rows, lambda c: c["capital"]) for _, rows in lists) + " | |")
    L.append("")

    # Ranked table.
    L.append(f"## Ranked ({len(ranked)} cities)")
    L.append("")
    L.append("| # | City | Country | Region | Score | Kearney | Mori | People (M) | Capital |")
    L.append("|---:|---|---|---|---:|---:|---:|---:|:---:|")
    for i, c in enumerate(ranked, 1):
        L.append(f"| {i} | {c['name']} | {c['country']} | {REGION_NAME.get(c['region'], '?')} "
                 f"| {c['score']:.1f} | {c['kearney'] or '–'} | {c['mori'] or '–'} "
                 f"| {fmt_people(c)} | {'yes' if c['capital'] else ''} |")
        if i in CUTOFFS:
            L.append(f"| | **— {i} —** | | | | | | | |")
    L.append("")

    # Top-up.
    L.append(f"## Size top-up ({len(topup)} largest urban areas outside the top {CORE})")
    L.append("")
    L.append(f"Largest first, from everything outside the combined top {CORE}: the indexes' "
             f"own lower places (their combined rank shown, under their index name) and "
             f"cities in neither (Natural Earth's name, no rank). A place within {TOPUP_KM} km "
             f"of a city already listed counts as that city (Delhi is New Delhi, Kawasaki is "
             f"Tokyo). Only places with a UN figure. The # continues from {CORE}.")
    L.append("")
    L.append("| # | City | Country | Region | People (M) | Ranked | Capital |")
    L.append("|---:|---|---|---|---:|---:|:---:|")
    for i, c in enumerate(topup, CORE + 1):
        L.append(f"| {i} | {c['name']} | {c['country']} | {REGION_NAME.get(c['region'], '?')} "
                 f"| {fmt_people(c)} | {c['rank'] or '–'} | {'yes' if c['capital'] else ''} |")
        if i - CORE in TOPUP_SHOWN[:-1]:
            L.append(f"| | **— {i} —** | | | | | |")
    L.append("")
    L.append("## Sources")
    L.append("")
    L.append("- Kearney, *2025 Global Cities Report*, Appendix C: "
             "https://www.kearney.com/documents/291362523/310489408/Accelerating-through-volatility--2025-Global-Cities-Report-PDF.pdf")
    L.append("- Mori Memorial Foundation, *Global Power City Index 2025*, summary: "
             "https://mori-m-foundation.or.jp/pdf/GPCI2025_summary.pdf")
    L.append("- Natural Earth 1:10m populated places (UN World Urbanization Prospects figures)")
    L.append("")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(L))


if __name__ == "__main__":
    main()
