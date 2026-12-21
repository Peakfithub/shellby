#!/usr/bin/env python3
"""Generate Shellby design library: original designs (full PNG/JPG) and remix overlays
(transparent PNG, composited with Unsplash+ photos on the server). All at 1500x2600.
Safe zone (visible on every case shape): x 140..1360, y 180..2420. Camera sits top-left."""
import json, math, os, random, subprocess, sys

W, H = 1500, 2600
OUT = sys.argv[1]
os.makedirs(f"{OUT}/public/library/originals", exist_ok=True)
os.makedirs(f"{OUT}/public/library/thumbs", exist_ok=True)
os.makedirs(f"{OUT}/library/overlays", exist_ok=True)
os.makedirs("/home/claude/libgen/svg", exist_ok=True)

INK, HONEY, GROUND, MUTED = "#121212", "#FFC72C", "#F5F4EF", "#4A4A45"
FONT = "Space Grotesk"

def svg(body, bg=None):
    b = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            f'{b}{body}</svg>')

def hexpath(cx, cy, r, rot=30):
    pts = []
    for i in range(6):
        a = math.radians(60 * i + rot)
        pts.append(f"{cx + r*math.cos(a):.1f},{cy + r*math.sin(a):.1f}")
    return "M" + " L".join(pts) + " Z"

def text(t, x, y, size, fill, weight=700, anchor="middle", ls=0, extra=""):
    t = t.replace("&", "&amp;")
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-weight="{weight}" font-size="{size}" '
            f'fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}" {extra}>{t}</text>')

def render(name, content, dest_png):
    p = f"/home/claude/libgen/svg/{name}.svg"
    open(p, "w").write(content)
    subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", dest_png, p], check=True)

def thumb(src, dest):
    subprocess.run(["convert", src, "-resize", "300x520", "-quality", "82", dest], check=True)

# ---------------- Originals ----------------
originals = []
def original(id_, name, cat, content, tags=""):
    png = f"{OUT}/public/library/originals/{id_}.png"
    render(id_, content, png)
    # Photographic/gradient designs compress better as JPEG; flat ones stay PNG.
    final = png
    if os.path.getsize(png) > 1_400_000:
        final = png[:-4] + ".jpg"
        subprocess.run(["convert", png, "-quality", "92", final], check=True)
        os.remove(png)
    thumb(final, f"{OUT}/public/library/thumbs/{id_}.jpg")
    originals.append({"id": id_, "name": name, "category": cat, "kind": "original",
                      "image": "/library/originals/" + os.path.basename(final),
                      "thumb": f"/library/thumbs/{id_}.jpg", "tags": tags})

def honeycomb(r, stroke, fill, sw, bg, jitter_fill=None, seed=1):
    rnd = random.Random(seed)
    dx, dy = r * math.sqrt(3), r * 1.5
    out = []
    row = 0
    y = -r
    while y < H + r:
        x = -r + (dx / 2 if row % 2 else 0)
        while x < W + r:
            f = fill
            if jitter_fill and rnd.random() < jitter_fill[0]:
                f = rnd.choice(jitter_fill[1])
            out.append(f'<path d="{hexpath(x, y, r*0.98)}" fill="{f}" stroke="{stroke}" stroke-width="{sw}"/>')
            x += dx
        y += dy; row += 1
    return svg("".join(out), bg)

original("hive-honey", "Hive Honey", "Shellby Hive",
         honeycomb(90, INK, HONEY, 14, INK, (0.12, ["#FFD966", "#F2B705"]), 3), "honeycomb bee yellow")
original("hive-ink", "Hive Ink", "Shellby Hive",
         honeycomb(70, GROUND, INK, 10, GROUND, (0.08, [HONEY]), 5), "honeycomb black")
original("hive-cream", "Hive Cream", "Shellby Hive",
         honeycomb(110, HONEY, GROUND, 16, HONEY), "honeycomb cream")
original("hive-blush", "Hive Blush", "Shellby Hive",
         honeycomb(80, "#FFFFFF", "#F6C6D0", 12, "#FFFFFF", (0.15, ["#F49AB0"]), 9), "honeycomb pink")

