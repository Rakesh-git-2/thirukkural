"""
Generate rich, section-differentiated SVG illustrations for all 133 chapters.
Run from project root: python3 data/scripts/generate-svgs.py

Each section gets its own palette, motifs, and compositional style.
Each chapter gets a unique primary motif based on its illustration_theme.
"""

import json, math, os, colorsys

OUT_DIR = "web/public/images/chapters"

# ── Per-chapter palette generator ────────────────────────────────────────────
#
# Each section owns a hue range. Within that range, chapters are spread evenly
# so every chapter gets a unique hue. Backgrounds are always dark (low L),
# accents are saturated mid-tones, text stays light.
#
# Aram   (ch  1–38 ):  reds/crimsons/saffrons  — hue  340°–50°  (wrap around 0)
# Porul  (ch 39–108):  earthy ambers/greens     — hue   50°–200°
# Inbam  (ch 109–133): teals/blues/purples      — hue  200°–340°

SECTION_HUE_RANGES = {
    "aram":  (340, 410),   # 340→360 + 0→50, handled with modulo
    "porul": ( 50, 200),
    "inbam": (200, 340),
}

def hsl_to_hex(h: float, s: float, l: float) -> str:
    """h in [0,360], s and l in [0,1]"""
    r, g, b = colorsys.hls_to_rgb(h / 360, l, s)
    return "#{:02X}{:02X}{:02X}".format(int(r*255), int(g*255), int(b*255))

def chapter_palette(chapter_id: int, section: str, chapters_in_section: list) -> dict:
    """Build a unique colour palette for a single chapter."""
    h_start, h_end = SECTION_HUE_RANGES[section]
    total = len(chapters_in_section)
    idx   = chapters_in_section.index(chapter_id)

    # Spread hues evenly; add a small golden-ratio nudge so adjacent chapters differ visually
    phi = 0.618033988749895
    t   = (idx / max(total - 1, 1) + idx * phi) % 1.0
    hue = (h_start + t * (h_end - h_start)) % 360

    # Complementary hue (accent) is +150° away
    accent_hue = (hue + 150) % 360

    # Background trio — very dark, slightly tinted
    bg0 = hsl_to_hex(hue, 0.55, 0.07)
    bg1 = hsl_to_hex(hue, 0.50, 0.12)
    bg2 = hsl_to_hex(hue, 0.45, 0.18)

    # Accent — warm, saturated mid-tone
    accent  = hsl_to_hex(accent_hue, 0.72, 0.58)
    accent2 = hsl_to_hex(accent_hue, 0.60, 0.74)

    # Motif — same hue family as accent, slightly more vivid
    motif = hsl_to_hex(accent_hue, 0.68, 0.62)
    glow  = motif

    # Text always near-white, tinted toward accent
    text = hsl_to_hex(accent_hue, 0.40, 0.92)

    return {
        "bg0": bg0, "bg1": bg1, "bg2": bg2,
        "accent": accent, "accent2": accent2,
        "text": text, "sub": accent2,
        "motif": motif, "glow": glow,
    }

SECTION_LABELS = {
    "aram":   ("அறத்துப்பால்", "Virtue"),
    "porul":  ("பொருட்பால்",   "Wealth"),
    "inbam":  ("காமத்துப்பால்", "Love"),
}

# ── Motif keyword → SVG builder ───────────────────────────────────────────────

def motif_gopuram(cx, cy, p, opacity=0.18, scale=1.0):
    s = scale
    o = opacity
    c = p["motif"]
    # tiers from bottom up
    tiers = [
        (50*s, 14*s), (38*s, 12*s), (28*s, 11*s),
        (20*s, 10*s), (14*s,  9*s), (10*s,  8*s),
    ]
    out = [f'<g opacity="{o}" fill="{c}">']
    y = cy
    for w, h in tiers:
        x = cx - w/2
        out.append(f'<rect x="{x:.1f}" y="{y-h:.1f}" width="{w:.1f}" height="{h:.1f}" rx="1"/>')
        # tier bumps
        for bx in range(int(x)+4, int(x+w)-4, 8):
            out.append(f'<circle cx="{bx}" cy="{y-h:.1f}" r="2" fill="{c}"/>')
        y -= h
    # finial
    out.append(f'<ellipse cx="{cx}" cy="{y-6*s:.1f}" rx="{5*s:.1f}" ry="{8*s:.1f}" fill="{c}"/>')
    out.append(f'<circle cx="{cx}" cy="{y-14*s:.1f}" r="{3*s:.1f}" fill="{c}"/>')
    out.append('</g>')
    return "\n".join(out)


