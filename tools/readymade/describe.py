# Gives every ready-made design its own search-friendly description for Google Shopping and the /case pages.
#   python3 tools/readymade/describe.py [--all]
# For each design in config/readymade.json without "about" (or every design with --all) it:
#   - reads the main colors from its public preview (public/readymade/<id>.jpg) -> "colors": ["navy", "red", ...]
#   - writes "about": 2-3 sentences with the colors, the theme's search words, the style and who it suits.
#   - writes "pattern": the theme keyword used in the title (feed attribute g:pattern).
#   - writes "seo_title": keyword-first Google Shopping title, e.g. "Navy Peacock Feather Phone Case for iPhone, Samsung Galaxy & Pixel – Royal Peacock Navy".
# lib/merchant.js puts "about" first in the description and adds the shared fit/price/shipping lines after it.
# New category? Add it to THEMES and TITLE_KW below (otherwise generic wording is used).
import json, os, re, sys, hashlib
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
 'Unicorns': ('unicorn pattern', 'magical, sweet and sparkly', 'a dreamy gift for unicorn lovers, girls and teens'),
 'Rainbows': ('boho rainbow pattern', 'soft, earthy and cheerful', 'a sweet gift for boho lovers, new moms and anyone who needs a little sunshine'),
 'Owls': ('owl pattern', 'wise, woodland and cozy', 'a charming gift for owl lovers, teachers and nature fans'),
 'Sharks': ('shark pattern', 'bold, fun and oceanic', 'a cool gift for shark fans, divers, kids and Shark Week lovers'),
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

# Google Shopping title: the words people search come first, the design name last.
#   "<Color> <Theme keyword> Phone Case for iPhone, Samsung Galaxy & Pixel – <Design name>"
TITLE_KW = {
 'Animal Print': 'Animal Print', 'Art Deco': 'Art Deco', 'Autumn': 'Fall Leaves', 'Baseball': 'Baseball', 'Bees & Honey': 'Bee & Honeycomb',
 'Blossom & Koi': 'Cherry Blossom Koi Fish', 'Boating': 'Nautical Boat', 'Bunnies': 'Bunny', 'Butterflies': 'Butterfly', 'Camo': 'Camo',
 'Camping': 'Camping Mountain', 'Cats': 'Cat', 'Celestial': 'Celestial Moon & Stars', 'Cherries': 'Cherry', 'Chinoiserie': 'Chinoiserie Floral',
 'Coquette': 'Coquette Bow', 'Cottagecore': 'Cottagecore', 'Cow Print': 'Cow Print', 'Cowboy': 'Cowboy Western', 'Cozy Cafe': 'Coffee',
 'Cute Animals': 'Cute Animal', 'Day of the Dead': 'Day of the Dead Sugar Skull', 'Desert & Cactus': 'Cactus Desert', 'Dinosaurs': 'Dinosaur',
 'Disco & Y2K': 'Retro Y2K Disco', 'Dogs': 'Dog', 'Dragonflies': 'Dragonfly', 'Easter': 'Easter', 'Evil Eye': 'Evil Eye', 'Fishing': 'Fishing',
 'Florals': 'Floral', 'Folk Art': 'Mexican Folk Art', 'Foodie': 'Food', 'Fourth of July': '4th of July Patriotic', 'Gingham': 'Gingham Plaid',
 'Golf': 'Golf', 'Halloween': 'Halloween', 'Holiday': 'Christmas', 'Japanese Waves': 'Japanese Wave', 'Lavender & Wisteria': 'Lavender Floral',
 'Lemons': 'Lemon', 'Lunar New Year': 'Lunar New Year', 'Mandala': 'Mandala Boho', 'Marble': 'Marble', 'Mardi Gras': 'Mardi Gras',
 'Mermaid': 'Mermaid', 'Mid-Century': 'Mid Century Modern', 'Modern': 'Modern Abstract', 'Ocean & Beach': 'Ocean Beach', 'Paisley': 'Paisley Bandana',
 'Peacock Feathers': 'Peacock Feather', 'Penguins': 'Penguin', 'Polka Dots': 'Polka Dot', 'Retro': 'Retro Groovy', 'Roses': 'Rose Floral',
 'Safari': 'Safari Animal', 'Space': 'Outer Space', "St. Patrick's": "St. Patrick's Day Shamrock", 'Strawberry': 'Strawberry', 'Summer': 'Summer',
 'Sweet': 'Sweet Treats', 'Tie-Dye': 'Tie Dye', 'Tile': 'Talavera Tile', 'Tropical': 'Tropical Palm Leaf', "Valentine's": "Valentine's Day",
 'Vintage Botanical': 'Vintage Botanical', 'Western': 'Western Cowgirl', 'Wildflowers': 'Wildflower',
 'Unicorns': 'Unicorn', 'Rainbows': 'Boho Rainbow', 'Owls': 'Owl', 'Sharks': 'Shark',
}
# A more exact word from the design's own name wins over the category keyword (e.g. "Pink Pastel Leopard" -> Leopard Print).
NAME_KW = [('leopard', 'Leopard Print'), ('cheetah', 'Cheetah Print'), ('zebra', 'Zebra Print'), ('tiger', 'Tiger Stripe'),
           ('giraffe', 'Giraffe Print'), ('snake', 'Snakeskin'), ('carousel', 'Carousel Horse'), ('axolotl', 'Axolotl'),
           ('sunflower', 'Sunflower'), ('daisy', 'Daisy'), ('daisies', 'Daisy'), ('mushroom', 'Mushroom'), ('frog', 'Frog'),
           ('flamingo', 'Flamingo'), ('capybara', 'Capybara'), ('pumpkin', 'Pumpkin'), ('acorn', 'Acorn'), ('cherry', 'Cherry'),
           ('strawberr', 'Strawberry'), ('lemon', 'Lemon'), ('whale', 'Whale'), ('shark', 'Shark'), ('turtle', 'Sea Turtle'),
           ('sushi', 'Sushi'), ('taco', 'Taco'), ('donut', 'Donut'), ('heart', 'Heart'), ('star', 'Star'), ('checker', 'Checkered'),
           ('stripe', 'Striped'), ('plaid', 'Plaid'), ('toile', 'Toile'), ('sloth', 'Sloth'),
           ('palm', 'Palm Tree'), ('croissant', 'Coffee & Croissant'), ('latte', 'Latte')]