def flight_path(bg, line, bee, seed):
    rnd = random.Random(seed)
    body = []
    for k in range(5):
        pts = [(rnd.uniform(100, 1400), -100)]
        for i in range(1, 8):
            pts.append((rnd.uniform(150, 1350), i * 400 - 100))
        d = f"M{pts[0][0]:.0f},{pts[0][1]:.0f} " + " ".join(
            f"S{(a[0]+b[0])/2:.0f},{a[1]+200:.0f} {b[0]:.0f},{b[1]:.0f}" for a, b in zip(pts, pts[1:]))
        body.append(f'<path d="{d}" fill="none" stroke="{line}" stroke-width="9" stroke-dasharray="4 26" stroke-linecap="round"/>')
        bx, by = pts[-3]
        body.append(bee_svg(bx, by, 1.4, bee))
    return svg("".join(body), bg)

def bee_svg(x, y, s, col):
    return (f'<g transform="translate({x:.0f},{y:.0f}) scale({s})">'
            f'<ellipse cx="-14" cy="-26" rx="20" ry="14" fill="#FFFFFF" opacity=".85" transform="rotate(-25 -14 -26)"/>'
            f'<ellipse cx="14" cy="-26" rx="20" ry="14" fill="#FFFFFF" opacity=".85" transform="rotate(25 14 -26)"/>'
            f'<ellipse cx="0" cy="0" rx="34" ry="24" fill="{col}" stroke="{INK}" stroke-width="5"/>'
            f'<rect x="-8" y="-23" width="8" height="46" fill="{INK}"/><rect x="10" y="-21" width="7" height="42" fill="{INK}"/>'
            f'<circle cx="-30" cy="-4" r="4" fill="{INK}"/></g>')

original("flight-ink", "Flight Path Night", "Shellby Hive", flight_path(INK, HONEY, HONEY, 11), "bee dotted")
original("flight-cream", "Flight Path Day", "Shellby Hive", flight_path(GROUND, INK, HONEY, 4), "bee dotted")

def checker(c1, c2, size, wave):
    body = []
    n_x, n_y = W // size + 2, H // size + 2
    for j in range(n_y):
        for i in range(n_x):
            if (i + j) % 2: continue
            pts = []
            for (a, b) in [(0, 0), (1, 0), (1, 1), (0, 1)]:
                x, y = (i + a) * size, (j + b) * size
                x += wave * math.sin(y / 260); y += wave * math.sin(x / 300)
                pts.append(f"{x:.1f},{y:.1f}")
            body.append(f'<path d="M{" L".join(pts)} Z" fill="{c2}"/>')
    return svg("".join(body), c1)

original("checker-lilac", "Wavy Check Lilac", "Retro", checker("#E9E1FF", "#B9A6F5", 150, 45), "checkerboard purple")
original("checker-mint", "Wavy Check Mint", "Retro", checker("#E6F7EE", "#8FD6B0", 150, 45), "checkerboard green")
original("checker-honey", "Wavy Check Honey", "Retro", checker(GROUND, HONEY, 170, 55), "checkerboard yellow")

def sunset(bg, colors):
    body = []
    cx, cy, r = W / 2, 1650, 620
    body.append(f'<clipPath id="c"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#c)">')
    band = 2 * r / len(colors)
    for i, c in enumerate(colors):
        body.append(f'<rect x="0" y="{cy - r + i*band:.0f}" width="{W}" height="{band+1:.0f}" fill="{c}"/>')
    body.append("</g>")
    for i in range(5):
        y = cy + 120 + i * 110
        body.append(f'<rect x="0" y="{y}" width="{W}" height="{14 + i*8}" fill="{bg}"/>')
    return svg("".join(body), bg)

original("sunset-70s", "Seventies Sunset", "Retro", sunset("#FFF1D6", ["#FFC72C", "#FF9F1C", "#F46036", "#C2185B", "#6A1B9A"]), "retro sun orange")
original("sunset-night", "Night Sunset", "Retro", sunset(INK, ["#FFC72C", "#FFB300", "#FF7043", "#EC407A", "#7E57C2"]), "retro sun dark")

