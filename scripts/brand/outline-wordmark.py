#!/usr/bin/env python3
"""
Outline the HeyPsych wordmark to SVG paths.

    PYTHONPATH=scripts/brand/shim python3 scripts/brand/outline-wordmark.py <newsreader.woff2> <positions.json> <out.json>

Instances Newsreader (OFL) at weight 600, optical size 36, and outlines the
glyphs of "HeyPsych" at the x positions a browser measured (so kerning and
the -0.02em tracking match the live wordmark exactly). Writes one path in
font units with the baseline at y = 0 and y pointing down, plus the metrics
the lockup needs. The brotli shim lets fontTools read woff2 without the
brotli package, through Node's built-in zlib.
"""
import json
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, positions_path, out_path = sys.argv[1:4]
font = TTFont(src)
font = instancer.instantiateVariableFont(font, {"wght": 600, "opsz": 36})
upem = font["head"].unitsPerEm
cmap = font.getBestCmap()
glyphs = font.getGlyphSet()
positions = json.load(open(positions_path))  # [{char, x}] in em units from the browser

pen = SVGPathPen(glyphs, ntos=lambda v: ("%.1f" % v).rstrip("0").rstrip("."))
for p in positions:
    name = cmap[ord(p["char"])]
    # Font units have y up; the SVG has y down with the baseline at 0.
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, p["x"] * upem, 0)))

os2 = font["OS/2"]
last = positions[-1]
width = last["x"] * upem + font["hmtx"][cmap[ord(last["char"])]][0]
json.dump(
    {
        "d": pen.getCommands(),
        "upem": upem,
        "capHeight": getattr(os2, "sCapHeight", 0) or 0,
        "xHeight": getattr(os2, "sxHeight", 0) or 0,
        "ascender": font["hhea"].ascent,
        "descender": font["hhea"].descent,
        "width": width,
    },
    open(out_path, "w"),
)
print(f"outlined {len(positions)} glyphs, width {width:.0f}/{upem}")