NEUTRAL = {'white', 'cream', 'beige', 'light gray', 'gray', 'charcoal', 'tan'}
NAME_COLORS = ['sage green', 'sky blue', 'hot pink', 'black', 'white', 'pink', 'blush', 'red', 'navy', 'blue', 'green', 'sage', 'mint',
               'teal', 'purple', 'lavender', 'lilac', 'yellow', 'gold', 'golden', 'orange', 'coral', 'peach', 'brown', 'cream',
               'burgundy', 'plum', 'rust', 'olive', 'turquoise', 'aqua', 'silver', 'emerald', 'ruby', 'ivory', 'mustard']
NO_COLOR_LEAD = {'Fourth of July', 'Lunar New Year', 'Halloween', 'Holiday', "Valentine's", "St. Patrick's", 'Mardi Gras', 'Easter',
                 'Day of the Dead', 'Folk Art', 'Chinoiserie', 'Tie-Dye', 'Disco & Y2K', 'Camo'}

def title(d):
    kw = TITLE_KW.get(d['category'], d['category'])
    low = d['name'].lower()
    for word, k in NAME_KW:
        if re.search(r'\b' + word, low) and k.lower() not in kw.lower():
            # keep the category word when it adds meaning ("Valentine's Day Heart", "Christmas Star")
            kw = k if d['category'] in ('Animal Print', 'Cute Animals', 'Florals', 'Modern', 'Retro', 'Sweet', 'Foodie', 'Summer', 'Tropical') else f'{kw} {k}'
            break
    # Lead color: a color word in the design's own name first (it was named by eye); otherwise the detected
    # main color, but only if it is the dominant one and the theme isn't a holiday (whose colors are a given).
    color = next((c for c in NAME_COLORS if re.search(r'\b' + c + r'\b', low)), None)
    if not color and d['category'] not in NO_COLOR_LEAD:
        cols = d.get('colors', [])
        if cols and cols[0] not in NEUTRAL:
            color = cols[0]
    lead = ''
    if color and color.split()[-1] not in kw.lower():
        lead = ' '.join(w.capitalize() for w in color.split()) + ' '
    d['pattern'] = kw  # Merchant Center "pattern" attribute (e.g. "Leopard Print", "Peacock Feather")
    return f"{lead}{kw} Phone Case for iPhone, Samsung Galaxy & Pixel – {d['name']}"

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
        d['seo_title'] = title(d)
        n += 1
    json.dump(cfg, open(CFG, 'w'), indent=1)
    print(n, 'designs described')

if __name__ == '__main__':
    main()