def motif_lamp(cx, cy, p, opacity=0.30):
    c = p["motif"]
    a = p["accent2"]
    return f"""
<g opacity="{opacity}" transform="translate({cx},{cy})">
  <circle cx="0" cy="-38" r="18" fill="{c}" opacity="0.08"/>
  <ellipse cx="0" cy="-32" rx="5" ry="9" fill="{c}" opacity="0.9"/>
  <ellipse cx="0" cy="-28" rx="3" ry="5" fill="{a}" opacity="0.7"/>
  <ellipse cx="0" cy="-20" rx="9" ry="4" fill="{c}" opacity="0.6"/>
  <path d="M -13 -16 Q -15 -2 -10 8 L 10 8 Q 15 -2 13 -16 Z" fill="{c}" opacity="0.5"/>
  <rect x="-3" y="8" width="6" height="12" fill="{c}" opacity="0.4"/>
  <ellipse cx="0" cy="20" rx="11" ry="3.5" fill="{c}" opacity="0.3"/>
</g>"""


def motif_lotus(cx, cy, p, opacity=0.22, r=28):
    c = p["motif"]
    petals = []
    for i in range(8):
        angle = i * 45
        rad = math.radians(angle)
        px = cx + math.cos(rad) * r * 0.65
        py = cy + math.sin(rad) * r * 0.65
        petals.append(
            f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="{r*0.28:.1f}" ry="{r*0.48:.1f}" '
            f'transform="rotate({angle},{px:.1f},{py:.1f})" fill="{c}" opacity="0.6"/>'
        )
    inner = "\n".join(petals)
    return f"""
<g opacity="{opacity}">
  {inner}
  <circle cx="{cx}" cy="{cy}" r="{r*0.25:.1f}" fill="{c}" opacity="0.9"/>
</g>"""


def motif_peacock(cx, cy, p, opacity=0.20):
    c = p["motif"]
    a = p["accent2"]
    # fan of tail feathers
    feathers = []
    for i in range(9):
        angle = -80 + i * 20
        rad = math.radians(angle - 90)
        ex = cx + math.cos(rad) * 55
        ey = cy + math.sin(rad) * 55
        feathers.append(
            f'<line x1="{cx}" y1="{cy}" x2="{ex:.1f}" y2="{ey:.1f}" '
            f'stroke="{c}" stroke-width="2.5" opacity="0.5"/>'
        )
        feathers.append(
            f'<ellipse cx="{ex:.1f}" cy="{ey:.1f}" rx="7" ry="10" '
            f'transform="rotate({angle},{ex:.1f},{ey:.1f})" fill="{c}" opacity="0.35"/>'
        )
        feathers.append(
            f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="4" fill="{a}" opacity="0.5"/>'
        )
    body = f"""
  <ellipse cx="{cx}" cy="{cy+18}" rx="14" ry="22" fill="{c}" opacity="0.7"/>
  <circle cx="{cx}" cy="{cy-4}" r="8" fill="{c}" opacity="0.8"/>
  <circle cx="{cx+5}" cy="{cy-10}" r="3" fill="{a}" opacity="0.6"/>
  <line x1="{cx}" y1="{cy+40}" x2="{cx-10}" y2="{cy+62}" stroke="{c}" stroke-width="2" opacity="0.5"/>
  <line x1="{cx}" y1="{cy+40}" x2="{cx+10}" y2="{cy+62}" stroke="{c}" stroke-width="2" opacity="0.5"/>"""
    return f'<g opacity="{opacity}">\n{"".join(feathers)}{body}\n</g>'


