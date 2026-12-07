"""Scatta copertina, logo e screenshot del gioco con Chrome senza finestra.

Serve il gioco in locale (python -m http.server 8765 nella cartella del gioco).
Uso:  python scatta-immagini.py
Esce: la cartella immagini/ (inglese e italiano)
"""
import os
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'immagini')
PROFILE = os.path.join(os.environ.get('TEMP', ROOT), 'sguardo-scatti-profilo')
BASE = 'http://localhost:8765/sguardo.html?trailer&shot={shot}&lang={lang}'
CHROME = next(p for p in [
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
] if os.path.exists(p))

# nome, scena, larghezza, altezza, scala, tempo (ms), sfondo trasparente
SHOTS = [
    ('copertina-630x500', 'cover', 630, 500, 2, 5000, False),
    ('banner-1920x480', 'banner', 1920, 480, 1, 5000, False),
    ('youtube-banner-2560x1440', 'banner', 2560, 1440, 1, 5000, False),
    ('icona-512', 'icon', 512, 512, 1, 4500, False),
    ('youtube-miniatura-1280x720', 'thumb', 1280, 720, 1, 5000, False),
    ('logo-trasparente', 'logo', 1600, 400, 1, 2500, True),
    ('screen-1-catena', 'chain', 1920, 1080, 1, 5200, False),
    ('screen-2-paura', 'fear', 1920, 1080, 1, 5600, False),
    ('screen-3-colpo', 'hit', 1920, 1080, 1, 3300, False),
    ('screen-4-ottico', 'shop', 1920, 1080, 1, 4000, False),
    ('screen-5-occhio-speciale', 'boss', 1920, 1080, 1, 4800, False),
    ('screen-6-pianto', 'cry', 1920, 1080, 1, 4800, False),
]

def key_out_background(path):
    """Logo: il fondo scuro diventa trasparente, resta solo il ciano (con il suo alone)."""
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            a = max(0, min(255, int((max(g, b) - 14) * 1.25)))
            if a == 0:
                px[x, y] = (0, 0, 0, 0)
            else:
                k = 255 / a
                px[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), a)
    # ritaglio ai bordi del logo, con un po' di margine
    box = im.getbbox()
    if box:
        m = 24
        im = im.crop((max(0, box[0] - m), max(0, box[1] - m), min(w, box[2] + m), min(h, box[3] + m)))
    im.save(path)


def make_small_icons(path):
    """Icona: un po' piu' di contrasto, poi le versioni piccole (98 e 256)."""
    from PIL import Image, ImageEnhance
    im = Image.open(path).convert('RGB')
    im = ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(1.25)).enhance(1.15)
    im.save(path)
    for n in (256, 98):
        im.resize((n, n), Image.LANCZOS).save(path.replace('-512', '-%d' % n))


for lang in ('en', 'it'):
    os.makedirs(os.path.join(OUT, lang), exist_ok=True)
    for name, shot, w, h, scale, ms, transparent in SHOTS:
        path = os.path.join(OUT, lang, name + '.png')
        args = [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
                f'--user-data-dir={PROFILE}', f'--window-size={w},{h}', f'--force-device-scale-factor={scale}',
                f'--virtual-time-budget={ms}', f'--screenshot={path}']
        if transparent:
            args.append('--default-background-color=00000000')
        args.append(BASE.format(shot=shot, lang=lang))
        subprocess.run(args, capture_output=True, timeout=120)
        if transparent and os.path.exists(path):
            key_out_background(path)
        if shot == 'icon' and os.path.exists(path):
            make_small_icons(path)
        print(('ok  ' if os.path.exists(path) else 'NO  ') + os.path.relpath(path, ROOT))
