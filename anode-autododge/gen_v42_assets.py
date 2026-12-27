# -*- coding: utf-8 -*-
# gen_v42_assets.py : prepare les 14 PNG du menu (memes images que v41) pour qu ils remplacent EXACTEMENT les
# images de base que le telephone affiche deja (celles des onglets d origine + loupe + retour) :
#   - cle = cle de la base (allmodsbutton, allmodsbuttonenabled, combatbutton, ..., searchicon, backbutton)
#   - nom de fichier dans l APK et save/taleFiles/ = sha256(cle)[:16].png (meme regle que la base)
#   - format PNG identique aux images de base : IHDR, sRGB (1), pHYs (3780 px/m), IDAT, IEND ; RGBA 8 bits
#   - couleurs quantifiees (128) pour retirer le bruit JPEG et grossir moins que les originales
# Sorties :
#   assets/vb42/<nom>.png        PNG propres du projet (pour les tests)
#   v42_assets/<hash>.png        copies pour l APK (assets/taleFiles/<hash>.png -> ecrase les images de base)
#   v42_assets/keys.json         cle -> {hash, size} (lu par make_patch_v42.py et test_v42.js)
import hashlib
import json
import os
import struct
import zlib

from PIL import Image, PngImagePlugin

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "assets", "vb41")
OUT_CLEAN = os.path.join(HERE, "assets", "vb42")
OUT_APK = os.path.join(HERE, "v42_assets")

# cle de la base (telle quelle dans _obj_969 / _obj_2601) <- fichier PNG propre
MAP = [
    ("allmodsbutton", "tab_all.png"),
    ("allmodsbuttonenabled", "tab_all_on.png"),
    ("combatbutton", "tab_combat.png"),
    ("combatbuttonenabled", "tab_combat_on.png"),
    ("battlebutton", "tab_battle.png"),
    ("battlebuttonenabled", "tab_battle_on.png"),
    ("visualbutton", "tab_visual.png"),
    ("visualbuttonenabled", "tab_visual_on.png"),
    ("lobbybutton", "tab_lobby.png"),
    ("lobbybuttonenabled", "tab_lobby_on.png"),
    ("miscbutton", "tab_misc.png"),
    ("miscbuttonenabled", "tab_misc_on.png"),
    ("searchicon", "search.png"),
    ("backbutton", "back.png"),
]


def key_hash(key):
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:16]


def png_chunk(typ, data):
    return struct.pack(">I", len(data)) + typ + data + struct.pack(">I", zlib.crc32(typ + data) & 0xFFFFFFFF)


def save_base_format(im, path):
    """PNG RGBA 8 bits, memes chunks que les images de base : IHDR, sRGB, pHYs, IDAT, IEND."""
    im = im.convert("RGBA")
    rgb = im.convert("RGB").quantize(colors=128, method=Image.FASTOCTREE, dither=Image.NONE).convert("RGB")
    out = rgb.convert("RGBA")
    out.putalpha(im.getchannel("A"))
    info = PngImagePlugin.PngInfo()
    info.add(b"sRGB", b"\x01")                    # intent 1, comme allmodsbutton (sRGB 01)
    # PIL ecrit lui-meme le chunk pHYs a partir de dpi=(96, 96) -> 3780 px/m, comme les images de base
    out.save(path, "PNG", optimize=True, pnginfo=info, dpi=(96, 96))


def main():
    os.makedirs(OUT_CLEAN, exist_ok=True)
    os.makedirs(OUT_APK, exist_ok=True)
    keys = {}
    for key, clean_name in MAP:
        src = os.path.join(SRC, clean_name)
        if not os.path.isfile(src):
            raise SystemExit("image source introuvable: " + src)
        im = Image.open(src)
        dst_clean = os.path.join(OUT_CLEAN, clean_name)
        save_base_format(im, dst_clean)
        h = key_hash(key)
        dst_apk = os.path.join(OUT_APK, h + ".png")
        with open(dst_clean, "rb") as f:
            data = f.read()
        with open(dst_apk, "wb") as f:
            f.write(data)
        keys[key] = {"hash": h, "size": len(data)}
        print("OK", key, clean_name, h, len(data), "o", im.size)
    with open(os.path.join(OUT_APK, "keys.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(keys, f, indent=1, sort_keys=True)


if __name__ == "__main__":
    main()