def motif_elephant(cx, cy, p, opacity=0.18, facing="right"):
    c = p["motif"]
    sx = 1 if facing == "right" else -1
    return f"""
<g opacity="{opacity}" transform="translate({cx},{cy}) scale({sx},1)">
  <ellipse cx="0" cy="-5" rx="32" ry="26" fill="{c}"/>
  <circle cx="-16" cy="-22" r="18" fill="{c}"/>
  <path d="M -24 -10 Q -55 10 -48 30 Q -44 42 -36 30" stroke="{c}" stroke-width="9" fill="none" stroke-linecap="round"/>
  <ellipse cx="14" cy="22" rx="7" ry="18" fill="{c}" opacity="0.8"/>
  <ellipse cx="-2" cy="22" rx="7" ry="18" fill="{c}" opacity="0.8"/>
  <ellipse cx="-16" cy="22" rx="7" ry="18" fill="{c}" opacity="0.8"/>
  <ellipse cx="8" cy="-28" rx="5" ry="10" fill="{c}" opacity="0.7"/>
  <circle cx="-10" cy="-26" r="3" fill="{c}" opacity="0.9"/>
</g>"""


def motif_moon(cx, cy, p, opacity=0.22, r=36):
    c = p["motif"]
    a = p["accent2"]
    return f"""
<g opacity="{opacity}">
  <circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" opacity="0.15"/>
  <circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{c}" stroke-width="1.5"/>
  <circle cx="{cx+r*0.35:.1f}" cy="{cy-r*0.35:.1f}" r="{r*0.7:.1f}" fill="{p['bg1']}" opacity="0.9"/>
  <circle cx="{cx}" cy="{cy}" r="{r*0.12:.1f}" fill="{a}" opacity="0.7"/>
  {"".join(
    f'<line x1="{cx}" y1="{cy}" x2="{cx+math.cos(math.radians(i*30))*(r+16):.1f}" y2="{cy+math.sin(math.radians(i*30))*(r+16):.1f}" stroke="{c}" stroke-width="1" opacity="0.2"/>'
    for i in range(12)
  )}
</g>"""


def motif_river(y_start, width, p, opacity=0.15):
    c = p["motif"]
    waves = []
    for i in range(5):
        y = y_start + i * 18
        waves.append(
            f'<path d="M 0 {y} Q 75 {y-10} 150 {y} Q 225 {y+10} 300 {y} '
            f'Q 375 {y-10} 450 {y} Q 525 {y+10} 600 {y}" '
            f'stroke="{c}" stroke-width="1.5" fill="none" opacity="{0.5 - i*0.08:.2f}"/>'
        )
    return f'<g opacity="{opacity}">{"".join(waves)}</g>'


def motif_sun(cx, cy, p, opacity=0.18, r=30):
    c = p["motif"]
    rays = "".join(
        f'<line x1="{cx}" y1="{cy}" '
        f'x2="{cx+math.cos(math.radians(i*30))*(r+20):.1f}" '
        f'y2="{cy+math.sin(math.radians(i*30))*(r+20):.1f}" '
        f'stroke="{c}" stroke-width="2" opacity="0.4"/>'
        for i in range(12)
    )
    return f"""
<g opacity="{opacity}">
  {rays}
  <circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" opacity="0.6"/>
  <circle cx="{cx}" cy="{cy}" r="{r*0.55:.1f}" fill="{p['accent2']}" opacity="0.7"/>
</g>"""


def motif_tree(cx, cy, p, opacity=0.18):
    c = p["motif"]
    return f"""
<g opacity="{opacity}" fill="{c}">
  <rect x="{cx-5}" y="{cy-30}" width="10" height="50" rx="3"/>
  <ellipse cx="{cx}" cy="{cy-45}" rx="30" ry="28"/>
  <ellipse cx="{cx-22}" cy="{cy-30}" rx="18" ry="16"/>
  <ellipse cx="{cx+22}" cy="{cy-30}" rx="18" ry="16"/>
  <line x1="{cx-22}" y1="{cy}" x2="{cx-22}" y2="{cy+25}" stroke="{c}" stroke-width="4" opacity="0.5"/>
  <line x1="{cx+18}" y1="{cy}" x2="{cx+18}" y2="{cy+25}" stroke="{c}" stroke-width="4" opacity="0.5"/>
</g>"""


