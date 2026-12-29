"""Make the small web fonts in static/assets/ from the full Manrope, Space Grotesk and Anybody variable fonts.

Only needed when changing a font, a weight or the character split; the results are committed.
Needs `pip install fonttools brotli`, plus the original fonts from Google Fonts
(https://github.com/google/fonts, folders ofl/manrope, ofl/spacegrotesk and ofl/anybody):

    python3 scripts/make_fonts.py "Manrope[wght].ttf" "SpaceGrotesk[wght].ttf"
    python3 scripts/make_fonts.py "Anybody[wdth,wght].ttf"

Anybody is the blocky face FN Wrapped uses for its numbers. It becomes one file, anybody.woff2.
Each other family becomes two files. NAME.woff2 has the characters the site normally uses. NAME-ext.woff2 has
accents and rarer symbols, and browsers download it only on a page that uses one (see `unicode-range` in
static/styles.css and static/wrapped/2026/index.html). Weights are cut to the ones the design uses.
"""
from io import BytesIO
from pathlib import Path
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ASSETS = Path(__file__).resolve().parents[1] / "static" / "assets"
CORE = {*range(0x20, 0x7F), 0xA0, 0xA9, 0xB7, 0xD7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2212,
        *map(ord, "áãçéíñóöúü↓")}  # the likeliest accents in names and headlines, and the arrow on Wrapped's save button
EXTRA = {*range(0xA0, 0x180), *range(0x2C6, 0x2DD), *range(0x2010, 0x2045), 0x20AC, 0x2122, 0x2191, 0x2193, 0x2215} - CORE
AXES = {"manrope": {"wght": (500, 800)}, "space-grotesk": {"wght": 700}, "anybody": {"wght": 900, "wdth": 100}}


def make(source, name, sets=(("", CORE), ("-ext", EXTRA))):
    for suffix, characters in sets:
        # Save and reload after cutting the weights, so the subsetter sees a plain font.
        buffer = BytesIO()
        font = instantiateVariableFont(TTFont(source), AXES[name])
        font.flavor = None
        font.save(buffer)
        font = TTFont(BytesIO(buffer.getvalue()))
        options = subset.Options(flavor="woff2", hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14],
                                 layout_features=["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum"])
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=characters & set(font.getBestCmap()))
        subsetter.subset(font)
        target = ASSETS / f"{name}{suffix}.woff2"
        subset.save_font(font, target, options)
        print(f"{target.name}: {target.stat().st_size} bytes")


if __name__ == "__main__":
    if len(sys.argv) == 2:
        make(sys.argv[1], "anybody", (("", CORE),))
        sys.exit()
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    make(sys.argv[1], "manrope")
    make(sys.argv[2], "space-grotesk")
