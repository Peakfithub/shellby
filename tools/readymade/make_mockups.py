# Makes the product photo Google Shopping and the design pages use: the pattern on a phone-case shape,
# 1000x1000 on a light background.  python3 make_mockups.py <repo-dir>   (skips designs that already have one)
# Writes <repo>/public/readymade/mock/<id>.jpg (public; built from the public preview, never from print tiles).
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter

repo = sys.argv[1]
cfg = json.load(open(os.path.join(repo, 'config', 'readymade.json')))
out = os.path.join(repo, 'public', 'readymade', 'mock'); os.makedirs(out, exist_ok=True)
S = 2  # draw at 2x, then downsample for smooth edges
W = H = 1000 * S
CW, CH, R = 470 * S, 900 * S, 78 * S
x0, y0 = (W - CW) // 2, (H - CH) // 2
made = 0
for d in cfg['designs']:
    dst = os.path.join(out, d['id'] + '.jpg')
    src = os.path.join(repo, 'public', d['preview'].lstrip('/'))
    if os.path.exists(dst) or not os.path.exists(src):
        continue
    bg = Image.new('RGB', (W, H), (245, 244, 239))
    # soft shadow
    sh = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle((x0 + 14 * S, y0 + 22 * S, x0 + CW + 14 * S, y0 + CH + 22 * S), R, fill=110)
    sh = sh.filter(ImageFilter.GaussianBlur(26 * S))
    bg.paste((60, 58, 50), (0, 0), sh)
    # pattern clipped to the case shape
    pv = Image.open(src).convert('RGB')
    t = pv.resize((CW, round(pv.height * CW / pv.width)), Image.LANCZOS)
    fill = Image.new('RGB', (CW, CH))
    y = 0
    while y < CH:
        fill.paste(t, (0, y)); y += t.height
    mask = Image.new('L', (CW, CH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, CW - 1, CH - 1), R, fill=255)
    bg.paste(fill, (x0, y0), mask)
    dr = ImageDraw.Draw(bg)
    dr.rounded_rectangle((x0, y0, x0 + CW - 1, y0 + CH - 1), R, outline=(30, 30, 28), width=5 * S)
    # camera bump with three lenses
    bx, by, bs = x0 + 34 * S, y0 + 34 * S, 170 * S
    dr.rounded_rectangle((bx, by, bx + bs, by + bs), 42 * S, fill=(28, 28, 30), outline=(70, 70, 72), width=3 * S)
    for cx, cy in ((bx + 52 * S, by + 52 * S), (bx + 52 * S, by + 120 * S), (bx + 120 * S, by + 86 * S)):
        r = 30 * S
        dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(12, 12, 14), outline=(95, 95, 100), width=4 * S)
        r2 = 12 * S
        dr.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), fill=(40, 48, 70))
    bg.resize((1000, 1000), Image.LANCZOS).save(dst, quality=86)
    made += 1
print('mockups made', made)
