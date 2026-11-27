"""The desktop app's icon, a PLACEHOLDER (Tyler hasn't picked one): a line
globe in ink on paper. Writes src-tauri/app-icon.png (1024 px); then
`cargo tauri icon src-tauri/app-icon.png` makes every size in src-tauri/icons/.

    python tools/build_icon.py
"""
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src-tauri", "app-icon.png")
S = 4  # drawn 4x larger, then shrunk, for smooth lines
N = 1024 * S
PAPER, INK = (244, 242, 236, 255), (40, 40, 40, 255)


def main():
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = 64 * S
    d.rounded_rectangle([pad, pad, N - pad, N - pad], radius=180 * S, fill=PAPER)
    c, r, w = N / 2, 330 * S, 22 * S
    # meridians: ellipses narrowing towards the rim
    for k in (0.38, 0.75):
        d.ellipse([c - r * k, c - r, c + r * k, c + r], outline=INK, width=w)
    d.line([c, c - r, c, c + r], fill=INK, width=w)
    # parallels
    for lat in (-50, -25, 0, 25, 50):
        y = c - r * math.sin(math.radians(lat))
        half = r * math.cos(math.radians(lat)) - w  # ends tucked inside the rim
        d.line([c - half, y, c + half, y], fill=INK, width=w)
    d.ellipse([c - r, c - r, c + r, c + r], outline=INK, width=int(w * 1.4))
    img.resize((1024, 1024), Image.LANCZOS).save(OUT)
    print("wrote", os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main()
