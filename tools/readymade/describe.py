# Gives every ready-made design its own search-friendly description for Google Shopping and the /case pages.
#   python3 tools/readymade/describe.py [--all]
# For each design in config/readymade.json without "about" (or every design with --all) it:
#   - reads the main colors from its public preview (public/readymade/<id>.jpg) -> "colors": ["navy", "red", ...]
#   - writes "about": 2-3 sentences with the colors, the theme's search words, the style and who it suits.
# lib/merchant.js puts "about" first in the description and adds the shared fit/price/shipping lines after it.
# New category? Add it to THEMES below (otherwise a generic line is used).
import json, os, sys, hashlib
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CFG = os.path.join(REPO, 'config', 'readymade.json')

# category: (search words used in the sentence, style words, who it suits / gift line)
THEMES = {
 'Animal Print': ('animal print pattern', 'bold, trendy and a little wild', 'a fun pick for anyone who loves leopard, zebra or tiger print'),
 'Art Deco': ('art deco geometric pattern', 'elegant 1920s glam with clean lines', 'a classy gift for lovers of vintage design'),
 'Autumn': ('autumn leaves fall pattern', 'warm and cozy for sweater weather', 'a great fall phone case for pumpkin spice season and Thanksgiving'),
 'Baseball': ('baseball pattern', 'sporty with a classic ballpark feel', 'a fun gift for baseball fans, players and team moms'),
 'Bees & Honey': ('bee and honeycomb pattern', 'sweet, sunny and cottage inspired', 'a cute gift for bee lovers and gardeners'),
 'Blossom & Koi': ('cherry blossom and koi fish pattern', 'calm, Japanese-inspired and graceful', 'a lovely gift for fans of Asian art and nature'),
 'Boating': ('nautical boating pattern', 'breezy coastal style', 'a perfect gift for boat owners, sailors and lake lovers'),
 'Bunnies': ('bunny rabbit pattern', 'soft, sweet and playful', 'an adorable gift for bunny lovers and Easter'),
 'Butterflies': ('butterfly pattern', 'light, airy and pretty', 'a sweet gift for butterfly and nature lovers'),
 'Camo': ('camo camouflage pattern', 'rugged outdoor style', 'a solid pick for hunters, outdoorsmen and camo fans'),
 'Camping': ('camping and mountains pattern', 'outdoorsy with adventure vibes', 'a great gift for campers, hikers and road trippers'),
 'Cats': ('cat pattern', 'cute and full of personality', 'a purr-fect gift for cat moms, cat dads and kitten lovers'),
 'Celestial': ('celestial moon and stars pattern', 'dreamy, mystical and magical', 'a lovely gift for astrology fans and night-sky dreamers'),
 'Cherries': ('cherry pattern', 'sweet retro style', 'a cute gift for anyone who loves fruity, vintage-inspired prints'),
 'Chinoiserie': ('blue and white chinoiserie floral pattern', 'timeless porcelain-inspired elegance', 'a chic gift for grandmillennial and classic decor lovers'),
 'Coquette': ('coquette bow pattern', 'girly, soft and romantic', 'a sweet gift for anyone who loves bows, pink and pretty details'),
 'Cottagecore': ('cottagecore pattern', 'whimsical countryside charm', 'a cozy gift for cottagecore and vintage lovers'),
 'Cow Print': ('cow print pattern', 'western and farmhouse cute', 'a fun gift for cowgirls, country girls and cow lovers'),
 'Cowboy': ('cowboy western pattern', 'rodeo-ready country style', 'a great gift for cowboys, cowgirls and country music fans'),
 'Cozy Cafe': ('coffee and cafe pattern', 'cozy and caffeinated', 'a perfect gift for coffee lovers and baristas'),
 'Cute Animals': ('cute animal pattern', 'playful and kawaii', 'a happy gift for animal lovers of any age'),
 'Day of the Dead': ('Day of the Dead sugar skull pattern', 'colorful Mexican folk style', 'a festive pick for Dia de los Muertos and Halloween'),
 'Desert & Cactus': ('cactus and desert pattern', 'sunny southwestern boho', 'a fun gift for plant lovers and desert dwellers'),
 'Dinosaurs': ('dinosaur pattern', 'playful prehistoric fun', 'a cool gift for dino fans, kids and teens'),
 'Disco & Y2K': ('disco and Y2K retro pattern', 'groovy, nostalgic and fun', 'a fun gift for party lovers and retro fans'),
 'Dogs': ('dog pattern', 'cute and full of puppy love', 'a perfect gift for dog moms, dog dads and puppy lovers'),
 'Dragonflies': ('dragonfly pattern', 'delicate, nature-inspired and calm', 'a pretty gift for dragonfly and garden lovers'),
 'Easter': ('Easter pattern', 'pastel spring cheer', 'a sweet pick for Easter baskets and spring'),
 'Evil Eye': ('evil eye pattern', 'protective, boho and on trend', 'a meaningful gift for good luck and good vibes'),
 'Fishing': ('fishing pattern', 'outdoorsy lake and river style', 'a great gift for fishermen, anglers and dads who love to fish'),
 'Florals': ('floral pattern', 'fresh, feminine and pretty', 'a lovely gift for flower lovers, moms and gardeners'),
 'Folk Art': ('Mexican folk art pattern', 'vibrant Otomi and Talavera inspired color', 'a bright gift for lovers of colorful, handmade-look designs'),
 'Foodie': ('food pattern', 'fun and delicious', 'a tasty gift for foodies and home cooks'),
 'Fourth of July': ('Fourth of July patriotic pattern', 'red, white and blue spirit', 'a fun pick for summer cookouts and America fans'),
 'Gingham': ('gingham plaid pattern', 'classic picnic-check charm', 'a timeless gift for preppy and country styles'),
 'Golf': ('golf pattern', 'sporty country-club style', 'a great gift for golfers, golf dads and weekend players'),
 'Halloween': ('Halloween pattern', 'spooky-cute seasonal fun', 'a fun pick for spooky season and Halloween lovers'),
 'Holiday': ('Christmas holiday pattern', 'festive and merry', 'a cheerful Christmas gift and stocking stuffer'),
 'Japanese Waves': ('Japanese wave pattern', 'classic ukiyo-e inspired style', 'a great gift for surfers, ocean lovers and Japanese art fans'),
 'Lavender & Wisteria': ('lavender and wisteria floral pattern', 'soft purple and romantic', 'a pretty gift for lovers of purple flowers'),
 'Lemons': ('lemon pattern', 'bright, zesty and Mediterranean', 'a sunny gift for summer lovers'),
 'Lunar New Year': ('Lunar New Year pattern', 'festive red and gold good fortune', 'a lucky gift for Chinese New Year'),
 'Mandala': ('mandala pattern', 'intricate, boho and calming', 'a peaceful gift for yoga and boho lovers'),
 'Marble': ('marble pattern', 'sleek, luxe and minimal', 'a chic gift for fans of clean, elegant style'),
 'Mardi Gras': ('Mardi Gras pattern', 'purple, green and gold party style', 'a festive pick for carnival season and New Orleans fans'),
 'Mermaid': ('mermaid pattern', 'magical, shimmering and oceanic', 'a dreamy gift for mermaid and beach lovers'),
 'Mid-Century': ('mid-century modern pattern', 'retro 1950s and 60s style', 'a stylish gift for vintage and modernist fans'),
 'Modern': ('modern abstract pattern', 'clean, contemporary and artsy', 'a stylish gift for minimalists and design lovers'),
 'Ocean & Beach': ('ocean and beach pattern', 'breezy coastal summer style', 'a great gift for beach lovers and vacationers'),
 'Paisley': ('paisley bandana pattern', 'boho western classic', 'a cool gift for boho and country styles'),
 'Peacock Feathers': ('peacock feather pattern', 'rich, jewel-toned and elegant', 'a striking gift for lovers of bold, luxurious prints'),
 'Penguins': ('penguin pattern', 'cute and wintry', 'an adorable gift for penguin lovers'),
 'Polka Dots': ('polka dot pattern', 'playful, retro and simple', 'a cheerful gift for fans of classic prints'),
 'Retro': ('retro vintage pattern', 'groovy 70s-inspired style', 'a fun gift for vintage and retro fans'),
 'Roses': ('rose floral pattern', 'romantic and classic', 'a lovely gift for her, for Valentine\'s Day or Mother\'s Day'),
 'Safari': ('safari jungle animal pattern', 'wild and adventurous', 'a fun gift for animal and travel lovers'),
 'Space': ('outer space and galaxy pattern', 'out-of-this-world fun', 'a cool gift for astronauts at heart and space fans'),
 "St. Patrick's": ("St. Patrick's Day shamrock pattern", 'lucky green Irish style', "a fun pick for St. Patrick's Day"),
 'Strawberry': ('strawberry pattern', 'sweet, fruity and cute', 'a sweet gift for strawberry lovers'),
 'Summer': ('summer pattern', 'bright, sunny and fun', 'a cheerful pick for summer vacation'),
 'Sweet': ('sweet treats pattern', 'sugary, colorful and cute', 'a fun gift for dessert lovers'),
 'Tie-Dye': ('tie-dye pattern', 'colorful hippie vibes', 'a fun gift for festival and boho fans'),
 'Tile': ('Spanish and Talavera tile pattern', 'Mediterranean and Mexican tile style', 'a stylish gift for lovers of colorful tiles'),
 'Tropical': ('tropical leaf and palm pattern', 'lush island vacation vibes', 'a great gift for beach and plant lovers'),
 "Valentine's": ("Valentine's Day pattern", 'sweet, romantic and full of love', "a cute Valentine's Day gift for her, him or your bestie"),
 'Vintage Botanical': ('vintage botanical pattern', 'classic garden illustration style', 'an elegant gift for plant and gardening lovers'),
 'Western': ('western pattern', 'country cowgirl style', 'a great gift for country girls and rodeo fans'),
 'Wildflowers': ('wildflower floral pattern', 'free-spirited meadow charm', 'a pretty gift for nature and flower lovers'),
}

