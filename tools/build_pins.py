"""Where the pin goes for each country in typing mode's Hard rounds.

Hard typing rounds show a pin on plain land (no borders) and ask for the
country's name. A pin near a border could be either country, so (Tyler,
2026-11-21):

  - Each country gets a random pin from spots at least MIN_KM from every
    other place on the map (country or territory, across water too).
  - A country with no such spot gets one fixed pin: its spot farthest from
    every other place. City states always land here, so their pin is the
    same every time, and a big neighbour's pins keep MIN_KM away from them
    (Italy's never sit on the Vatican).
  - Which land the pin goes on: small island countries (SMALL_ISLANDS) use
    the island with the capital; other countries made only of islands use
    all their islands (bigger ones more often); countries with a land
    border use their biggest piece.

Reads the built data/sets/<set>/ files and Natural Earth's populated places
(for capitals, downloaded once into .cache/natural-earth/). Writes
data/sets/<set>/pins.json:

  { "set": "world", "minKm": 75,
    "pins": { "<id>": { "fixed": false, "maxKm": 412.0,
                        "points": [[lon, lat, km], ...] }, ... } }

`km` is that spot's distance to the nearest other place (the game zooms
World rounds so the pin stands clear of its neighbours). Repeatable: the
random choice of spots is seeded.

Usage: python tools/build_pins.py [set]   (set: world, the default, or us)
"""

import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_data import fetch, ROOT  # noqa: E402

SET = sys.argv[1] if len(sys.argv) > 1 else "world"
OUT = os.path.join(ROOT, "data", "sets", SET)

MIN_KM = 75          # a pin at least this far from every other place (Tyler: 75, then 50, then 75 again)
POINTS = 60          # random spots kept per country (picked from when asked)
GRID = 3000          # about this many trial spots over each country's land
STEP_KM = 4          # borders are cut into pieces this long for measuring
REACH_KM = 400       # places farther than this don't matter to a spot
COAST_KM = 12        # random spots keep this far inside the coast, where they can
EARTH_KM = 6371.0

# Island countries drawn as dots in their region's map (each a √area under
# 10 px at 1024 x 768, measured 2026-11-21). Their pin goes on the island
# with the capital.
SMALL_ISLANDS = """
CPV COM SYC MUS STP BHR MDV MLT SGP CYP KNA LCA VCT TTO ATG DMA GRD BRB
PLW FSM TON WSM TUV KIR MHL VUT NRU
""".split()


def xyz(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=-1)


def polygons(geom):
    return geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]


def ring_km2(ring):
    """A ring's area in km², on a sphere (good enough to compare pieces)."""
    a = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        a += math.radians(x2 - x1) * (2 + math.sin(math.radians(y1)) + math.sin(math.radians(y2)))
    return abs(a) * EARTH_KM ** 2 / 2


def poly_km2(poly):
    return ring_km2(poly[0]) - sum(ring_km2(h) for h in poly[1:])


def unwrap(poly, lon0):
    """Longitudes moved next to lon0, so a piece across the date line stays whole."""
    return [[[((x - lon0 + 180) % 360) - 180 + lon0, y] for x, y in ring] for ring in poly]


def inside(px, py, poly):
    """Which points are inside a polygon (outer ring minus holes), by ray casting."""
    res = np.zeros(px.shape, bool)
    for ring in poly:
        r = np.asarray(ring)
        x1, y1 = r[:, 0], r[:, 1]
        x2, y2 = np.roll(x1, -1), np.roll(y1, -1)
        for a, b, c, d in zip(x1, y1, x2, y2):
            if b == d:
                continue
            cross = (b > py) != (d > py)
            xs = a + (py - b) * (c - a) / (d - b)
            res ^= cross & (px < xs)
    return res


