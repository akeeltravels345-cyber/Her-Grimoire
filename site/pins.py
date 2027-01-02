#!/usr/bin/env python3
"""Draws one Pinterest pin (1000x1500) per library page and writes the bulk-upload CSV.

  node site/build.mjs     # refreshes site/data/pins-manifest.json
  python3 site/pins.py    # writes site/pins/*.jpg and marketing/pinterest/pins.csv
  node site/build.mjs     # copies the pins into dist so their URLs resolve

Pins link back with utm_source=pinterest so the scoreboard can count them.
"""
import csv, json, os, random, re, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.environ.get('SITE_URL', 'https://joingrimoire.vercel.app')
OUT = os.path.join(HERE, 'pins'); os.makedirs(OUT, exist_ok=True)
CSV_DIR = os.path.join(HERE, '..', 'marketing', 'pinterest'); os.makedirs(CSV_DIR, exist_ok=True)
W, H = 1000, 1500
BG, GOLD, INK, MUTED = (20, 10, 46), (232, 200, 138), (245, 213, 224), (168, 152, 190)
SUP = '/System/Library/Fonts/Supplemental/'
def font(name, size, index=0):
    try: return ImageFont.truetype(SUP + name, size, index=index)
    except Exception: return ImageFont.truetype(SUP + 'Georgia.ttf', size)
SERIF = lambda s: font('Baskerville.ttc', s)
ITALIC = lambda s: font('Baskerville.ttc', s, 2)
SANS = lambda s: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', s)

BOARDS = [('/herbs/', 'Magical Herbs and Their Uses'), ('/crystals/', 'Crystal Meanings'), ('/moon-calendar', 'Moon Calendar 2027'),
          ('/moon-signs/', 'Moon Signs'), ('/moon-sign-today', 'Moon Signs'), ('/moon-phases/', 'Moon Phases and Rituals'),
          ('/full-moon-names', 'Full Moon Names'), ('/wheel-of-the-year', 'Wheel of the Year'), ('/candle-color', 'Candle Magic'),
          ('/planetary', 'Planetary Days and Hours'), ('/workings', 'Spell Correspondences')]
def board(path):
    for k, b in BOARDS:
        if path.startswith(k): return b
    return 'Witchcraft Reference'

def clean(s): return re.sub(r'[^\x20-\x7e\u00c0-\u017f\u2019]', '', re.sub(r'<[^>]+>', '', s)).strip()

def wrap(d, text, f, maxw):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= maxw: cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines

def draw(pin, dest):
    rnd = random.Random(pin['path'])
    im = Image.new('RGB', (W, H), BG)
    glow = Image.new('RGB', (W, H), BG); g = ImageDraw.Draw(glow)
    g.ellipse((150, -250, 850, 450), fill=(58, 32, 104)); g.ellipse((-200, 1100, 500, 1800), fill=(44, 22, 84))
    im = Image.blend(im, glow.filter(ImageFilter.GaussianBlur(160)), 0.9)
    d = ImageDraw.Draw(im)
    for _ in range(90):
        x, y, r = rnd.randrange(W), rnd.randrange(H), rnd.choice([1, 1, 1, 2])
        c = rnd.randrange(90, 200); d.ellipse((x, y, x + r, y + r), fill=(c, c - 10, c + 30))
    d.rounded_rectangle((44, 44, W - 44, H - 44), radius=26, outline=(120, 100, 90), width=2)
    # crescent
    cx, cy, R = W // 2, 250, 62
    d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=GOLD); d.ellipse((cx - R + 30, cy - R - 8, cx + R + 30, cy + R - 8), fill=(40, 22, 76))
    y = 380
    eb = clean(pin['eyebrow']).upper(); f = SANS(26)
    tw = d.textlength(eb, font=f) + 6 * (len(eb) - 1)
    x = (W - tw) / 2
    for ch in eb: d.text((x, y), ch, font=f, fill=MUTED); x += d.textlength(ch, font=f) + 6
    y += 90
    title = clean(pin['h1'])
    size = 92
    while size > 54:
        f = SERIF(size); lines = wrap(d, title, f, W - 180)
        if len(lines) <= 5: break
        size -= 6
    for ln in lines:
        d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=INK); y += int(size * 1.16)
    y += 30; d.line((W / 2 - 60, y, W / 2 + 60, y), fill=GOLD, width=2); y += 50
    f = ITALIC(40); lede = clean(pin['lede']); ls = wrap(d, lede, f, W - 220)
    room = max(2, min(7, (H - 300 - y) // 54))
    if len(ls) > room:
        ls = ls[:room]; ls[-1] = ls[-1].rstrip(' ,.;:') + '...'
    for ln in ls:
        d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=(222, 196, 214)); y += 54
    f = SERIF(46); t = 'Grimoire'; d.text(((W - d.textlength(t, font=f)) / 2, H - 210), t, font=f, fill=GOLD)
    f = SANS(24); t = SITE.replace('https://', '') ; d.text(((W - d.textlength(t, font=f)) / 2, H - 140), t, font=f, fill=MUTED)
    im.save(dest, 'JPEG', quality=88, optimize=True)

pins = json.load(open(os.path.join(HERE, 'data', 'pins-manifest.json')))
rows = []
for p in pins:
    slug = p['path'].strip('/').replace('/', '--') or 'home'
    draw(p, os.path.join(OUT, slug + '.jpg'))
    kw = ', '.join(dict.fromkeys(['witchcraft', 'witch tips', 'book of shadows', board(p['path']).lower(), clean(p['h1']).split(':')[0].lower()]))
    rows.append({'Title': clean(p['title'])[:100], 'Media URL': f'{SITE}/pins/{slug}.jpg', 'Pinterest board': board(p['path']),
                 'Description': clean(p['desc'])[:480], 'Link': f"{SITE}{p['path']}?utm_source=pinterest&utm_medium=pin", 'Keywords': kw})
with open(os.path.join(CSV_DIR, 'pins.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print(len(rows), 'pins')
