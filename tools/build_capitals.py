"""The capitals layer: each askable country's capital, where it is, and the
other names that count when typed.

Reads the built data/sets/world/places.json and Natural Earth's populated
places (downloaded once into .cache/natural-earth/, as build_data.py does).
Writes data/sets/world/layers/capital.json:
  { "set": "world", "layer": "capital", "name": "Capitals",
    "places": { "<country id>": {
        "name": "Nairobi",            the capital asked for and shown (its dot, its pin)
        "at": [lon, lat],
        "role": "executive",          (several capitals only) what this one is for
        "also": [{"name", "at", "role"}],  the country's other capitals (Tyler,
                                      2026-11-25: each asked and drawn, see below)
        "aliases": ["..."] } } }      other spellings that count when typed

Most countries have one capital, asked once. A country with several
(Bolivia, Eswatini, the Netherlands, Palestine, South Africa, Sri Lanka:
Tyler, 2026-11-25; Israel keeps Jerusalem only) has each drawn as a dot,
and asked: Easy names each in turn ("Cape Town: click its country"); Normal
and Hard ask the country once per capital, the player typing them in any
order (sets.js, placesInScope; main.js). Natural
Earth's own pick is wrong or out of date for some, and the names need
hand work, so FIXES below overrides it; every entry there is a call for
Tyler (docs/decisions.md, "Capitals").

Usage: python tools/build_capitals.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_data import fetch, OUT  # noqa: E402

# Natural Earth names the capital this way; "name" replaces its name, "at"
# its position (for one it lacks or puts elsewhere), "pick" says which of
# its capitals to use. "also" lists other cities that count (by name, from
# Natural Earth, or with their own "at").
# Rule (Tyler, 2026-11-22): a city counts if it is commonly called that
# country's capital, not if it only hosts the government or is the biggest
# city; old capitals don't count. Several capitals (Tyler, 2026-11-25):
# "also" lists the others, and "role" / "roles" say what each is for (the
# feedback names them; placeholder wording, Tyler's call).
FIXES = {
    "AND": {"name": "Andorra la Vella"},
    "BDI": {"name": "Gitega", "at": [29.9246, -3.4271]},  # capital since 2019; Bujumbura is the old one
    "BEN": {"pick": "Porto-Novo"},  # Cotonou: the biggest city and seat of government, not the capital
    "BOL": {"pick": "Sucre", "also": ["La Paz"],
            "roles": {"Sucre": "constitutional", "La Paz": "seat of government"}},
    "CHL": {"pick": "Santiago"},
    "CIV": {"pick": "Yamoussoukro"},  # Abidjan: the economic capital
    "COL": {"name": "Bogotá"},
    "DNK": {"name": "Copenhagen"},
    "ISR": {"pick": "Jerusalem"},
    "JPN": {"pick": "Tokyo"},
    "KAZ": {"name": "Astana"},  # Natural Earth still has Nur-Sultan (2019-2022)
    "LKA": {"pick": "Sri Jayawardenepura Kotte", "also": ["Colombo"],
            "roles": {"Sri Jayawardenepura Kotte": "legislative", "Colombo": "executive and commercial"}},
    "MAR": {"pick": "Rabat"},
    "MMR": {"pick": "Naypyidaw"},
    "MYS": {"pick": "Kuala Lumpur"},  # Putrajaya: the government's centre, not the capital
    "NGA": {"pick": "Abuja"},
    "NLD": {"pick": "Amsterdam", "also": [{"name": "The Hague", "at": [4.2994, 52.0705]}],
            "roles": {"Amsterdam": "constitutional", "The Hague": "seat of government"}},
    "NRU": {"name": "Yaren", "at": [166.9209, -0.5477]},  # no official capital; the government sits here
    "PHL": {"pick": "Manila"},
    "PLW": {"name": "Ngerulmud"},  # Natural Earth names the state, Melekeok
    "PSE": {"name": "Ramallah", "at": [35.2034, 31.9038],
            "also": [{"name": "East Jerusalem", "at": [35.2345, 31.7857]}],
            "roles": {"Ramallah": "administrative", "East Jerusalem": "proclaimed"}},
    "SWZ": {"pick": "Mbabane", "also": ["Lobamba"],
            "roles": {"Mbabane": "administrative", "Lobamba": "royal and legislative"}},
    "TZA": {"pick": "Dodoma"},
    "USA": {"name": "Washington, D.C."},
    # The drawn Vatican (Natural Earth 1:50m) sits about 1.5 km west of the
    # real one; the dot goes on the drawn shape, where the Rome panel shows it.
    "VAT": {"at": [12.434, 41.902]},
    "ZAF": {"pick": "Pretoria", "also": ["Cape Town", "Bloemfontein"],
            "roles": {"Pretoria": "executive", "Cape Town": "legislative", "Bloemfontein": "judicial"}},
}

# Other spellings that count when typed (no short forms: "Kuwait" is not
# Kuwait City). Accents, punctuation, spaces and "St" don't matter anyway.
ALIASES = {
    "CHE": ["Berne"],
    "KAZ": ["Nur-Sultan"],
    "KIR": ["South Tarawa"],
    "MNG": ["Ulan Bator"],
    "UKR": ["Kiev"],
    "USA": ["Washington"],
    "XKX": ["Prishtina"],
}


def main():
    places = json.load(open(os.path.join(OUT, "places.json"), encoding="utf-8"))
    askable = [p for p in places["places"] if p["askable"]]

    found = {}  # country id -> {city name: [lon, lat]}
    for f in fetch("ne_50m_populated_places"):
        p = f["properties"]
        if p.get("FEATURECLA") not in ("Admin-0 capital", "Admin-0 capital alt"):
            continue
        cid = "XKX" if p["ADM0_A3"] == "KOS" else p["ADM0_A3"]
        lon, lat = f["geometry"]["coordinates"]
        found.setdefault(cid, {})[p["NAME"]] = [round(lon, 4), round(lat, 4)]

    out, problems = {}, []
    for p in askable:
        cid, fix, ne = p["id"], FIXES.get(p["id"], {}), found.get(p["id"], {})
        if "pick" in fix:
            if fix["pick"] not in ne:
                problems.append(f"{cid}: no {fix['pick']} in Natural Earth")
                continue
            ne_name = fix["pick"]
        elif len(ne) == 1:
            ne_name = next(iter(ne))
        elif "at" in fix:
            ne_name = None
        else:
            problems.append(f"{cid} {p['name']}: Natural Earth has {sorted(ne) or 'none'}; add a fix")
            continue
        at = fix.get("at") or ne.get(ne_name)
        name = fix.get("name") or ne_name
        also = []
        for a in fix.get("also", []):
            if isinstance(a, dict):
                also.append(a)
            elif a in ne:
                also.append({"name": a, "at": ne[a]})
            else:
                problems.append(f"{cid}: no {a} in Natural Earth")
        entry = {"name": " ".join(name.split()), "at": at}
        roles = fix.get("roles", {})
        if also:
            if set(roles) != {entry["name"]} | {a["name"] for a in also}:
                problems.append(f"{cid}: every capital needs a role")
            entry["role"] = roles.get(entry["name"])
            also = [{**a, "role": roles.get(a["name"])} for a in also]
            entry["also"] = also
        if ALIASES.get(cid):
            entry["aliases"] = ALIASES[cid]
        out[cid] = entry

    if problems:
        sys.exit("capitals:\n  " + "\n  ".join(problems))
    os.makedirs(os.path.join(OUT, "layers"), exist_ok=True)
    path = os.path.join(OUT, "layers", "capital.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump({"set": places["set"], "layer": "capital", "name": "Capitals", "places": out},
                  fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{len(out)} capitals -> {os.path.relpath(path)}")


if __name__ == "__main__":
    main()