def daisies(bg, petal, center, seed, count=38):
    rnd = random.Random(seed); body = []
    for _ in range(count):
        x, y, s = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(0.6, 1.5)
        rot = rnd.uniform(0, 60)
        g = [f'<g transform="translate({x:.0f},{y:.0f}) rotate({rot:.0f}) scale({s:.2f})">']
        for k in range(6):
            g.append(f'<ellipse cx="0" cy="-70" rx="42" ry="70" fill="{petal}" transform="rotate({k*60})"/>')
        g.append(f'<circle r="40" fill="{center}"/></g>')
        body.append("".join(g))
    return svg("".join(body), bg)

original("daisy-sky", "Groovy Daisies Sky", "Florals", daisies("#BFE3FF", "#FFFFFF", HONEY, 2), "flowers blue")
original("daisy-pink", "Groovy Daisies Pink", "Florals", daisies("#FFB8C9", "#FFF6E5", "#FF7A00", 6), "flowers pink")
original("daisy-ink", "Groovy Daisies Night", "Florals", daisies(INK, GROUND, HONEY, 8), "flowers black")

def terrazzo(bg, cols, seed):
    rnd = random.Random(seed); body = []
    for _ in range(420):
        x, y, r = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(10, 46)
        n = rnd.randint(4, 7); a0 = rnd.uniform(0, 6.28)
        pts = []
        for k in range(n):
            a = a0 + k * 6.283 / n + rnd.uniform(-.3, .3); rr = r * rnd.uniform(.6, 1.2)
            pts.append(f"{x + rr*math.cos(a):.0f},{y + rr*math.sin(a):.0f}")
        body.append(f'<path d="M{" L".join(pts)} Z" fill="{rnd.choice(cols)}"/>')
    return svg("".join(body), bg)

original("terrazzo-classic", "Terrazzo Classic", "Minimal", terrazzo("#F4EFE8", ["#E07A5F", "#3D405B", "#81B29A", "#F2CC8F", "#121212"], 1), "speckle")
original("terrazzo-honey", "Terrazzo Honey", "Minimal", terrazzo(GROUND, [HONEY, INK, MUTED, "#E8B100"], 7), "speckle yellow")

def waves(cols, amp, period):
    body = []; band = H / len(cols)
    for i, c in enumerate(cols):
        top = i * band
        d = f"M0,{top:.0f} " + " ".join(f"L{x},{top + amp*math.sin(x/period + i):.0f}" for x in range(0, W + 30, 30))
        d += f" L{W},{H} L0,{H} Z"
        body.append(f'<path d="{d}" fill="{c}"/>')
    return svg("".join(body), cols[0])

original("waves-candy", "Candy Waves", "Retro", waves(["#FFE5EC", "#FFC2D1", "#FF8FAB", "#FB6F92", "#FFE5EC", "#FFC2D1", "#FF8FAB", "#FB6F92"], 60, 140), "stripes pink")
original("waves-ocean", "Ocean Waves", "Retro", waves(["#E0FBFC", "#9ED8DB", "#5FA8D3", "#1B4965", "#E0FBFC", "#9ED8DB", "#5FA8D3", "#1B4965"], 60, 140), "stripes blue")
original("waves-honey", "Honey Waves", "Shellby Hive", waves([GROUND, "#FFE08A", HONEY, INK, GROUND, "#FFE08A", HONEY, INK], 60, 140), "stripes yellow")

def dots(bg, col, r, gap, offset=True):
    body = []
    for j, y in enumerate(range(0, H + gap, gap)):
        for x in range(0, W + gap, gap):
            body.append(f'<circle cx="{x + (gap/2 if offset and j % 2 else 0):.0f}" cy="{y}" r="{r}" fill="{col}"/>')
    return svg("".join(body), bg)

original("dots-honey", "Polka Honey", "Minimal", dots(INK, HONEY, 26, 120), "polka dots")
original("dots-cherry", "Polka Cherry", "Minimal", dots("#FFF4F0", "#E63946", 30, 130), "polka dots red")

