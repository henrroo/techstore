"""Generates the original product illustrations (480x360 SVG) for the TechStore catalog.

Usage: python3 scripts/draw-product-images.py frontend/public/images/products
"""
import sys
from pathlib import Path

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

INDIGO, VIOLET, MINT, INK, WHITE = '#2c2a86', '#6d6af5', '#3ccf9a', '#1f2030', '#ffffff'
FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"


def frame(name, bg_from, bg_to, body, shadow_rx=120):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" width="480" height="360">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg_from}"/><stop offset="1" stop-color="{bg_to}"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<rect width="480" height="360" fill="url(#bg)"/>
<circle cx="70" cy="60" r="120" fill="#fff" opacity=".35"/>
<circle cx="430" cy="320" r="140" fill="#fff" opacity=".28"/>
<g fill="{VIOLET}" opacity=".35"><circle cx="410" cy="70" r="4"/><circle cx="60" cy="290" r="3"/><circle cx="395" cy="200" r="2.5"/></g>
<ellipse cx="240" cy="308" rx="{shadow_rx}" ry="13" fill="#1b1a4d" opacity=".13"/>
{body}
</svg>
'''


def headphones():
    cup = lambda x, cx: f'''
<rect x="{x}" y="176" width="66" height="108" rx="32" fill="{INDIGO}"/>
<rect x="{x + 8}" y="186" width="20" height="54" rx="10" fill="url(#sheen)"/>
<rect x="{cx}" y="190" width="22" height="80" rx="11" fill="#4b48c4"/>'''
    return frame('headphones', '#ece9ff', '#dff6ee', f'''
<path d="M150 210 C150 88 330 88 330 210" fill="none" stroke="{INDIGO}" stroke-width="20" stroke-linecap="round"/>
<path d="M168 150 C196 112 284 112 312 150" fill="none" stroke="{VIOLET}" stroke-width="9" stroke-linecap="round"/>
{cup(116, 174)}{cup(298, 284)}
<circle cx="149" cy="258" r="5" fill="{MINT}"/>''')


def smartwatch():
    return frame('smartwatch', '#e3f1ff', '#f2e9ff', f'''
<rect x="204" y="34" width="72" height="96" rx="16" fill="{VIOLET}"/>
<rect x="204" y="226" width="72" height="88" rx="16" fill="{VIOLET}"/>
<g fill="#fff" opacity=".35"><rect x="232" y="54" width="16" height="6" rx="3"/><rect x="232" y="274" width="16" height="6" rx="3"/><rect x="232" y="290" width="16" height="6" rx="3"/></g>
<rect x="298" y="150" width="12" height="30" rx="5" fill="{INK}"/>
<rect x="178" y="100" width="124" height="150" rx="34" fill="{INK}"/>
<rect x="190" y="112" width="100" height="126" rx="24" fill="#0e0f22"/>
<circle cx="240" cy="190" r="34" fill="none" stroke="#2a2b45" stroke-width="7"/>
<circle cx="240" cy="190" r="34" fill="none" stroke="{MINT}" stroke-width="7" stroke-linecap="round" stroke-dasharray="160 214" transform="rotate(-90 240 190)"/>
<circle cx="240" cy="190" r="23" fill="none" stroke="#2a2b45" stroke-width="6"/>
<circle cx="240" cy="190" r="23" fill="none" stroke="{VIOLET}" stroke-width="6" stroke-linecap="round" stroke-dasharray="100 145" transform="rotate(-90 240 190)"/>
<text x="240" y="140" text-anchor="middle" font-family="{FONT}" font-size="18" font-weight="700" fill="#fff">10:09</text>
<path d="M180 120 Q190 104 210 102" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>''')


def keyboard():
    rows = [
        [1] * 15,
        [1] * 13 + [2],
        [1.5] + [1] * 12 + [1.5],
        [1.75] + [1] * 11 + [2.25],
        [2.25] + [1] * 10 + [1.75, 1],
        [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1],
    ]
    x0, y0, width, gap, height, pitch = 80, 124, 320, 3, 17, 21
    keys = []
    for r, units in enumerate(rows):
        unit = (width - gap * (len(units) - 1)) / 15
        x = x0
        for c, u in enumerate(units):
            w = u * unit
            fill = '#f4f3ff'
            if u > 1:
                fill = '#c9c6f2'
            if (r, c) == (0, 0):
                fill = '#ff7a59'
            if (r, c) == (3, len(units) - 1):
                fill = MINT
            keys.append(f'<rect x="{x:.1f}" y="{y0 + r * pitch}" width="{w:.1f}" height="{height}" rx="4" fill="{fill}"/>')
            x += w + gap
    return frame('keyboard', '#fff1e3', '#ece9ff', f'''
