# -*- coding: utf-8 -*-
# gen_v35_assets.py : genere les onglets categories v35 (boutons arrondis colores avec icone, style Brawl Stars).
# Sortie : anode-autododge/v35_assets/*.png (ajoutes dans l'APK sous assets/taleFiles/vb35/).
# 6 onglets : All Mods (vert), Combat (bleu clair), Battle (rouge), Visual (bleu), Lobby (violet), Misc (orange).
# Deux images par onglet : tab_<cle>.png (normal) et tab_<cle>enabled.png (onglet choisi : plus clair + contour dore).
import os
import gen_v31_assets as G
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "v35_assets")
os.makedirs(OUT, exist_ok=True)

TABS = [
    ("all", "All Mods", "triple", ((96, 228, 96), (20, 148, 44))),
    ("combat", "Combat", "crosshair", ((104, 208, 255), (22, 120, 214))),
    ("battle", "Battle", "sword", ((255, 108, 94), (192, 30, 38))),
    ("visual", "Visual", "eye", ((92, 150, 255), (26, 64, 192))),
    ("lobby", "Lobby", "home", ((188, 120, 255), (100, 44, 192))),
    ("misc", "Misc", "gear", ((255, 180, 72), (216, 98, 18))),
]


def shade(col, k, add=0):
    return tuple(max(0, min(255, int(c * k + add))) for c in col)


def make_tab(key, label, glyph_name, colors, on, path, W=400, H=128):
    top0, bot0 = colors
    if on:
        top, bot = shade(top0, 1.08, 14), shade(bot0, 1.04)
    else:
        top, bot = shade(top0, 0.80), shade(bot0, 0.82)

    def draw(img, W, H):
        d = ImageDraw.Draw(img)
        R = H * .27
        # onglet choisi : contour dore autour du bouton
        if on:
            d.rounded_rectangle([H * .012, H * .012, W - H * .012, H * .965], radius=int(R * 1.12),
                                outline=(255, 214, 70, 255), width=max(4, int(H * .055)))
        # ombre
        d.rounded_rectangle([H * .03, H * .11, W - H * .03, H * .97], radius=int(R * .95), fill=(0, 0, 0, 115))
        # corps degrade
        left, right = H * .045, W - H * .045
        body_top, body_bot = H * .05, H * .85
        g = G.vgrad((int(right - left), int(body_bot - body_top)), top, bot)
        m = G.rounded_mask(g.size, int(R * .92))
        img.paste(g, (int(left), int(body_top)), m)
        d.rounded_rectangle([left, body_top, right, body_bot], radius=int(R * .92), outline=(8, 18, 36, 255),
                            width=max(4, int(H * .05)))
        # reflet
        d.arc([H * .10, H * .07, W - H * .10, H * .60], start=195, end=345,
              fill=(255, 255, 255, 135 if on else 95), width=max(3, int(H * .024)))
        # pastille icone (rond blanc, glyphe couleur de l'onglet)
        r = H * .175
        cx, cy = H * .68, H * .45
        d.ellipse([cx - r - H * .04, cy - r - H * .04, cx + r + H * .04, cy + r + H * .04], fill=(8, 18, 36, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 250))
        sub = Image.new("RGBA", (int(r * 1.8), int(r * 1.8)), (0, 0, 0, 0))
        G.glyph(glyph_name, ImageDraw.Draw(sub), sub.size[0], col=top, oc=None)
        img.alpha_composite(sub, (int(cx - r * .9), int(cy - r * .9)))
        # libelle (blanc, contour sombre)
        tx = H * 1.30
        fs = int(H * .33)
        f = G.font(G.F_BLACK, fs)
        while d.textlength(label, font=f) > (W - tx - H * .34) and fs > 12:
            fs -= 2
            f = G.font(G.F_BLACK, fs)
        ty = H * .45 - fs * .60
        d.text((tx, ty), label, font=f, fill=(8, 18, 36), stroke_width=int(H * .04), stroke_fill=(8, 18, 36))
        d.text((tx, ty), label, font=f, fill=(255, 255, 255))
    img = G.finish(draw, (W, H), 2)
    img.save(os.path.join(OUT, path))


def main():
    for key, label, glyph_name, colors in TABS:
        make_tab(key, label, glyph_name, colors, False, "tab_%s.png" % key)
        make_tab(key, label, glyph_name, colors, True, "tab_%senabled.png" % key)
    names = sorted(os.listdir(OUT))
    print("OK", len(names), "images ->", OUT, names)


if __name__ == "__main__":
    main()
