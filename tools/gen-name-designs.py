#!/usr/bin/env python3
"""Shellby name designs: original backgrounds with a clean name area, plus ready-named versions in
calligraphy-style script fonts. All original artwork made for Shellby (no outside licences).
  python3 gen-name-designs.py <repo>
Writes public/library/originals/name-*.png|jpg + thumbs, and adds the designs to the top of
config/library.json (replacing any earlier name-* entries). 1500x2600, the designer's canvas.
The designer draws a customer's name centred at y = 0.86*H, so every template keeps that band clear."""
import json, math, os, random, subprocess, sys

REPO = sys.argv[1]
W, H = 1500, 2600
NY = round(H * 0.86)            # name centre line (matches design.js)
ORIG = f"{REPO}/public/library/originals"
THUMBS = f"{REPO}/public/library/thumbs"
TMP = "/home/claude/namegen"; os.makedirs(TMP, exist_ok=True)

INK, HONEY, CREAM = "#121212", "#FFC72C", "#FBF7EE"

def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>'

def plate(fill, stroke=None, sw=0, rx=130, h=270, w=1160, opacity=1):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<rect x="{(W-w)/2}" y="{NY-h/2}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" opacity="{opacity}"{s}/>'

# Font sizes that look the same visual height for each script face.
FONTS = {"Great Vibes": 230, "Allura": 240, "Parisienne": 190, "Pacifico": 165,
         "Sacramento": 250, "Alex Brush": 220, "Dancing Script": 200}

FONT_FILES = {"Great Vibes": "GreatVibes-Regular", "Allura": "Allura-Regular", "Parisienne": "Parisienne-Regular",
              "Pacifico": "Pacifico-Regular", "Sacramento": "Sacramento-Regular", "Alex Brush": "AlexBrush-Regular",
              "Dancing Script": "DancingScript"}

def fit_size(name, font, size, max_w=1000):
    """Shrink the lettering so a long name stays inside the name plate."""
    from PIL import ImageFont
    f = ImageFont.truetype(f"/root/.fonts/script/{FONT_FILES[font]}.ttf", size)
    w = f.getlength(name)
    return int(size * min(1, max_w / w)) if w else size

def name_text(name, font, color, size=None, shadow=None):
    size = fit_size(name, font, size or FONTS[font])
    t = name.replace("&", "&amp;")
    sh = (f'<text x="{W/2+6}" y="{NY+6}" font-family="{font}" font-size="{size}" fill="{shadow}" '
          f'text-anchor="middle" dominant-baseline="central">{t}</text>') if shadow else ""
    return sh + (f'<text x="{W/2}" y="{NY}" font-family="{font}" font-size="{size}" fill="{color}" '
                 f'text-anchor="middle" dominant-baseline="central">{t}</text>')

def hexpath(cx, cy, r):
    return "M" + " L".join(f"{cx + r*math.cos(math.radians(60*i+30)):.1f},{cy + r*math.sin(math.radians(60*i+30)):.1f}" for i in range(6)) + " Z"

def scatter(seed, n, margin=60, avoid=True):
    rnd = random.Random(seed); pts = []
    tries = 0
    while len(pts) < n and tries < n * 50:
        tries += 1
        x, y = rnd.uniform(-margin, W + margin), rnd.uniform(-margin, H + margin)
        if avoid and abs(y - NY) < 190 and 120 < x < W - 120:
            continue
        if all((x-a)**2 + (y-b)**2 > 150**2 for a, b, *_ in pts):
            pts.append((x, y, rnd.uniform(0, 360), rnd.uniform(0.75, 1.25)))
    return pts

# ---------------- backgrounds (each returns svg body, text colour, font) ----------------
def t_honey():
    b = [f'<rect width="{W}" height="{H}" fill="{INK}"/>']
    r = 95; dx, dy = r*math.sqrt(3), r*1.5; row = 0; y = -r
    while y < H + r:
        x = -r + (dx/2 if row % 2 else 0)
        while x < W + r:
            b.append(f'<path d="{hexpath(x, y, r-8)}" fill="none" stroke="{HONEY}" stroke-width="6" opacity=".55"/>')
            x += dx
        y += dy; row += 1
    b.append(plate(HONEY))
    return "".join(b), INK, "Pacifico"