def motif_crown(cx, cy, p, opacity=0.22):
    c = p["motif"]
    a = p["accent2"]
    return f"""
<g opacity="{opacity}">
  <path d="M {cx-36} {cy+10} L {cx-36} {cy-20} L {cx-18} {cy+4} L {cx} {cy-28} L {cx+18} {cy+4} L {cx+36} {cy-20} L {cx+36} {cy+10} Z"
        fill="{c}" opacity="0.6"/>
  <rect x="{cx-36}" y="{cy+6}" width="72" height="10" rx="3" fill="{c}" opacity="0.7"/>
  <circle cx="{cx}" cy="{cy-28}" r="5" fill="{a}" opacity="0.9"/>
  <circle cx="{cx-36}" cy="{cy-20}" r="4" fill="{a}" opacity="0.7"/>
  <circle cx="{cx+36}" cy="{cy-20}" r="4" fill="{a}" opacity="0.7"/>
</g>"""


def motif_sword(cx, cy, p, opacity=0.20):
    c = p["motif"]
    a = p["accent2"]
    return f"""
<g opacity="{opacity}" transform="rotate(-35,{cx},{cy})">
  <rect x="{cx-3}" y="{cy-55}" width="6" height="80" rx="2" fill="{c}"/>
  <ellipse cx="{cx}" cy="{cy-55}" rx="3" ry="5" fill="{a}"/>
  <rect x="{cx-18}" y="{cy+18}" width="36" height="6" rx="2" fill="{c}" opacity="0.7"/>
  <rect x="{cx-4}" y="{cy+24}" width="8" height="16" rx="2" fill="{c}" opacity="0.6"/>
</g>"""


def motif_paddy(cx, cy, p, opacity=0.18):
    c = p["motif"]
    stalks = []
    for i in range(7):
        x = cx - 42 + i * 14
        lean = (i - 3) * 5
        stalks.append(
            f'<line x1="{x}" y1="{cy+20}" x2="{x+lean}" y2="{cy-40}" stroke="{c}" stroke-width="2.5" opacity="0.6"/>'
            f'<ellipse cx="{x+lean}" cy="{cy-44}" rx="4" ry="8" fill="{c}" opacity="0.5"/>'
            f'<ellipse cx="{x+lean-5}" cy="{cy-34}" rx="3" ry="6" transform="rotate(-30,{x+lean-5},{cy-34})" fill="{c}" opacity="0.4"/>'
            f'<ellipse cx="{x+lean+5}" cy="{cy-34}" rx="3" ry="6" transform="rotate(30,{x+lean+5},{cy-34})" fill="{c}" opacity="0.4"/>'
        )
    return f'<g opacity="{opacity}">{"".join(stalks)}</g>'


def motif_boat(cx, cy, p, opacity=0.18):
    c = p["motif"]
    return f"""
<g opacity="{opacity}">
  <path d="M {cx-50} {cy} Q {cx} {cy+20} {cx+50} {cy} Z" fill="{c}" opacity="0.5"/>
  <path d="M {cx-30} {cy} L {cx-30} {cy-40} L {cx+10} {cy-10}" fill="none" stroke="{c}" stroke-width="2"/>
  <path d="M {cx-29} {cy-38} L {cx+20} {cy-20} L {cx-12} {cy-4} Z" fill="{c}" opacity="0.4"/>
</g>"""


def motif_jasmine(cx, cy, p, opacity=0.22):
    c = p["motif"]
    a = p["accent2"]
    flowers = []
    positions = [(cx, cy), (cx-30, cy+18), (cx+28, cy+12),
                 (cx-14, cy-22), (cx+14, cy+30)]
    for fx, fy in positions:
        for j in range(5):
            ang = j * 72
            px = fx + math.cos(math.radians(ang)) * 8
            py = fy + math.sin(math.radians(ang)) * 8
            flowers.append(f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="4" ry="6" '
                           f'transform="rotate({ang},{px:.1f},{py:.1f})" fill="{c}" opacity="0.6"/>')
        flowers.append(f'<circle cx="{fx}" cy="{fy}" r="3" fill="{a}" opacity="0.8"/>')
    return f'<g opacity="{opacity}">{"".join(flowers)}</g>'


