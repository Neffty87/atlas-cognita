"""Gather the game's own files into dist/ for the desktop app (src-tauri/).

The app bundles everything in dist/, so only what the five pages load goes in:
home.html, index.html, stats.html, settings.html, info.html, src/, data/, vendor/. Not the
tests, sketches, style workshop, tools or docs. Tauri runs this before every
build (`beforeBuildCommand` in src-tauri/tauri.conf.json); by hand:

    python tools/build_app.py
"""
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
FILES = ["home.html", "index.html", "stats.html", "settings.html", "info.html"]
DIRS = ["src", "data", "vendor"]
SKIP = shutil.ignore_patterns("__pycache__", "*.py", "*.pyc")


def main():
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)
    for f in FILES:
        shutil.copy2(os.path.join(ROOT, f), DIST)
    for d in DIRS:
        shutil.copytree(os.path.join(ROOT, d), os.path.join(DIST, d), ignore=SKIP)
    count = sum(len(files) for _, _, files in os.walk(DIST))
    print(f"dist/: {count} files")


if __name__ == "__main__":
    main()