def t_lilac_check():
    b = [f'<rect width="{W}" height="{H}" fill="#F3ECFB"/>']
    s = 150
    for i in range(0, W // s + 1):
        for j in range(0, H // s + 1):
            if (i + j) % 2 == 0:
                b.append(f'<rect x="{i*s}" y="{j*s}" width="{s}" height="{s}" fill="#CDB8EC"/>')
    b.append(plate(CREAM, "#7E57C2", 10))
    return "".join(b), "#5B3E96", "Great Vibes"

def daisy(x, y, k, petal="#FFFFFF", center="#F9C846"):
    p = []
    for i in range(10):
        a = i * 36
        p.append(f'<ellipse cx="{x}" cy="{y-48*k}" rx="{18*k}" ry="{44*k}" fill="{petal}" transform="rotate({a} {x} {y})"/>')
    p.append(f'<circle cx="{x}" cy="{y}" r="{22*k}" fill="{center}"/>')
    return "".join(p)

def t_daisy():
    b = [f'<rect width="{W}" height="{H}" fill="#A8C3A0"/>']
    for x, y, a, k in scatter(3, 70): b.append(daisy(x, y, k))
    b.append(plate(CREAM))
    return "".join(b), "#2F4F3A", "Dancing Script"

def t_leopard():
    b = [f'<rect width="{W}" height="{H}" fill="#D9B38C"/>']
    rnd = random.Random(7)
    for x, y, a, k in scatter(7, 120, avoid=False):
        b.append(f'<ellipse cx="{x}" cy="{y}" rx="{46*k}" ry="{34*k}" fill="#7A4E2D" transform="rotate({a} {x} {y})"/>')
        b.append(f'<path d="M{x-58*k},{y} a{58*k},{44*k} 0 1 1 {116*k},0" fill="none" stroke="{INK}" stroke-width="{16*k}" stroke-linecap="round" transform="rotate({a+rnd.uniform(-40,40)} {x} {y})"/>')
    b.append(plate(INK))
    return "".join(b), HONEY, "Great Vibes"

def bow(x, y, k, c):
    return (f'<g transform="translate({x} {y}) scale({k})">'
            f'<path d="M0,0 C-40,-50 -95,-40 -90,0 C-95,40 -40,50 0,0 Z" fill="{c}"/>'
            f'<path d="M0,0 C40,-50 95,-40 90,0 C95,40 40,50 0,0 Z" fill="{c}"/>'
            f'<path d="M-8,8 L-40,90 M8,8 L40,90" stroke="{c}" stroke-width="12" stroke-linecap="round"/>'
            f'<circle r="16" fill="{c}"/></g>')

def t_coquette():
    b = [f'<rect width="{W}" height="{H}" fill="#F8D7E3"/>']
    for x, y, a, k in scatter(11, 60): b.append(bow(x, y, k * .9, "#E57A9E"))
    # scalloped label
    w, h = 1120, 280
    for i in range(15):
        cx = (W - w) / 2 + i * w / 14
        b.append(f'<circle cx="{cx}" cy="{NY-h/2}" r="40" fill="#FFFFFF"/><circle cx="{cx}" cy="{NY+h/2}" r="40" fill="#FFFFFF"/>')
    b.append(plate("#FFFFFF", rx=30, h=h, w=w))
    return "".join(b), "#C2185B", "Parisienne"

def t_sunset():
    b = ['<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#FFB88C"/><stop offset=".45" stop-color="#E96B8E"/>'
         '<stop offset=".8" stop-color="#4B2C6F"/><stop offset="1" stop-color="#1D1540"/></linearGradient></defs>',
         f'<rect width="{W}" height="{H}" fill="url(#g)"/>',
         f'<circle cx="{W/2}" cy="1250" r="330" fill="#FFE29A" opacity=".9"/>']
    for i in range(6):
        y = 1300 + i * 60
        b.append(f'<rect x="0" y="{y}" width="{W}" height="{14+i*4}" fill="#E96B8E"/>')
    return "".join(b), "#FFFFFF", "Allura"

def t_groovy():
    cols = ["#F4E3C1", "#E9A23B", "#C8553D", "#7A3B1E"]
    b = [f'<rect width="{W}" height="{H}" fill="{cols[0]}"/>']
    for i in range(30):
        y0 = i * 95 - 120
        d = f"M-50,{y0} " + " ".join(f"Q{x+90},{y0 + (60 if (x//180)%2==0 else -60)} {x+180},{y0}" for x in range(-50, W + 200, 180))
        b.append(f'<path d="{d}" fill="none" stroke="{cols[i % 4]}" stroke-width="48"/>')
    b.append(f'<ellipse cx="{W/2}" cy="{NY}" rx="600" ry="170" fill="#FFF8EC" stroke="#7A3B1E" stroke-width="10"/>')
    return "".join(b), "#8B3A1A", "Pacifico"

def star(x, y, r, c):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * .42
        a = math.radians(i * 36 - 90)
        pts.append(f"{x+rr*math.cos(a):.1f},{y+rr*math.sin(a):.1f}")
    return f'<polygon points="{" ".join(pts)}" fill="{c}"/>'

def t_starry():
    b = [f'<rect width="{W}" height="{H}" fill="#14213D"/>']
    rnd = random.Random(5)
    for _ in range(260):
        b.append(f'<circle cx="{rnd.uniform(0,W):.0f}" cy="{rnd.uniform(0,H):.0f}" r="{rnd.uniform(2,6):.1f}" fill="#FFFFFF" opacity="{rnd.uniform(.4,1):.2f}"/>')
    for x, y, a, k in scatter(9, 26): b.append(star(x, y, 34 * k, HONEY))
    b.append(f'<circle cx="1120" cy="620" r="170" fill="#FFE8A3"/><circle cx="1190" cy="570" r="160" fill="#14213D"/>')
    b.append(f'<line x1="330" y1="{NY+150}" x2="1170" y2="{NY+150}" stroke="{HONEY}" stroke-width="6"/>')
    return "".join(b), HONEY, "Great Vibes"

def t_gingham():
    b = [f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>']
    s = 110
    for i in range(0, W // s + 2):
        if i % 2 == 0: b.append(f'<rect x="{i*s}" y="0" width="{s}" height="{H}" fill="#D32F2F" opacity=".45"/>')
    for j in range(0, H // s + 2):
        if j % 2 == 0: b.append(f'<rect x="0" y="{j*s}" width="{W}" height="{s}" fill="#D32F2F" opacity=".45"/>')
    b.append(plate("#FFFFFF", "#C62828", 10))
    return "".join(b), "#C62828", "Dancing Script"

def heart(x, y, k, c, a=0):
    return (f'<path transform="translate({x} {y}) rotate({a}) scale({k})" fill="{c}" '
            f'd="M0,30 C-60,-10 -45,-70 0,-38 C45,-70 60,-10 0,30 Z"/>')

def t_hearts():
    b = [f'<rect width="{W}" height="{H}" fill="#FDE2E4"/>']
    for x, y, a, k in scatter(21, 90): b.append(heart(x, y, k * 1.1, "#E63946", a % 40 - 20))
    b.append(plate("#FFFFFF"))
    return "".join(b), "#D81B60", "Allura"

def t_varsity():
    b = [f'<rect width="{W}" height="{H}" fill="#0B2545"/>']
    for x in (300, 1200):
        b.append(f'<rect x="{x-70}" y="0" width="140" height="{H}" fill="{HONEY}"/><rect x="{x-20}" y="0" width="40" height="{H}" fill="#0B2545"/>')
    b.append(plate("#0B2545", HONEY, 12, rx=20))
    return "".join(b), "#FFFFFF", "Pacifico"

def t_terrazzo():
    b = [f'<rect width="{W}" height="{H}" fill="#F4F1EA"/>']
    rnd = random.Random(13); cols = ["#E07A5F", "#3D405B", "#81B29A", "#F2CC8F", "#E5989B"]
    for _ in range(420):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        if abs(y - NY) < 170 and 170 < x < W - 170: continue
        r = rnd.uniform(8, 30); n = rnd.randint(4, 7)
        pts = " ".join(f"{x + r*rnd.uniform(.6,1.3)*math.cos(2*math.pi*i/n):.1f},{y + r*rnd.uniform(.6,1.3)*math.sin(2*math.pi*i/n):.1f}" for i in range(n))
        b.append(f'<polygon points="{pts}" fill="{rnd.choice(cols)}"/>')
    b.append(plate(INK))
    return "".join(b), "#FFFFFF", "Sacramento"

def lemon(x, y, k, a):
    return (f'<g transform="translate({x} {y}) rotate({a}) scale({k})">'
            f'<path d="M-20,-60 C-60,-30 -60,40 -10,62 C10,70 40,60 50,20 C60,-30 30,-70 -20,-60 Z" fill="#F7D23E"/>'
            f'<path d="M-20,-60 C-10,-90 30,-100 50,-80 C25,-70 5,-62 -20,-60 Z" fill="#4C9A4C"/></g>')

def t_lemons():
    b = [f'<rect width="{W}" height="{H}" fill="#2D6FB7"/>']
    for x, y, a, k in scatter(17, 55): b.append(lemon(x, y, k * 1.2, a))
    b.append(plate("#FFFFFF"))
    return "".join(b), "#1E4C8F", "Dancing Script"

def t_dots():
    b = [f'<rect width="{W}" height="{H}" fill="{INK}"/>']
    s = 120
    for j in range(H // s + 2):
        for i in range(W // s + 2):
            x = i * s + (s / 2 if j % 2 else 0); y = j * s
            b.append(f'<circle cx="{x}" cy="{y}" r="22" fill="#FFFFFF"/>')
    b.append(plate("#FFFFFF"))
    return "".join(b), INK, "Alex Brush"

def butterfly(x, y, k, c, a):
    return (f'<g transform="translate({x} {y}) rotate({a}) scale({k})">'
            f'<ellipse cx="-34" cy="-22" rx="40" ry="30" fill="{c}"/><ellipse cx="34" cy="-22" rx="40" ry="30" fill="{c}"/>'
            f'<ellipse cx="-26" cy="22" rx="28" ry="22" fill="{c}" opacity=".8"/><ellipse cx="26" cy="22" rx="28" ry="22" fill="{c}" opacity=".8"/>'
            f'<rect x="-5" y="-40" width="10" height="80" rx="5" fill="#4A3B5C"/></g>')

def t_butterflies():
    b = [f'<rect width="{W}" height="{H}" fill="#E6DDF5"/>']
    cols = ["#B39DDB", "#F48FB1", "#81D4FA", "#FFCC80"]
    for n, (x, y, a, k) in enumerate(scatter(23, 60)): b.append(butterfly(x, y, k, cols[n % 4], a % 50 - 25))
    b.append(plate("#FFFFFF"))
    return "".join(b), "#6A4C93", "Great Vibes"

def leaf(x, y, k, a, c):
    return (f'<g transform="translate({x} {y}) rotate({a}) scale({k})">'
            f'<path d="M0,-120 C80,-80 80,60 0,120 C-80,60 -80,-80 0,-120 Z" fill="{c}"/>'
            f'<path d="M0,-110 L0,110" stroke="#0F3D2E" stroke-width="6"/></g>')

def t_tropical():
    b = [f'<rect width="{W}" height="{H}" fill="#123B2C"/>']
    cols = ["#2D6A4F", "#40916C", "#52B788", "#1B4332"]
    for n, (x, y, a, k) in enumerate(scatter(29, 70, margin=120)): b.append(leaf(x, y, k * 1.1, a, cols[n % 4]))
    b.append(plate(CREAM))
    return "".join(b), "#1B4332", "Parisienne"

def t_marble():
    b = ['<defs><filter id="m"><feTurbulence type="fractalNoise" baseFrequency="0.0035 0.009" numOctaves="4" seed="8"/>'
         '<feColorMatrix values="0 0 0 0 0.62  0 0 0 0 0.62  0 0 0 0 0.64  0 0 0 -2.2 1.35"/></filter></defs>',
         f'<rect width="{W}" height="{H}" fill="#FAFAF7"/>',
         f'<rect width="{W}" height="{H}" filter="url(#m)"/>',
         plate("#FFFFFF", "#C9A227", 8, rx=24)]
    return "".join(b), "#B8860B", "Great Vibes"

TEMPLATES = [
    ("honey", "Honey Script", t_honey), ("lilac-check", "Lilac Check", t_lilac_check),
    ("daisy", "Daisy Meadow", t_daisy), ("leopard", "Leopard Luxe", t_leopard),
    ("coquette", "Coquette Bows", t_coquette), ("sunset", "Sunset Glow", t_sunset),
    ("groovy", "Groovy Waves", t_groovy), ("starry", "Starry Night", t_starry),
    ("gingham", "Red Gingham", t_gingham), ("hearts", "Sweet Hearts", t_hearts),
    ("varsity", "Varsity Stripes", t_varsity), ("terrazzo", "Terrazzo Chic", t_terrazzo),
    ("lemons", "Lemon Blue", t_lemons), ("dots", "Classic Dots", t_dots),
    ("butterflies", "Butterfly Garden", t_butterflies), ("tropical", "Tropical Leaves", t_tropical),
    ("marble", "Gold Marble", t_marble),
]

# Most common US first names: SSA top names of the last 100 years (1926-2025, top 20 each),
# plus the 2025 top 10 so younger customers are covered too.
NAMES = ["James", "Michael", "John", "Robert", "David", "William", "Richard", "Joseph", "Thomas", "Christopher",
         "Charles", "Daniel", "Matthew", "Anthony", "Mark", "Steven", "Andrew", "Donald", "Joshua", "Paul",
         "Mary", "Patricia", "Jennifer", "Linda", "Elizabeth", "Barbara", "Susan", "Jessica", "Karen", "Sarah",
         "Lisa", "Nancy", "Sandra", "Ashley", "Emily", "Kimberly", "Michelle", "Donna", "Margaret", "Carol",
         "Liam", "Noah", "Oliver", "Theodore", "Henry", "Elijah", "Mateo", "Lucas",
         "Olivia", "Charlotte", "Emma", "Amelia", "Sophia", "Mia", "Isabella", "Evelyn", "Sofia", "Eliana"]
GIRLS = set(NAMES[20:40] + NAMES[48:])
GIRL_T = ["lilac-check", "coquette", "hearts", "butterflies", "daisy", "marble", "sunset", "leopard", "lemons"]
BOY_T = ["varsity", "starry", "honey", "groovy", "tropical", "dots", "terrazzo", "gingham", "marble"]

def render(id_, content, thumb_overlay=None):
    p = f"{TMP}/{id_}.svg"; open(p, "w").write(svg(content))
    png = f"{ORIG}/{id_}.png"
    subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", png, p], check=True)
    final = png
    if os.path.getsize(png) > 1_400_000:
        final = png[:-4] + ".jpg"
        subprocess.run(["convert", png, "-quality", "92", final], check=True); os.remove(png)
    src = final
    if thumb_overlay:   # sample name on the thumbnail only, so shoppers see the idea
        p2 = f"{TMP}/{id_}-t.svg"; open(p2, "w").write(svg(content + thumb_overlay))
        src = f"{TMP}/{id_}-t.png"
        subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", src, p2], check=True)
    subprocess.run(["convert", src, "-resize", "300x520", "-quality", "82", f"{THUMBS}/{id_}.jpg"], check=True)
    return "/library/originals/" + os.path.basename(final)

entries = []
built = {}
for key, label, fn in TEMPLATES:
    body, color, font = fn()
    built[key] = (label, body, color, font)
    id_ = f"name-{key}"
    img = render(id_, body, thumb_overlay=name_text("Your Name", font, color))
    entries.append({"id": id_, "name": label, "category": "Add Your Name", "kind": "original", "image": img,
                    "thumb": f"/library/thumbs/{id_}.jpg", "tags": "name personalized script",
                    "text_color": color, "text_font": font})

gi = bi = 0
for n in NAMES:
    if n in GIRLS: key = GIRL_T[gi % len(GIRL_T)]; gi += 1
    else: key = BOY_T[bi % len(BOY_T)]; bi += 1
    label, body, color, font = built[key]
    id_ = f"name-{n.lower()}"
    img = render(id_, body + name_text(n, font, color))
    entries.append({"id": id_, "name": f"{n} · {label}", "category": "Popular Names", "kind": "original", "image": img,
                    "thumb": f"/library/thumbs/{id_}.jpg", "tags": f"name {n.lower()} script", "named": n})

lib_path = f"{REPO}/config/library.json"
lib = json.load(open(lib_path))
lib["designs"] = entries + [d for d in lib["designs"] if not d["id"].startswith("name-")]
json.dump(lib, open(lib_path, "w"), indent=1)
print(len(TEMPLATES), "templates,", len(NAMES), "named; library now", len(lib["designs"]))