<rect x="62" y="102" width="356" height="172" rx="20" fill="{INDIGO}"/>
<rect x="62" y="102" width="356" height="40" rx="20" fill="url(#sheen)"/>
<rect x="72" y="116" width="336" height="146" rx="12" fill="#23216b"/>
{''.join(keys)}
<circle cx="400" cy="109" r="3" fill="{MINT}"/>''', shadow_rx=175)


def earbuds():
    def bud(cx, cy, rot, mirror):
        flip = f' translate({2 * cx} 0) scale(-1 1)' if mirror else ''
        return f'''
<g transform="rotate({rot} {cx} {cy}){flip}">
<rect x="{cx - 8}" y="{cy}" width="16" height="72" rx="8" fill="#fff" stroke="#d9dbe7" stroke-width="2"/>
<ellipse cx="{cx}" cy="{cy}" rx="26" ry="22" fill="#fff" stroke="#d9dbe7" stroke-width="2"/>
<ellipse cx="{cx - 22}" cy="{cy + 2}" rx="11" ry="10" fill="{VIOLET}"/>
<ellipse cx="{cx + 8}" cy="{cy - 8}" rx="9" ry="5" fill="#eef0f6"/>
<rect x="{cx - 3}" y="{cy + 62}" width="6" height="5" rx="2" fill="#c4c7d6"/>
</g>'''
    return frame('earbuds', '#e6f7f2', '#e3ecff', f'''
<rect x="112" y="196" width="160" height="100" rx="44" fill="#fff" stroke="#d9dbe7" stroke-width="2"/>
<path d="M114 232 H270" stroke="#d9dbe7" stroke-width="2"/>
<rect x="112" y="196" width="160" height="34" rx="17" fill="url(#sheen)"/>
<circle cx="192" cy="262" r="5" fill="{MINT}"/>
{bud(318, 150, -14, False)}{bud(372, 168, 12, True)}''', shadow_rx=140)


def speaker():
    return frame('speaker', '#fff0ea', '#fdf6dc', f'''
<defs><pattern id="grille" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.6" fill="#c8452a" opacity=".55"/></pattern></defs>
<rect x="148" y="82" width="184" height="214" rx="62" fill="#ff7a59"/>
<rect x="148" y="82" width="184" height="214" rx="62" fill="url(#grille)"/>
<rect x="148" y="82" width="184" height="60" rx="30" fill="url(#sheen)"/>
<rect x="196" y="70" width="88" height="22" rx="11" fill="{INK}"/>
<g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M214 81 h10"/><path d="M256 81 h10 M261 76 v10"/></g>
<circle cx="240" cy="81" r="5" fill="{MINT}"/>
<rect x="216" y="238" width="48" height="12" rx="6" fill="{INK}" opacity=".85"/>
<path d="M332 160 q20 30 0 60" fill="none" stroke="{VIOLET}" stroke-width="5" stroke-linecap="round" opacity=".6"/>
<path d="M352 145 q32 45 0 90" fill="none" stroke="{VIOLET}" stroke-width="5" stroke-linecap="round" opacity=".35"/>''', shadow_rx=105)


def powerbank():
    leds = ''.join(f'<rect x="{208 + i * 18}" y="236" width="12" height="6" rx="3" fill="{MINT if i < 3 else "#3a3b55"}"/>' for i in range(4))
    return frame('powerbank', '#eef0f6', '#e3f6ff', f'''
<path d="M300 96 C330 60 380 70 386 112 C392 160 340 170 352 214 C360 246 396 252 410 240" fill="none" stroke="{VIOLET}" stroke-width="7" stroke-linecap="round"/>
<rect x="404" y="232" width="20" height="14" rx="4" fill="{INK}"/>
<rect x="150" y="84" width="180" height="216" rx="30" fill="{INK}"/>
<rect x="150" y="84" width="180" height="70" rx="30" fill="url(#sheen)"/>
<rect x="282" y="86" width="26" height="9" rx="4.5" fill="#0b0c18"/>
<path d="M248 132 L212 196 H238 L228 236 L270 166 H244 Z" fill="{MINT}" transform="translate(0 -14)"/>
{leds}
<text x="240" y="276" text-anchor="middle" font-family="{FONT}" font-size="15" font-weight="800" letter-spacing="2" fill="#8d8fae">20K</text>''')


for name, draw in {
    'headphones': headphones,
    'smartwatch': smartwatch,
    'keyboard': keyboard,
    'earbuds': earbuds,
    'speaker': speaker,
    'powerbank': powerbank,
}.items():
    svg = draw()
    (OUT / f'{name}.svg').write_text(svg)
    print(f'{name}.svg {len(svg.encode())} bytes')