# ── Keyword → motif mapping ───────────────────────────────────────────────────

def pick_motifs(theme: str, section: str, chapter_id: int, p: dict) -> str:
    t = theme.lower()
    parts = []

    # Always: kolam pattern background
    parts.append(kolam_pattern(p))

    # Choose right-side primary motif based on theme keywords
    if any(k in t for k in ["gopuram", "temple", "god", "worship", "puja", "sacred", "pilgrimage"]):
        parts.append(motif_gopuram(430, 260, p, opacity=0.20, scale=1.1))
        parts.append(motif_lamp(370, 190, p, opacity=0.28))
    elif any(k in t for k in ["rain", "cloud", "monsoon", "sky", "thunder"]):
        parts.append(motif_sun(440, 90, p, opacity=0.15, r=40))
        parts.append(motif_river(210, 600, p, opacity=0.20))
    elif any(k in t for k in ["lotus", "flower", "pond", "garden", "jasmine"]):
        if "jasmine" in t:
            parts.append(motif_jasmine(430, 190, p, opacity=0.28))
        else:
            parts.append(motif_lotus(430, 190, p, opacity=0.28, r=40))
        parts.append(motif_river(260, 600, p, opacity=0.15))
    elif any(k in t for k in ["peacock", "bird"]):
        parts.append(motif_peacock(430, 200, p, opacity=0.22))
    elif any(k in t for k in ["elephant"]):
        parts.append(motif_elephant(440, 220, p, opacity=0.22))
    elif any(k in t for k in ["moon", "night", "moonlit", "star"]):
        parts.append(motif_moon(440, 110, p, opacity=0.28, r=40))
        parts.append(motif_jasmine(390, 240, p, opacity=0.20))
    elif any(k in t for k in ["king", "court", "palace", "royal", "throne", "crown"]):
        parts.append(motif_crown(430, 170, p, opacity=0.28))
        parts.append(motif_elephant(390, 270, p, opacity=0.15))
    elif any(k in t for k in ["sword", "war", "battle", "army", "fort", "fortress"]):
        parts.append(motif_sword(440, 200, p, opacity=0.24))
        parts.append(motif_elephant(390, 270, p, opacity=0.15))
    elif any(k in t for k in ["farm", "agriculture", "paddy", "harvest", "field"]):
        parts.append(motif_paddy(430, 230, p, opacity=0.24))
        parts.append(motif_sun(460, 80, p, opacity=0.15, r=28))
    elif any(k in t for k in ["river", "water", "ocean", "sea", "boat"]):
        if "boat" in t:
            parts.append(motif_boat(430, 220, p, opacity=0.22))
        parts.append(motif_river(200, 600, p, opacity=0.22))
    elif any(k in t for k in ["tree", "forest", "banyan", "nature"]):
        parts.append(motif_tree(430, 220, p, opacity=0.22))
    elif any(k in t for k in ["sun", "sunrise", "dawn", "morning"]):
        parts.append(motif_sun(440, 100, p, opacity=0.22, r=38))
    else:
        # Default by section
        if section == "aram":
            parts.append(motif_gopuram(430, 260, p, opacity=0.18))
            parts.append(motif_lamp(380, 190, p, opacity=0.25))
        elif section == "porul":
            parts.append(motif_elephant(440, 230, p, opacity=0.20))
            parts.append(motif_crown(390, 150, p, opacity=0.18))
        else:
            parts.append(motif_moon(440, 110, p, opacity=0.24, r=38))
            parts.append(motif_lotus(400, 240, p, opacity=0.20, r=32))

    return "\n".join(parts)


# ── Reusable decorative elements ─────────────────────────────────────────────

