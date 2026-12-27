# -*- coding: utf-8 -*-
# gen_v41_assets.py : convertit les 8 images envoyees par Valt (6 onglets + loupe + fleche retour) en PNG RGBA
# prets pour le menu, et genere les copies a nom hache pour l'APK (meme regle que les images de la base :
# assets/taleFiles/<sha256(cle)[:16]>.png).
#  - source  : ../.cloud-attachments/*.jpg (copies JPEG 306x123 pour les onglets, 78x81 pour les icones)
#  - sortie 1: assets/vb41/<nom>.png        (PNG propres, fond transparent, noms lisibles)
#  - sortie 2: v41_assets/<hash>.png        (copies pour l'APK sous assets/taleFiles/)
#  - sortie 3: v41_assets/keys.json         (cle -> hash 16 hex, lu par make_patch_v41.py)
import hashlib
import json
import os
import shutil
from collections import deque

from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", ".cloud-attachments")
OUT_CLEAN = os.path.join(HERE, "assets", "vb41")
OUT_APK = os.path.join(HERE, "v41_assets")

# image envoyee -> (cle TaleAssets, nom de fichier propre, variante active a generer)
MAP = [
    ("214d3f6d109e4d32027edc7a73b886ceda8b6ae1d2238a1f678363531e4a4f72.jpg", "vb41_tab_all", "tab_all.png", "vb41_tab_all_on"),
    ("5db6680321007b7f9d68e5196abe9f3714be240668d39b9acb9addc251d802bc.jpg", "vb41_tab_combat", "tab_combat.png", "vb41_tab_combat_on"),
    ("b06b2534f094ac6de8ccbbb838b160c6b679efaadbe12bc7084a7bb0f27d4618.jpg", "vb41_tab_battle", "tab_battle.png", "vb41_tab_battle_on"),
    ("10a68acfe1f992c42ff0c025b5511bf559a89e915b9f0f3133b2061bd95c8817.jpg", "vb41_tab_visual", "tab_visual.png", "vb41_tab_visual_on"),
    ("cede8390eb0c628149e37097cafcd4c28df7309c9b2ef6d9e3cc56732fb63019.jpg", "vb41_tab_lobby", "tab_lobby.png", "vb41_tab_lobby_on"),
    ("e761f313c299818ad62989f1a91baeefebf11d149d65e625d2fcd9c89d04d4dd.jpg", "vb41_tab_misc", "tab_misc.png", "vb41_tab_misc_on"),
    ("6ac29abcb57b0a88be4f0f4d247ad346f00ba5a970c7938ace5828843365366d.jpg", "vb41_back", "back.png", None),
    ("148cd581ab27f8ce15706d093b70e39d738c245d93ada4dc89e62a8673676a07.jpg", "vb41_search", "search.png", None),
]


def key_hash(key):
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:16]


def is_bg(r, g, b):
    return min(r, g, b) >= 215 and (max(r, g, b) - min(r, g, b)) <= 30


def to_rgba(im):
    """JPEG (fond blanc) -> RGBA : le fond blanc relie au bord devient transparent, bord adouci."""
    im = im.convert("RGB")
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b = px[x, y]
            if is_bg(r, g, b) and not seen[y * w + x]:
                seen[y * w + x] = 1
                dq.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b = px[x, y]
            if is_bg(r, g, b) and not seen[y * w + x]:
                seen[y * w + x] = 1
                dq.append((x, y))
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                r, g, b = px[nx, ny]
                if is_bg(r, g, b):
                    seen[ny * w + nx] = 1
                    dq.append((nx, ny))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if seen[y * w + x]:
                continue
            near = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and seen[ny * w + nx]:
                    near = True
                    break
            if not near:
                op[x, y] = (r, g, b, 255)
                continue
            # bord : alpha selon la blancheur, couleur "deblendee" du blanc
            m = min(r, g, b)
            a = max(0.0, min(1.0, (255.0 - m) / 110.0))
            if a <= 0.02:
                op[x, y] = (0, 0, 0, 0)
                continue
            rr = max(0, min(255, int((r - 255.0 * (1 - a)) / a)))
            gg = max(0, min(255, int((g - 255.0 * (1 - a)) / a)))
            bb = max(0, min(255, int((b - 255.0 * (1 - a)) / a)))
            op[x, y] = (rr, gg, bb, int(a * 255))
    return out


def make_on(im):
    """Variante "onglet actif" : image plus claire + contour dore autour du bouton."""
    w, h = im.size
    rgb = im.convert("RGB")
    rgb = ImageEnhance.Brightness(rgb).enhance(1.13)
    rgb = ImageEnhance.Color(rgb).enhance(1.10)
    bright = rgb.convert("RGBA")
    bright.putalpha(im.split()[3])
    alpha = im.split()[3]
    grow = alpha.filter(ImageFilter.MaxFilter(7))
    ring = Image.new("RGBA", (w, h), (255, 208, 60, 0))
    # contour : union(grow) - alpha -> dore ; puis un fin liseré sombre exterieur
    glow = Image.new("RGBA", (w, h), (255, 208, 60, 255))
    outside = Image.new("RGBA", (w, h), (24, 18, 6, 255))
    grow2 = alpha.filter(ImageFilter.MaxFilter(9))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(outside, (0, 0), grow2)
    out.paste(glow, (0, 0), grow)
    out.alpha_composite(bright)
    return out


def main():
    os.makedirs(OUT_CLEAN, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_APK), exist_ok=True)
    os.makedirs(OUT_APK, exist_ok=True)
    orig_dir = os.path.join(OUT_CLEAN, "orig")
    os.makedirs(orig_dir, exist_ok=True)
    keys = {}
    report = []
    for srcname, key, clean_name, on_key in MAP:
        p = os.path.join(SRC, srcname)
        if not os.path.isfile(p):
            raise SystemExit("image source introuvable: " + p)
        shutil.copyfile(p, os.path.join(orig_dir, clean_name.replace(".png", ".jpg")))
        src = Image.open(p)
        im = to_rgba(src)
        im.save(os.path.join(OUT_CLEAN, clean_name))
        keys[key] = key_hash(key)
        shutil.copyfile(os.path.join(OUT_CLEAN, clean_name), os.path.join(OUT_APK, key_hash(key) + ".png"))
        report.append((clean_name, im.size, key_hash(key)))
        if on_key:
            on_im = make_on(im)
            on_name = clean_name.replace(".png", "_on.png")
            on_im.save(os.path.join(OUT_CLEAN, on_name))
            keys[on_key] = key_hash(on_key)
            shutil.copyfile(os.path.join(OUT_CLEAN, on_name), os.path.join(OUT_APK, key_hash(on_key) + ".png"))
            report.append((on_name, on_im.size, key_hash(on_key)))
    with open(os.path.join(OUT_APK, "keys.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(keys, f, indent=1, sort_keys=True)
    for n, sz, hh in report:
        print("OK", n, sz, hh)


if __name__ == "__main__":
    main()