COLORS = {
 'black': (20, 20, 22), 'charcoal': (60, 60, 64), 'gray': (128, 128, 128), 'light gray': (192, 192, 196), 'white': (248, 248, 246),
 'cream': (242, 232, 210), 'beige': (220, 200, 170), 'tan': (195, 160, 115), 'brown': (120, 75, 40), 'chocolate brown': (75, 45, 30),
 'red': (205, 35, 40), 'burgundy': (120, 25, 45), 'coral': (245, 120, 100), 'orange': (240, 135, 30), 'rust': (175, 80, 40),
 'mustard': (210, 170, 50), 'yellow': (248, 215, 60), 'gold': (200, 160, 70), 'olive': (120, 120, 55), 'green': (60, 150, 70),
 'sage green': (160, 180, 145), 'mint': (175, 225, 200), 'forest green': (35, 80, 50), 'teal': (30, 130, 130), 'turquoise': (60, 200, 200),
 'sky blue': (150, 200, 235), 'dusty blue': (105, 145, 170), 'slate blue': (70, 95, 125), 'dusty rose': (200, 140, 150), 'mauve': (160, 120, 150), 'blue': (50, 100, 200), 'navy': (25, 35, 75), 'lavender': (190, 170, 225), 'purple': (120, 60, 160),
 'pink': (240, 150, 180), 'blush pink': (245, 205, 205), 'hot pink': (230, 50, 130), 'peach': (250, 200, 160),
}