def kolam_pattern(p):
    c = p["accent"]
    return f"""
<defs>
  <pattern id="kolam" x="0" y="0" width="56" height="56" patternUnits="userSpaceOnUse">
    <circle cx="8"  cy="8"  r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="28" cy="8"  r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="48" cy="8"  r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="8"  cy="28" r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="28" cy="28" r="2"   fill="{c}" opacity="0.32"/>
    <circle cx="48" cy="28" r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="8"  cy="48" r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="28" cy="48" r="1.2" fill="{c}" opacity="0.22"/>
    <circle cx="48" cy="48" r="1.2" fill="{c}" opacity="0.22"/>
    <path d="M8 8 Q28 3 48 8"   stroke="{c}" stroke-width="0.7" fill="none" opacity="0.10"/>
    <path d="M8 48 Q28 53 48 48" stroke="{c}" stroke-width="0.7" fill="none" opacity="0.10"/>
    <path d="M8 8 Q3 28 8 48"   stroke="{c}" stroke-width="0.7" fill="none" opacity="0.10"/>
    <path d="M48 8 Q53 28 48 48" stroke="{c}" stroke-width="0.7" fill="none" opacity="0.10"/>
    <path d="M28 16 L40 28 L28 40 L16 28 Z" stroke="{c}" stroke-width="0.7" fill="none" opacity="0.14"/>
  </pattern>
</defs>
<rect width="600" height="340" fill="url(#kolam)"/>"""


def border_and_corners(p):
    c = p["accent"]
    a = p["accent2"]
    corners = ""
    for (tx, ty, rot) in [(14, 14, 0), (586, 14, 90), (14, 326, 270), (586, 326, 180)]:
        corners += f"""
    <g transform="rotate({rot},{tx},{ty})">
      <path d="M{tx} {ty} L{tx+22} {ty} M{tx} {ty} L{tx} {ty+22}"
            stroke="{c}" stroke-width="2" opacity="0.65" fill="none"/>
      <circle cx="{tx}" cy="{ty}" r="3" fill="{c}" opacity="0.55"/>
    </g>"""
    return f"""
<rect x="12" y="12" width="576" height="316" rx="6"
      fill="none" stroke="{c}" stroke-width="1.5" opacity="0.45"/>
<rect x="20" y="20" width="560" height="300" rx="4"
      fill="none" stroke="{c}" stroke-width="0.7" opacity="0.22"/>
{corners}
<line x1="40" y1="238" x2="300" y2="238" stroke="{c}" stroke-width="0.8" opacity="0.35"/>
<circle cx="40"  cy="238" r="2" fill="{c}" opacity="0.45"/>
<circle cx="300" cy="238" r="2" fill="{c}" opacity="0.45"/>"""


def text_block(chapter_id, name_tamil, name_english, section, p):
    sec_tamil, sec_english = SECTION_LABELS[section]
    c  = p["text"]
    a  = p["accent"]
    s  = p["sub"]
    num = f"{chapter_id:03d}"

    # Truncate long names for display
    display_tamil = name_tamil if len(name_tamil) <= 18 else name_tamil[:17] + "…"
    display_eng   = name_english if len(name_english) <= 30 else name_english[:29] + "…"
    font_size_tamil = 30 if len(display_tamil) <= 12 else 24

    return f"""
<text x="46" y="100" font-family="Georgia, serif" font-size="11"
      fill="{a}" opacity="0.75" letter-spacing="3">CHAPTER {num}</text>
<text x="46" y="{148 if font_size_tamil==30 else 144}"
      font-family="'Noto Sans Tamil', 'Tamil MN', sans-serif"
      font-size="{font_size_tamil}" fill="{c}" font-weight="600" opacity="0.96">
  {display_tamil}
</text>
<text x="46" y="186" font-family="Georgia, 'Times New Roman', serif"
      font-size="15" fill="{a}" opacity="0.85" font-style="italic">
  {display_eng}
</text>
<text x="46" y="262" font-family="'Noto Sans Tamil', 'Tamil MN', sans-serif"
      font-size="11" fill="{c}" opacity="0.42" letter-spacing="1">
  {sec_tamil} · {sec_english}
</text>"""


# ── Section-specific background geometry ─────────────────────────────────────

