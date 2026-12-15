#!/usr/bin/env python3
"""Draw the Ishizue lockup (docs/BRAND.md §2): the mark, then 礎 in Shippori
Mincho SemiBold and *Ishizue* in Regular, as in the app header.

The type is converted to outlines from the bundled font subset, so the SVGs
look the same wherever they are shown (GitHub renders SVG images without web
fonts). Writes docs/brand/lockup.svg and docs/brand/lockup-reversed.svg.

    pip install fonttools brotli
    npm run lockup
"""
import pathlib

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / "src" / "assets" / "fonts"
OUT = ROOT / "docs" / "brand"

PILLAR = '<rect x="24" y="4" width="16" height="29" rx="1" fill="{ink}"/>'
STONE = '<path d="M21 35H43L51 38.5L56 47L53 54H11L7.5 46.5L12.5 38.5Z" fill="{moss}"/>'
CURRENT = '<path d="M2 59H21M43 59H62" fill="none" stroke="{ink}" stroke-width="3" stroke-linecap="round"/>'

THEMES = {
    "lockup.svg": dict(ink="#1a1b1e", moss="#56683a", muted="#5f5b52", title="for light grounds"),
    "lockup-reversed.svg": dict(ink="#ece6d6", moss="#a3b585", muted="#b5ad9c", title="for dark grounds"),
}


def outline(font, text, x, baseline, size, tracking=0.0):
    """Return an SVG path for `text`, starting at x, and the x where it ends."""
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    parts = []
    for char in text:
        name = cmap[ord(char)]
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x, baseline)))
        parts.append(pen.getCommands())
        x += glyphs[name].width * scale + tracking * size
    return " ".join(p for p in parts if p), x - tracking * size


def main():
    semibold = TTFont(FONTS / "shippori-mincho-600.woff2")
    regular = TTFont(FONTS / "shippori-mincho-400.woff2")
    kanji, end = outline(semibold, "礎", 82, 47, 44)
    latin, width = outline(regular, "Ishizue", end + 16, 47, 30, tracking=0.08)
    width = round(width + 4)
    for name, c in THEMES.items():
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 64" width="{width}" height="64" role="img">'
            f"<title>Ishizue 礎, {c['title']}</title>"
            + PILLAR.format(**c) + STONE.format(**c) + CURRENT.format(**c)
            + f'<path d="{kanji}" fill="{c["ink"]}"/>'
            + f'<path d="{latin}" fill="{c["muted"]}"/>'
            + "</svg>\n"
        )
        (OUT / name).write_text(svg, encoding="utf-8")
        print(f"docs/brand/{name}")


if __name__ == "__main__":
    main()