# Colors in one family count once (no "white, cream and beige"); colorful accents get extra weight
# so a bright print on a dark or light background is not described only by its background.
FAMILY = {'white': 'light', 'cream': 'light', 'beige': 'light', 'light gray': 'light', 'black': 'dark', 'charcoal': 'dark',
          'gray': 'gray', 'tan': 'brown', 'brown': 'brown', 'chocolate brown': 'brown', 'pink': 'pink', 'blush pink': 'pink',
          'hot pink': 'pink', 'blue': 'blue', 'sky blue': 'blue', 'dusty blue': 'blue', 'slate blue': 'navy', 'dusty rose': 'pink', 'mauve': 'purple', 'navy': 'navy', 'green': 'green', 'forest green': 'green',
          'sage green': 'sage', 'mint': 'mint', 'olive': 'olive', 'teal': 'teal', 'turquoise': 'teal', 'yellow': 'yellow',
          'mustard': 'yellow', 'gold': 'yellow', 'red': 'red', 'burgundy': 'red', 'coral': 'orange', 'orange': 'orange',
          'rust': 'orange', 'peach': 'orange', 'lavender': 'purple', 'purple': 'purple'}

def color_names(path, top=3):
    im = Image.open(path).convert('RGB').resize((120, 240), Image.NEAREST)
    q = im.quantize(colors=12, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    total = 120 * 240
    fam = {}
    for c, i in q.getcolors():
        rgb = tuple(pal[i * 3:i * 3 + 3])
        name = min(COLORS, key=lambda n: sum((x - y) ** 2 for x, y in zip(rgb, COLORS[n])))
        mx, mn = max(rgb), min(rgb)
        sat = (mx - mn) / mx if mx else 0
        share = c / total
        e = fam.setdefault(FAMILY.get(name, name), {'share': 0, 'score': 0, 'names': {}})
        e['share'] += share
        e['score'] += share * (1 + 2.5 * sat)
        e['names'][name] = e['names'].get(name, 0) + share
    best = lambda e: max(e['names'], key=e['names'].get)
    picks = sorted(((e['score'], best(e)) for e in fam.values() if e['share'] >= 0.025), reverse=True)
    return [n for _, n in picks[:top]] or [best(max(fam.values(), key=lambda e: e['share']))]

def an(word):
    return ('an ' if word[0].lower() in 'aeiou' else 'a ') + word

def join(words):
    return words[0] if len(words) == 1 else ', '.join(words[:-1]) + ' and ' + words[-1]

def about(d):
    kw, style, who = THEMES.get(d['category'], (d['category'].lower() + ' pattern', 'eye-catching and unique', 'a fun gift for someone special'))
    cols = join(d['colors'])
    v = int(hashlib.md5(d['id'].encode()).hexdigest(), 16) % 4
    n = d['name']
    cap = lambda t: t[0].upper() + t[1:]
    if v == 0:
        s = f"{n} is {an(kw)} phone case in {cols}: {style}. It makes {who}."
    elif v == 1:
        s = f"Show off your style with {n}, {an(cols)} {kw} phone case. {cap(style)}, it's {who}."
    elif v == 2:
        s = f"{n} wraps your phone in {an(cols)} {kw}: {style}. It's {who}."
    else:
        s = f"Meet {n}: {an(kw)} phone case with {cols} tones, {style}. {cap(who)}."
    return s.replace('  ', ' ')

def main():
    redo = '--all' in sys.argv
    cfg = json.load(open(CFG))
    n = 0
    for d in cfg['designs']:
        if d.get('about') and not redo:
            continue
        pv = os.path.join(REPO, 'public', d['preview'].lstrip('/'))
        if not os.path.exists(pv):
            continue
        d['colors'] = color_names(pv)
        d['about'] = about(d)
        n += 1
    json.dump(cfg, open(CFG, 'w'), indent=1)
    print(n, 'designs described')

if __name__ == '__main__':
    main()