def edge_points(polys, step=STEP_KM):
    """Points along every edge, at most `step` km apart, as lon/lat."""
    out = []
    for poly in polys:
        for ring in poly:
            r = np.asarray(ring, float)
            a, b = r, np.roll(r, -1, axis=0)
            dlon = ((b[:, 0] - a[:, 0] + 180) % 360) - 180
            dlat = b[:, 1] - a[:, 1]
            km = np.hypot(dlon * np.cos(np.radians(a[:, 1])), dlat) * 111.2
            for i in range(len(r)):
                n = max(1, int(km[i] // step) + 1)
                t = np.arange(n) / n
                out.append(np.stack([a[i, 0] + dlon[i] * t, a[i, 1] + dlat[i] * t], axis=1))
    return np.concatenate(out) if out else np.zeros((0, 2))


def nearest_km(pts, edges):
    """For each spot (as xyz), the distance to the nearest edge point (xyz), in km."""
    if not len(edges):
        return np.full(len(pts), np.inf)
    best = np.full(len(pts), -1.0)
    for i in range(0, len(edges), 20000):
        best = np.maximum(best, (pts @ edges[i:i + 20000].T).max(axis=1))
    return np.arccos(np.clip(best, -1, 1)) * EARTH_KM


def grid_in(polys, n=GRID):
    """About n spots spread evenly by area over some pieces, as lon/lat."""
    total = sum(poly_km2(p) for p in polys)
    step = math.sqrt(max(total, 1e-6) / n)  # km between spots
    spots = []
    for poly in polys:
        r = np.asarray(poly[0])
        x0, x1 = r[:, 0].min(), r[:, 0].max()
        y0, y1 = r[:, 1].min(), r[:, 1].max()
        dlat = step / 111.2
        rows = np.arange(y0 + dlat / 2, y1, dlat) if y1 - y0 > dlat else np.array([(y0 + y1) / 2])
        xs, ys = [], []
        for y in rows:
            dlon = dlat / max(math.cos(math.radians(y)), 0.05)
            row = np.arange(x0 + dlon / 2, x1, dlon) if x1 - x0 > dlon else np.array([(x0 + x1) / 2])
            xs.append(row)
            ys.append(np.full(row.shape, y))
        xs, ys = np.concatenate(xs), np.concatenate(ys)
        keep = inside(xs, ys, poly)
        spots.extend(zip(xs[keep], ys[keep]))
    return np.asarray(spots).reshape(-1, 2)


def main():
    places = json.load(open(os.path.join(OUT, "places.json"), encoding="utf-8"))
    shapes = json.load(open(os.path.join(OUT, "shapes.geo.json"), encoding="utf-8"))
    by_id = {f["id"]: polygons(f["geometry"]) for f in shapes["features"]}
    askable = [p for p in places["places"] if p["askable"]]

    capitals = {}
    for f in fetch("ne_50m_populated_places"):
        p = f["properties"]
        if p.get("FEATURECLA") == "Admin-0 capital":
            capitals.setdefault(p["ADM0_A3"], f["geometry"]["coordinates"])
    capitals.setdefault("XKX", capitals.get("KOS"))

    # Every place's edges, once, with a box to find the ones near a country.
    edges = {}
    for pid, polys in by_id.items():
        e = edge_points(polys)
        edges[pid] = (xyz(e[:, 0], e[:, 1]), e)

    def near_edges(pid, box):
        (x0, y0, x1, y1) = box
        pad_lat = REACH_KM / 111.2
        pad_lon = pad_lat / max(math.cos(math.radians(max(abs(y0), abs(y1)))), 0.1)
        parts = []
        for other, (e3, e2) in edges.items():
            if other == pid:
                continue
            lon = ((e2[:, 0] - (x0 + x1) / 2 + 180) % 360) - 180 + (x0 + x1) / 2
            keep = ((lon > x0 - pad_lon) & (lon < x1 + pad_lon) &
                    (e2[:, 1] > y0 - pad_lat) & (e2[:, 1] < y1 + pad_lat))
            if keep.any():
                parts.append(e3[keep])
        return np.concatenate(parts) if parts else np.zeros((0, 3))

    # Shared borders share their corner points (to within rounding), so a
    # country with a land border has corners in common with another place.
    corners = {pid: {(round(x, 2), round(y, 2)) for poly in polys for ring in poly for x, y in ring}
               for pid, polys in by_id.items()}

    def touches(pid):
        return any(other != pid and len(corners[pid] & c) >= 2 for other, c in corners.items())

    rng = np.random.default_rng(20261121)
    out = {}
    report = []
    for place in askable:
        pid = place["id"]
        polys = by_id[pid]
        if pid in SMALL_ISLANDS and len(polys) > 1 and capitals.get(pid):
            cx, cy = capitals[pid]
            hit = [p for p in polys if inside(np.array([cx]), np.array([cy]), unwrap(p, cx))[0]]
            if hit:
                land = [hit[0]]
            else:  # the capital's island isn't drawn: the piece nearest to it
                c3 = xyz(np.array([cx]), np.array([cy]))
                land = [min(polys, key=lambda p: nearest_km(c3, xyz(*np.asarray(p[0]).T))[0])]
            how = "capital's island"
        elif len(polys) > 1 and not touches(pid):
            land = polys
            how = "all islands"
        else:
            land = [max(polys, key=poly_km2)]
            how = "biggest piece" if len(polys) > 1 else "whole"
        land = [unwrap(p, p[0][0][0]) for p in land]

        spots = grid_in(land)
        if not len(spots):  # too small for the grid: the middle of its outline
            r = np.asarray(land[0][0])
            spots = r.mean(axis=0, keepdims=True)
        s3 = xyz(spots[:, 0], spots[:, 1])
        allx = np.concatenate([np.asarray(p[0])[:, 0] for p in land])
        ally = np.concatenate([np.asarray(p[0])[:, 1] for p in land])
        box = (allx.min(), ally.min(), allx.max(), ally.max())
        km = nearest_km(s3, near_edges(pid, box))
        # its own coast, in steps small enough for a thin atoll
        size = math.sqrt(sum(poly_km2(p) for p in land))
        own = nearest_km(s3, xyz(*edge_points(land, max(0.02, min(STEP_KM, size / 40))).T))
        km = np.minimum(km, REACH_KM)

        safe = km >= MIN_KM
        if safe.any():
            inland = safe & (own >= min(COAST_KM, own[safe].max() / 2))
            pick = np.flatnonzero(inland if inland.any() else safe)
            pick = rng.choice(pick, size=min(POINTS, len(pick)), replace=False)
            fixed = False
        else:  # no safe spot: the farthest from everyone, well inside its own land
            near_best = np.flatnonzero(km >= km.max() * 0.9)
            pick = [near_best[np.argmax(own[near_best])]]
            fixed = True
        points = [[round(((spots[i, 0] + 180) % 360) - 180, 4), round(spots[i, 1], 4), round(float(km[i]), 1)]
                  for i in pick]
        out[pid] = {"fixed": fixed, "maxKm": round(float(km.max()), 1), "points": points}
        report.append((pid, place["name"], how, fixed, float(km.max())))

    with open(os.path.join(OUT, "pins.json"), "w", encoding="utf-8") as f:
        json.dump({"set": places["set"], "minKm": MIN_KM, "pins": out}, f, separators=(",", ":"))

    fixed = sorted((r for r in report if r[3]), key=lambda r: r[4])
    print(f"{len(report)} places; {len(fixed)} with a fixed pin (no spot {MIN_KM} km from every other place):")
    for pid, name, how, _, km in fixed:
        print(f"  {pid} {name}: {km:.0f} km at best ({how})")
    for how in ("capital's island", "all islands"):
        print(f"{how}: " + " ".join(r[0] for r in report if r[2] == how))
    size = os.path.getsize(os.path.join(OUT, "pins.json")) / 1e3
    print(f"wrote data/sets/{SET}/pins.json ({size:.0f} KB)")


if __name__ == "__main__":
    main()
