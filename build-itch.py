"""Crea lo zip per itch.io: il gioco con index.html nella radice.

Uso:  python build-itch.py
Esce: itch/lo-sguardo-itch.zip  (da caricare su itch.io come gioco HTML)
"""
import io
import os
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, 'itch')
OUT = os.path.join(OUT_DIR, 'lo-sguardo-itch.zip')

# file del gioco (sguardo.html diventa index.html)
FILES = [
    'style.css', 'sguardo.css',
    'ascii-engine.js', 'scenes.js', 'synth-audio.js', 'eye-expressive.js', 'export-tools.js', 'game-music.js',
    'sguardo-lang.js', 'sguardo-frasi.js', 'classifica-config.js', 'sguardo.js', 'trailer-director.js',
    # servono all'export dello sfondo animato (Wallpaper Engine)
    'wallpaper.html', 'wallpaper.js',
]

os.makedirs(OUT_DIR, exist_ok=True)
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    html = io.open(os.path.join(ROOT, 'sguardo.html'), encoding='utf-8').read()
    z.writestr('index.html', html)
    for f in FILES:
        z.write(os.path.join(ROOT, f), f)
    # il link al trailer funziona anche su itch
    z.writestr('trailer.html', '<!DOCTYPE html><meta charset="utf-8"><script>location.replace("index.html?trailer")</script>')

size = os.path.getsize(OUT)
print('ok:', OUT, f'({size // 1024} KB,', len(FILES) + 2, 'file)')