def background(section, chapter_id, p):
    bg0, bg1, bg2 = p["bg0"], p["bg1"], p["bg2"]
    g  = p["glow"]

    if section == "aram":
        # Warm radial glow, top-right
        return f"""
<defs>
  <linearGradient id="bg_{chapter_id}" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%"   style="stop-color:{bg0}"/>
    <stop offset="55%"  style="stop-color:{bg1}"/>
    <stop offset="100%" style="stop-color:{bg2}"/>
  </linearGradient>
  <radialGradient id="glow_{chapter_id}" cx="80%" cy="20%" r="60%">
    <stop offset="0%"   style="stop-color:{g};stop-opacity:0.18"/>
    <stop offset="100%" style="stop-color:{bg0};stop-opacity:0"/>
  </radialGradient>
</defs>
<rect width="600" height="340" fill="url(#bg_{chapter_id})"/>
<rect width="600" height="340" fill="url(#glow_{chapter_id})"/>"""

    elif section == "porul":
        # Horizontal gradient, earthy
        return f"""
<defs>
  <linearGradient id="bg_{chapter_id}" x1="0%" y1="100%" x2="100%" y2="0%">
    <stop offset="0%"   style="stop-color:{bg0}"/>
    <stop offset="60%"  style="stop-color:{bg1}"/>
    <stop offset="100%" style="stop-color:{bg2}"/>
  </linearGradient>
  <radialGradient id="glow_{chapter_id}" cx="70%" cy="70%" r="50%">
    <stop offset="0%"   style="stop-color:{g};stop-opacity:0.14"/>
    <stop offset="100%" style="stop-color:{bg0};stop-opacity:0"/>
  </radialGradient>
</defs>
<rect width="600" height="340" fill="url(#bg_{chapter_id})"/>
<rect width="600" height="340" fill="url(#glow_{chapter_id})"/>"""

    else:  # inbam
        # Deep blue, moonlit glow top-left
        return f"""
<defs>
  <linearGradient id="bg_{chapter_id}" x1="100%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%"   style="stop-color:{bg0}"/>
    <stop offset="50%"  style="stop-color:{bg1}"/>
    <stop offset="100%" style="stop-color:{bg2}"/>
  </linearGradient>
  <radialGradient id="glow_{chapter_id}" cx="25%" cy="20%" r="55%">
    <stop offset="0%"   style="stop-color:{g};stop-opacity:0.22"/>
    <stop offset="100%" style="stop-color:{bg0};stop-opacity:0"/>
  </radialGradient>
</defs>
<rect width="600" height="340" fill="url(#bg_{chapter_id})"/>
<rect width="600" height="340" fill="url(#glow_{chapter_id})"/>"""


# ── Main SVG assembler ────────────────────────────────────────────────────────

def make_svg(chapter: dict, chapters_in_section: list) -> str:
    cid     = chapter["id"]
    section = chapter["section"]
    theme   = chapter.get("illustration_theme", "")
    p       = chapter_palette(cid, section, chapters_in_section)

    bg      = background(section, cid, p)
    motifs  = pick_motifs(theme, section, cid, p)
    border  = border_and_corners(p)
    text    = text_block(cid, chapter["name_tamil"], chapter["name_english"], section, p)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340" width="600" height="340">
{bg}
{motifs}
{border}
{text}
</svg>"""


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    with open("data/chapters.json", encoding="utf-8") as f:
        chapters = json.load(f)

    # Build per-section id lists (preserving order) for hue distribution
    section_ids = {}
    for ch in chapters:
        section_ids.setdefault(ch["section"], []).append(ch["id"])

    os.makedirs(OUT_DIR, exist_ok=True)
    written = 0
    for ch in chapters:
        svg = make_svg(ch, section_ids[ch["section"]])
        path = os.path.join(OUT_DIR, f"{ch['id']:03d}.svg")
        with open(path, "w", encoding="utf-8") as f:
            f.write(svg)
        written += 1

    print(f"Generated {written} SVGs in {OUT_DIR}/")
    # Quick sanity: check section counts
    from collections import Counter
    counts = Counter(c["section"] for c in chapters)
    print(f"  aram={counts['aram']}  porul={counts['porul']}  inbam={counts['inbam']}")


if __name__ == "__main__":
    main()