def stars(bg, col, seed):
    rnd = random.Random(seed); body = []
    def star(x, y, r, c):
        pts = []
        for k in range(10):
            a = math.radians(-90 + k * 36); rr = r if k % 2 == 0 else r * .45
            pts.append(f"{x + rr*math.cos(a):.0f},{y + rr*math.sin(a):.0f}")
        return f'<path d="M{" L".join(pts)} Z" fill="{c}"/>'
    for _ in range(320):
        body.append(f'<circle cx="{rnd.uniform(0,W):.0f}" cy="{rnd.uniform(0,H):.0f}" r="{rnd.uniform(2,6):.1f}" fill="#FFFFFF" opacity="{rnd.uniform(.3,.9):.2f}"/>')
    for _ in range(26):
        body.append(star(rnd.uniform(60, W-60), rnd.uniform(60, H-60), rnd.uniform(28, 70), col))
    return svg("".join(body), bg)

original("stars-night", "Starry Night Sky", "Minimal", stars("#0B1F3A", HONEY, 3), "stars space")
original("stars-violet", "Violet Stars", "Minimal", stars("#2B124C", "#FFB3E6", 12), "stars purple")

def hearts(bg, col, size, gap):
    body = []
    for j, y in enumerate(range(80, H + gap, gap)):
        for x in range(80 if j % 2 == 0 else 80 + gap // 2, W + gap, gap):
            s = size / 100
            body.append(f'<path transform="translate({x},{y}) scale({s:.2f})" d="M0,30 C-50,-10 -40,-60 0,-35 C40,-60 50,-10 0,30 Z" fill="{col}"/>')
    return svg("".join(body), bg)

original("hearts-red", "Little Hearts", "Minimal", hearts("#FFE3E3", "#E5383B", 90, 170), "hearts love")
original("hearts-honey", "Honey Hearts", "Shellby Hive", hearts(INK, HONEY, 90, 170), "hearts")

def blobs(bg, cols, seed):
    rnd = random.Random(seed); body = []
    for _ in range(14):
        cx, cy, r = rnd.uniform(100, W-100), rnd.uniform(100, H-100), rnd.uniform(120, 300)
        n = 8; pts = []
        for k in range(n):
            a = k * 6.283 / n; rr = r * rnd.uniform(.7, 1.25)
            pts.append((cx + rr*math.cos(a), cy + rr*math.sin(a)))
        d = f"M{(pts[0][0]+pts[-1][0])/2:.0f},{(pts[0][1]+pts[-1][1])/2:.0f} "
        for k in range(n):
            p, q = pts[k], pts[(k+1) % n]
            d += f"Q{p[0]:.0f},{p[1]:.0f} {(p[0]+q[0])/2:.0f},{(p[1]+q[1])/2:.0f} "
        body.append(f'<path d="{d}Z" fill="{rnd.choice(cols)}"/>')
    return svg("".join(body), bg)

original("blobs-modern", "Modern Shapes", "Abstract", blobs("#F7EDE2", ["#F28482", "#84A59D", "#F6BD60", "#3D405B"], 5), "abstract shapes")
original("blobs-bold", "Bold Shapes", "Abstract", blobs(INK, [HONEY, "#FF5D8F", "#4CC9F0", GROUND], 9), "abstract dark")

def aura(cols, seed):
    rnd = random.Random(seed)
    defs = "<defs><filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='160'/></filter></defs>"
    body = [defs, "<g filter='url(#b)'>"]
    for c in cols:
        body.append(f'<circle cx="{rnd.uniform(0,W):.0f}" cy="{rnd.uniform(0,H):.0f}" r="{rnd.uniform(420,700):.0f}" fill="{c}"/>')
    body.append("</g>")
    return svg("".join(body), cols[0])

original("aura-peach", "Peach Aura", "Abstract", aura(["#FFD6A5", "#FFADAD", "#FDFFB6", "#CAFFBF", "#FFC6FF"], 2), "gradient aura")
original("aura-cosmic", "Cosmic Aura", "Abstract", aura(["#3A0CA3", "#7209B7", "#F72585", "#4361EE", "#4CC9F0"], 4), "gradient aura")
original("aura-honey", "Honey Aura", "Shellby Hive", aura(["#FFF3C4", "#FFC72C", "#FF9F1C", "#FFE08A", "#FFFFFF"], 8), "gradient yellow")

def gingham(bg, col, size):
    body = []
    for x in range(0, W, size * 2):
        body.append(f'<rect x="{x}" y="0" width="{size}" height="{H}" fill="{col}" opacity=".45"/>')
    for y in range(0, H, size * 2):
        body.append(f'<rect x="0" y="{y}" width="{W}" height="{size}" fill="{col}" opacity=".45"/>')
    return svg("".join(body), bg)

original("gingham-red", "Picnic Gingham", "Retro", gingham("#FFFFFF", "#D62828", 75), "plaid red")
original("gingham-honey", "Honey Gingham", "Shellby Hive", gingham("#FFFFFF", "#F2B705", 75), "plaid yellow")

def chevrons(cols, h):
    body = []
    for i, y in enumerate(range(-h, H + h, h)):
        d = f"M0,{y} " + " ".join(f"L{x},{y + (h*0.6 if (x//150) % 2 else 0):.0f}" for x in range(0, W + 151, 150))
        d += f" L{W+150},{y+h} " + " ".join(f"L{x},{y + h + (h*0.6 if (x//150) % 2 else 0):.0f}" for x in range(W + 150, -151, -150)) + " Z"
        body.append(f'<path d="{d}" fill="{cols[i % len(cols)]}"/>')
    return svg("".join(body), cols[0])

original("zigzag-sun", "Sunny Zigzag", "Retro", chevrons(["#FFC72C", "#FFFFFF", "#121212", "#FFFFFF"], 130), "chevron")

def cow(bg, col, seed):
    rnd = random.Random(seed); body = []
    for _ in range(24):
        cx, cy, r = rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(90, 200)
        pts = [(cx + r*rnd.uniform(.6, 1.3)*math.cos(k*.785), cy + r*rnd.uniform(.6, 1.3)*math.sin(k*.785)) for k in range(8)]
        d = f"M{(pts[0][0]+pts[-1][0])/2:.0f},{(pts[0][1]+pts[-1][1])/2:.0f} " + "".join(
            f"Q{p[0]:.0f},{p[1]:.0f} {(p[0]+q[0])/2:.0f},{(p[1]+q[1])/2:.0f} " for p, q in zip(pts, pts[1:] + pts[:1]))
        body.append(f'<path d="{d}Z" fill="{col}"/>')
    return svg("".join(body), bg)

original("cow-classic", "Cow Print", "Abstract", cow("#FFFFFF", INK, 3), "animal print")
original("cow-pink", "Strawberry Cow", "Abstract", cow("#FFE3EC", "#F06292", 6), "animal print pink")

def name_type(bg, fg, word, accent):
    body = []
    for i in range(14):
        y = 260 + i * 175
        col = accent if i % 3 == 1 else fg
        body.append(text(word, W / 2, y, 190, col, 700, ls=-6, extra='opacity="1"'))
    return svg("".join(body), bg)

original("type-hello", "Hello Hello", "Words", name_type(GROUND, INK, "HELLO", "#FF5D8F"), "typography")
original("type-goodvibes", "Good Vibes", "Words", name_type(INK, GROUND, "GOOD VIBES", HONEY), "typography")
original("type-bzz", "Bzz Bzz", "Shellby Hive", name_type(HONEY, INK, "BZZ BZZ", "#FFFFFF"), "typography bee")

# ---------------- Remix overlays (Unsplash+ photos underneath) ----------------
def ov_arch(bg, word, fg, sub=None):
    # Solid card with an arch window; photo shows inside the arch.
    x0, x1, top, bot = 230, 1270, 330, 1950
    r = (x1 - x0) / 2
    hole = f"M{x0},{bot} L{x0},{top + r} A{r},{r} 0 0 1 {x1},{top + r} L{x1},{bot} Z"
    body = [f'<path fill-rule="evenodd" fill="{bg}" d="M0,0 H{W} V{H} H0 Z {hole}"/>',
            f'<path d="{hole}" fill="none" stroke="{fg}" stroke-width="10"/>',
            text(word, W / 2, 2170, 150, fg, 700, ls=-4)]
    if sub: body.append(text(sub, W / 2, 2270, 46, fg, 500, ls=12))
    return svg("".join(body))

def ov_circle(bg, word, fg):
    cx, cy, r = W / 2, 1150, 560
    body = [f'<path fill-rule="evenodd" fill="{bg}" d="M0,0 H{W} V{H} H0 Z M{cx-r},{cy} A{r},{r} 0 1 0 {cx+r},{cy} A{r},{r} 0 1 0 {cx-r},{cy} Z"/>',
            f'<circle cx="{cx}" cy="{cy}" r="{r+28}" fill="none" stroke="{fg}" stroke-width="6" stroke-dasharray="3 22" stroke-linecap="round"/>',
            text(word, W / 2, 2030, 130, fg, 700, ls=-3)]
    return svg("".join(body))

def ov_split(bg, word, fg, bottom=True):
    if bottom:
        body = [f'<rect x="0" y="1720" width="{W}" height="{H-1720}" fill="{bg}"/>',
                f'<rect x="0" y="1700" width="{W}" height="20" fill="{HONEY if bg != HONEY else INK}"/>',
                text(word, W / 2, 2080, 170, fg, 700, ls=-5)]
    else:
        body = [f'<rect x="0" y="0" width="{W}" height="900" fill="{bg}"/>',
                f'<rect x="0" y="900" width="{W}" height="20" fill="{HONEY if bg != HONEY else INK}"/>',
                text(word, W / 2, 760, 190, fg, 700, ls=-5)]
    return svg("".join(body))

def ov_frame(word, fg, card="#FFFFFF"):
    # Instant-photo card: thick border, bigger bottom with caption.
    l, t, r, b = 170, 250, 1330, 1920
    body = [f'<path fill-rule="evenodd" fill="{card}" d="M0,0 H{W} V{H} H0 Z M{l},{t} H{r} V{b} H{l} Z"/>',
            text(word, W / 2, 2160, 120, fg, 700, ls=-2),
            f'<path d="{hexpath(W/2, 2290, 34)}" fill="{HONEY}" stroke="{INK}" stroke-width="6"/>']
    return svg("".join(body))

def ov_hexfade(word, fg, col):
    body = ['<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".25"/>'
            '<stop offset="1" stop-color="#000" stop-opacity=".75"/></linearGradient></defs>',
            f'<rect x="0" y="1200" width="{W}" height="{H-1200}" fill="url(#g)"/>']
    r = 70; dx, dy = r * math.sqrt(3), r * 1.5
    row = 0; y = 1300.0
    while y < H + r:
        x = -r + (dx / 2 if row % 2 else 0)
        op = min(1, max(0, (y - 1300) / 1000))
        while x < W + r:
            body.append(f'<path d="{hexpath(x, y, r*0.92)}" fill="none" stroke="{col}" stroke-width="7" opacity="{op:.2f}"/>')
            x += dx
        y += dy; row += 1
    body.append(text(word, W / 2, 1960, 160, fg, 700, ls=-4))
    return svg("".join(body))

def ov_hexwindow(bg, word, fg):
    cx, cy, r = W / 2, 1150, 620
    hp = hexpath(cx, cy, r, rot=0)
    body = [f'<path fill-rule="evenodd" fill="{bg}" d="M0,0 H{W} V{H} H0 Z {hp}"/>',
            f'<path d="{hexpath(cx, cy, r + 30, rot=0)}" fill="none" stroke="{HONEY}" stroke-width="12"/>',
            text(word, W / 2, 2060, 140, fg, 700, ls=-3)]
    return svg("".join(body))

def ov_lattice(word, col, fg):
    r = 150; dx, dy = r * math.sqrt(3), r * 1.5
    body = []; row = 0; y = -r
    while y < H + r:
        x = -r + (dx / 2 if row % 2 else 0)
        while x < W + r:
            body.append(f'<path d="{hexpath(x, y, r)}" fill="none" stroke="{col}" stroke-width="8"/>')
            x += dx
        y += dy; row += 1
    body.append(f'<rect x="330" y="1880" width="840" height="230" rx="115" fill="{INK}"/>')
    body.append(text(word, W / 2, 2035, 110, fg, 700, ls=8))
    return svg("".join(body))

def ov_sunstripes(word, fg):
    body = []
    for i in range(6):
        y = 1500 + i * 120
        body.append(f'<rect x="0" y="{y}" width="{W}" height="{20 + i*10}" fill="{INK}" opacity=".85"/>')
    body.append(f'<rect x="0" y="2200" width="{W}" height="{H-2200}" fill="{INK}"/>')
    body.append(text(word, W / 2, 2120, 150, fg, 700, ls=-4))
    return svg("".join(body))

remixes = [
    # id, name, category, unsplash id, overlay svg
    ("r-saltwater", "Salt Water", "Ocean", "zOy5lCccdec", ov_arch(GROUND, "SALT WATER", INK, "STAY SALTY")),
    ("r-deepblue", "Deep Blue", "Ocean", "QlHHBvRuJx4", ov_hexfade("DEEP BLUE", "#FFFFFF", HONEY)),
    ("r-blacksand", "Black Sand", "Ocean", "ZLDCbiF5fsU", ov_split(INK, "BLACK SAND", HONEY)),
    ("r-softpetal", "Soft Petal", "Florals", "aKRbYQuadG0", ov_circle("#FCE4EC", "soft petal", INK)),
    ("r-rose", "Rose Card", "Florals", "8Wm4qPbzRo8", ov_frame("ROSE", INK)),
    ("r-bloom", "Bloom", "Florals", "YO4LepL2YBs", ov_arch(HONEY, "BLOOM", INK, "GROW YOUR OWN WAY")),
    ("r-blossom", "Blossom Hive", "Florals", "19jwH_aBMsM", ov_hexwindow(GROUND, "BLOSSOM", INK)),
    ("r-goldenhour", "Golden Hour", "Outdoors", "qggPRO3xysw", ov_sunstripes("GOLDEN HOUR", HONEY)),
    ("r-higher", "Higher", "Outdoors", "9dOePpJZJwE", ov_split(GROUND, "HIGHER", INK, bottom=False)),
    ("r-wildflower", "Wildflower", "Outdoors", "47HCahjT-cc", ov_frame("WILDFLOWER", INK, GROUND)),
    ("r-afterdark", "After Dark", "City", "TNChkQM9aLI", ov_hexfade("AFTER DARK", HONEY, HONEY)),
    ("r-citylights", "City Lights", "City", "Hv_LVOinP6Q", ov_arch(INK, "CITY LIGHTS", HONEY)),
    ("r-goldmarble", "Gold Marble Hive", "Marble", "ES8zuHZ5Oug", ov_lattice("GOLDEN", "#C9A227", HONEY)),
    ("r-stone", "Stone Hive", "Marble", "QwcUJpizCtg", ov_hexwindow(INK, "STONE", GROUND)),
    ("r-palmseason", "Palm Season", "Tropical", "xSbYAuf_ilY", ov_circle("#E8F3E8", "PALM SEASON", "#1B4332")),
    ("r-summer", "Summer", "Tropical", "Gwd2idZ62Vo", ov_split(HONEY, "SUMMER", INK)),
]
rem_manifest = []
for id_, name, cat, uid, content in remixes:
    dest = f"{OUT}/library/overlays/{id_}.png"
    render(id_, content, dest)
    rem_manifest.append({"id": id_, "name": name, "category": cat, "kind": "remix", "unsplash_id": uid,
                         "overlay": f"library/overlays/{id_}.png",
                         "image": f"/library/remix/{id_}.jpg", "thumb": f"/library/remix/{id_}-thumb.jpg"})

json.dump({"width": W, "height": H, "designs": originals + rem_manifest},
          open(f"{OUT}/config/library.json", "w"), indent=1)
print(len(originals), "originals,", len(rem_manifest), "remix overlays")
