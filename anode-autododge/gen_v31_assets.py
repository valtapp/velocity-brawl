# -*- coding: utf-8 -*-
# gen_v31_assets.py : genere les images de l'interface v31 (style Brawl Stars).
# Sortie : anode-autododge/v31_assets/*.png (ajoutes dans l'APK sous assets/taleFiles/vb31/).
import os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "v31_assets")
os.makedirs(OUT, exist_ok=True)
F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
F_BLACK = "C:/Windows/Fonts/impact.ttf"

def font(path, size):
    return ImageFont.truetype(path, size)

# ---------------- glyph drawing (coordonnees 0..1 dans un carre) ----------------
def glyph(name, d, S, col=(255, 255, 255), oc=(10, 20, 40), w=None):
    """Dessine un glyphe blanc a contour sombre dans le carre 0..S."""
    lw = w if w else max(3, int(S * 0.085))
    def P(x, y): return (x * S, y * S)
    def line(pts, width=None, fill=col):
        p = [P(x, y) for x, y in pts]
        ww = width if width else lw
        if oc:
            d.line(p, fill=oc, width=ww + max(2, lw // 2), joint="curve")
        d.line(p, fill=fill, width=ww, joint="curve")
    def poly(pts, fill=col):
        p = [P(x, y) for x, y in pts]
        if oc:
            d.polygon(p, fill=oc)
            cx = sum(x for x, y in p) / len(p); cy = sum(y for x, y in p) / len(p)
            k = 0.86
            p2 = [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in p]
            d.polygon(p2, fill=fill)
        else:
            d.polygon(p, fill=fill)
    def ell(cx, cy, rx, ry=None, fill=col, outline=None):
        ry = ry if ry else rx
        box = [(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S]
        if oc and outline is None:
            d.ellipse([box[0] - lw - 1, box[1] - lw - 1, box[2] + lw + 1, box[3] + lw + 1], fill=oc)
        d.ellipse(box, fill=fill, outline=outline)
    def ring(cx, cy, r, width=None, fill=col):
        ww = width if width else lw
        box = [(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S]
        if oc:
            d.ellipse([box[0] - ww, box[1] - ww, box[2] + ww, box[3] + ww], outline=oc, width=ww * 2 + 2)
        d.ellipse(box, outline=fill, width=ww)

    if name == "crosshair":
        ring(.5, .5, .30)
        for a in (0, 90, 180, 270):
            c = math.cos(math.radians(a)); s = math.sin(math.radians(a))
            line([(.5 + c * .20, .5 + s * .20), (.5 + c * .48, .5 + s * .48)])
        ell(.5, .5, .075)
    elif name in ("eye", "eyeslash"):
        # amande
        pts = []
        for i in range(25):
            t = math.pi * i / 24
            pts.append((.08 + .84 * i / 24, .5 - .26 * math.sin(t)))
        for i in range(25):
            t = math.pi * i / 24
            pts.append((.92 - .84 * i / 24, .5 + .26 * math.sin(t)))
        poly(pts, col)
        ell(.5, .5, .17, fill=oc if oc else (20, 40, 80))
        ell(.5, .5, .10, fill=(40, 120, 220) if name == "eye" else (220, 60, 60))
        if name == "eyeslash":
            line([(.14, .86), (.86, .14)], width=int(S * .10), fill=(255, 80, 70))
    elif name == "skull":
        ell(.5, .44, .34, .32)
        d.rounded_rectangle([.32 * S, .60 * S, .68 * S, .88 * S], radius=int(S * .08), fill=col)
        if oc:
            d.rounded_rectangle([.32 * S - lw, .60 * S - lw, .68 * S + lw, .88 * S + lw], radius=int(S * .08), outline=oc, width=lw)
            d.rounded_rectangle([.32 * S, .60 * S, .68 * S, .88 * S], radius=int(S * .08), fill=col)
        ell(.38, .44, .09, fill=oc or (20, 30, 50)); ell(.62, .44, .09, fill=oc or (20, 30, 50))
        poly([(.5, .54), (.45, .66), (.55, .66)], fill=oc or (20, 30, 50))
        for x in (.40, .50, .60):
            line([(x, .76), (x, .88)], width=max(2, lw // 2), fill=oc or (20, 30, 50))
    elif name == "star":
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = .46 if i % 2 == 0 else .20
            pts.append((.5 + r * math.cos(a), .52 + r * math.sin(a)))
        poly(pts)
    elif name == "bolt":
        poly([(.58, .05), (.22, .55), (.45, .55), (.36, .95), (.78, .42), (.54, .42), (.68, .05)])
    elif name == "shield":
        poly([(.5, .06), (.86, .20), (.86, .52), (.5, .94), (.14, .52), (.14, .20)])
        poly([(.5, .22), (.70, .30), (.70, .50), (.5, .74), (.30, .50), (.30, .30)], fill=oc or (20, 40, 70))
        poly([(.5, .30), (.62, .35), (.62, .49), (.5, .64), (.38, .49), (.38, .35)], fill=col)
    elif name == "dodge":
        d.arc([.14 * S, .18 * S, .86 * S, .90 * S], start=200, end=20, fill=oc, width=lw * 2 + 2)
        d.arc([.14 * S, .18 * S, .86 * S, .90 * S], start=200, end=20, fill=col, width=lw)
        poly([(.86, .20), (.60, .10), (.70, .36)])
    elif name == "boot":
        poly([(.28, .08), (.56, .08), (.56, .52), (.88, .62), (.88, .86), (.20, .86), (.28, .52)])
        line([(.22, .86), (.88, .86)], width=max(3, lw // 2), fill=oc or (20, 30, 50))
    elif name == "coin":
        ell(.5, .5, .42, fill=(255, 205, 60))
        if oc:
            d.ellipse([.08 * S - lw, .08 * S - lw, .92 * S + lw, .92 * S + lw], outline=oc, width=lw)
            ell(.5, .5, .42, fill=(255, 205, 60))
        ring(.5, .5, .32, width=max(3, lw // 2), fill=(190, 130, 20))
        # etoile centrale
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = .18 if i % 2 == 0 else .08
            pts.append((.5 + r * math.cos(a), .51 + r * math.sin(a)))
        d.polygon([P(x, y) for x, y in pts], fill=(150, 90, 10))
    elif name == "gear":
        for i in range(8):
            a = i * math.pi / 4
            cx = .5 + .34 * math.cos(a); cy = .5 + .34 * math.sin(a)
            ell(cx, cy, .115, fill=col)
        ell(.5, .5, .30, fill=col)
        ell(.5, .5, .13, fill=oc or (20, 30, 50))
    elif name == "sword":
        line([(.22, .82), (.80, .20)], width=int(lw * 1.5))
        line([(.16, .70), (.36, .90)])
        poly([(.82, .10), (.92, .18), (.74, .34), (.66, .26)])
    elif name == "clock":
        ring(.5, .5, .38)
        line([(.5, .5), (.5, .25)])
        line([(.5, .5), (.70, .60)])
    elif name == "chat":
        d.rounded_rectangle([.10 * S, .16 * S, .90 * S, .72 * S], radius=int(S * .14), fill=oc, outline=oc, width=lw)
        d.rounded_rectangle([.10 * S + 1, .16 * S + 1, .90 * S - 1, .72 * S - 1], radius=int(S * .14), fill=col)
        poly([(.28, .68), (.42, .66), (.30, .90)], fill=col)
        for y in (.34, .48):
            line([(.26, y), (.74, y)], width=max(2, lw // 2), fill=oc or (20, 30, 50))
    elif name == "tv":
        d.rounded_rectangle([.08 * S, .22 * S, .92 * S, .78 * S], radius=int(S * .08), fill=oc, outline=oc, width=lw)
        d.rounded_rectangle([.08 * S + 2, .22 * S + 2, .92 * S - 2, .78 * S - 2], radius=int(S * .08), fill=col)
        d.rounded_rectangle([.16 * S, .30 * S, .84 * S, .70 * S], radius=int(S * .05), fill=oc or (20, 30, 50))
        line([(.38, .78), (.32, .92)]); line([(.62, .78), (.68, .92)])
    elif name == "home":
        poly([(.5, .08), (.94, .48), (.82, .48), (.82, .90), (.18, .90), (.18, .48), (.06, .48)])
        poly([(.5, .36), (.64, .50), (.64, .82), (.36, .82), (.36, .50)], fill=oc or (20, 40, 70))
    elif name == "note":
        ell(.30, .76, .14, .11); ell(.70, .66, .14, .11)
        line([(.42, .74), (.42, .22)], width=lw); line([(.82, .64), (.82, .14)], width=lw)
        line([(.42, .24), (.82, .16)], width=int(lw * 1.4))
    elif name == "tag":
        poly([(.18, .28), (.56, .28), (.88, .52), (.56, .76), (.18, .76)])
        ell(.34, .52, .08, fill=oc or (20, 30, 50))
    elif name == "globe":
        ring(.5, .5, .40)
        d.arc([.24 * S, .10 * S, .76 * S, .90 * S], start=90, end=270, fill=col, width=max(2, lw // 2))
        line([(.10, .5), (.90, .5)], width=max(2, lw // 2))
        d.arc([.18 * S, .30 * S, .82 * S, .70 * S], start=0, end=360, fill=col, width=max(2, lw // 2))
    elif name == "cards":
        d.rounded_rectangle([.10 * S, .22 * S, .62 * S, .88 * S], radius=int(S * .07), fill=oc, outline=oc, width=lw)
        d.rounded_rectangle([.10 * S + 2, .22 * S + 2, .62 * S - 2, .88 * S - 2], radius=int(S * .07), fill=col)
        d.rounded_rectangle([.38 * S, .12 * S, .90 * S, .78 * S], radius=int(S * .07), fill=col, outline=oc, width=lw)
        ell(.64, .45, .10, fill=oc or (20, 30, 50))
    elif name == "bullet":
        for x in (.30, .50, .70):
            d.rounded_rectangle([(x - .07) * S, .38 * S, (x + .07) * S, .88 * S], radius=int(S * .03), fill=col, outline=oc, width=max(2, lw // 2))
            poly([(x - .07, .38), (x + .07, .38), (x, .14)], fill=col)
    elif name == "ghost":
        ell(.5, .42, .32, .34)
        d.rectangle([.18 * S, .42 * S, .82 * S, .82 * S], fill=oc)
        d.rectangle([.18 * S + 2, .42 * S, .82 * S - 2, .82 * S], fill=col)
        ell(.5, .42, .32, .34)
        for x in (.28, .48, .68):
            d.pieslice([x * S - .08 * S, .70 * S, x * S + .08 * S, .92 * S], 0, 180, fill=oc or (20, 30, 50))
        ell(.38, .42, .075, fill=oc or (20, 30, 50)); ell(.62, .42, .075, fill=oc or (20, 30, 50))
    elif name == "pencil":
        poly([(.18, .74), (.68, .14), (.86, .30), (.36, .90)])
        poly([(.18, .74), (.24, .86), (.12, .88)], fill=(255, 180, 60))
        poly([(.62, .20), (.74, .10), (.90, .26), (.78, .34)], fill=(255, 120, 120))
    elif name == "frame":
        d.rectangle([.10 * S, .10 * S, .90 * S, .90 * S], outline=col, width=lw)
        if oc: d.rectangle([.10 * S - lw, .10 * S - lw, .90 * S + lw, .90 * S + lw], outline=oc, width=lw)
        d.rectangle([.26 * S, .26 * S, .74 * S, .74 * S], fill=col)
    elif name == "sliders":
        for i, y in enumerate((.26, .50, .74)):
            line([(.12, y), (.88, y)])
            kx = (.34, .68, .46)[i]
            ell(kx, y, .10, fill=(255, 200, 60))
    elif name == "pin":
        ell(.5, .38, .28, .26)
        poly([(.28, .52), (.72, .52), (.5, .94)])
        ell(.5, .38, .11, fill=oc or (20, 30, 50))
    elif name == "flame":
        poly([(.5, .06), (.72, .34), (.64, .42), (.80, .58), (.70, .86), (.5, .94), (.30, .86), (.20, .58), (.36, .42), (.42, .22)])
        poly([(.5, .48), (.62, .68), (.56, .86), (.5, .88), (.44, .86), (.38, .68)], fill=(255, 200, 60))
    elif name == "box":
        line([(.14, .26), (.5, .10), (.86, .26), (.86, .74), (.5, .90), (.14, .74), (.14, .26)])
        line([(.14, .26), (.5, .44), (.86, .26)]); line([(.5, .44), (.5, .90)])
    elif name == "image":
        d.rounded_rectangle([.10 * S, .16 * S, .90 * S, .84 * S], radius=int(S * .08), fill=col, outline=oc, width=lw)
        poly([(.16, .78), (.40, .46), (.56, .64), (.68, .52), (.86, .78)], fill=(60, 170, 90) if name == "image" else col)
        ell(.70, .34, .08, fill=(255, 210, 60))
    elif name == "list":
        for y in (.26, .5, .74):
            ell(.20, y, .065)
            line([(.34, y), (.86, y)], width=max(3, lw // 2))
    elif name == "signal":
        ell(.22, .78, .09)
        for r in (.26, .42, .58):
            d.arc([(.22 - r) * S, (.78 - r) * S, (.22 + r) * S, (.78 + r) * S], start=270, end=360, fill=oc, width=lw + 2)
            d.arc([(.22 - r) * S, (.78 - r) * S, (.22 + r) * S, (.78 + r) * S], start=270, end=360, fill=col, width=lw)
    elif name == "loop":
        d.arc([.14 * S, .14 * S, .86 * S, .86 * S], start=40, end=330, fill=oc, width=lw + 3)
        d.arc([.14 * S, .14 * S, .86 * S, .86 * S], start=40, end=330, fill=col, width=lw)
        poly([(.78, .10), (.96, .30), (.68, .36)])
    elif name == "slash":
        ring(.5, .5, .36)
        line([(.18, .82), (.82, .18)], width=int(lw * 1.4), fill=(255, 80, 70))
    elif name == "gauge":
        d.arc([.10 * S, .20 * S, .90 * S, 1.0 * S], start=180, end=360, fill=oc, width=lw + 3)
        d.arc([.10 * S, .20 * S, .90 * S, 1.0 * S], start=180, end=360, fill=col, width=lw)
        line([(.5, .62), (.72, .36)])
        ell(.5, .62, .09)
        for a in (200, 270, 340):
            c = math.cos(math.radians(a)); s = math.sin(math.radians(a))
            line([(.5 + c * .34, .62 + s * .34), (.5 + c * .42, .62 + s * .42)], width=max(2, lw // 2))
    elif name == "hat":
        d.rectangle([.28 * S, .14 * S, .72 * S, .64 * S], fill=col, outline=oc, width=lw)
        d.rounded_rectangle([.10 * S, .58 * S, .90 * S, .72 * S], radius=int(S * .05), fill=col, outline=oc, width=lw)
        d.rectangle([.28 * S, .48 * S, .72 * S, .56 * S], fill=(255, 200, 60))
    elif name == "ball":
        ell(.5, .5, .40)
        ell(.5, .5, .40, outline=oc)
        line([(.5, .10), (.5, .90)], width=max(3, lw // 2), fill=oc or (20, 30, 50))
        d.arc([.18 * S, .5 * S, .42 * S, .80 * S], start=0, end=180, fill=oc or (20, 30, 50), width=max(3, lw // 2))
        d.arc([.58 * S, .5 * S, .82 * S, .80 * S], start=0, end=180, fill=oc or (20, 30, 50), width=max(3, lw // 2))
    elif name == "wind":
        for y, x2 in ((.30, .86), (.50, .70), (.70, .90)):
            line([(.14, y), (x2, y)], width=max(3, lw // 2))
            d.arc([(x2 - .12) * S, (y - .12) * S, x2 * S + .12 * S, (y + .12) * S], start=270, end=90, fill=oc, width=lw + 2)
            d.arc([(x2 - .12) * S, (y - .12) * S, x2 * S + .12 * S, (y + .12) * S], start=270, end=90, fill=col, width=lw)
    elif name == "balloon":
        ell(.5, .38, .28, .32)
        line([(.5, .70), (.46, .80), (.54, .88), (.5, .94)], width=max(3, lw // 2))
        ell(.42, .30, .07, fill=(255, 255, 255))
    elif name == "rainbow":
        for i, c in enumerate(((255, 90, 90), (255, 200, 60), (90, 220, 120), (90, 170, 255))):
            r = .44 - i * .09
            d.arc([(.5 - r) * S, (.86 - r) * S, (.5 + r) * S, (.86 + r) * S], start=180, end=360, fill=oc, width=lw)
            d.arc([(.5 - r) * S, (.86 - r) * S, (.5 + r) * S, (.86 + r) * S], start=180, end=360, fill=c, width=max(2, lw - 4))
    elif name == "shirt":
        poly([(.34, .12), (.66, .12), (.90, .28), (.76, .48), (.70, .42), (.70, .88), (.30, .88), (.30, .42), (.24, .48), (.10, .28)])
    elif name == "film":
        d.rectangle([.14 * S, .18 * S, .86 * S, .82 * S], fill=col, outline=oc, width=lw)
        for x in (.20, .74):
            for y in (.24, .40, .56):
                d.rectangle([x * S, y * S, (x + .06) * S, (y + .08) * S], fill=oc or (20, 30, 50))
        poly([(.42, .34), (.42, .66), (.66, .50)], fill=oc or (20, 30, 50))
    elif name == "camera":
        d.rounded_rectangle([.10 * S, .28 * S, .90 * S, .82 * S], radius=int(S * .08), fill=col, outline=oc, width=lw)
        d.rounded_rectangle([.32 * S, .16 * S, .58 * S, .32 * S], radius=int(S * .03), fill=col, outline=oc, width=lw)
        ell(.5, .55, .17, fill=oc or (20, 30, 50)); ell(.5, .55, .10, fill=col)
    elif name == "calendar":
        d.rounded_rectangle([.12 * S, .18 * S, .88 * S, .88 * S], radius=int(S * .08), fill=col, outline=oc, width=lw)
        d.rectangle([.12 * S, .18 * S, .88 * S, .36 * S], fill=(255, 90, 80))
        for x in (.30, .70):
            line([(x, .08), (x, .24)], width=max(3, lw // 2))
        for x in (.30, .50, .70):
            for y in (.50, .70):
                ell(x, y, .055, fill=oc or (20, 30, 50))
    elif name == "gift":
        d.rectangle([.16 * S, .40 * S, .84 * S, .88 * S], fill=col, outline=oc, width=lw)
        d.rectangle([.10 * S, .28 * S, .90 * S, .46 * S], fill=col, outline=oc, width=lw)
        line([(.5, .28), (.5, .88)], width=max(3, lw // 2), fill=(255, 90, 90))
        d.arc([.24 * S, .08 * S, .5 * S, .30 * S], start=0, end=270, fill=(255, 90, 90), width=max(3, lw // 2))
        d.arc([.5 * S, .08 * S, .76 * S, .30 * S], start=270, end=180, fill=(255, 90, 90), width=max(3, lw // 2))
    elif name == "search":
        ring(.44, .44, .28)
        line([(.64, .64), (.88, .88)], width=int(lw * 1.4))
    elif name == "server":
        for y in (.20, .54):
            d.rounded_rectangle([.12 * S, y * S, .88 * S, (y + .26) * S], radius=int(S * .05), fill=col, outline=oc, width=lw)
            ell(.28, y + .13, .05, fill=(90, 230, 120)); ell(.44, y + .13, .05, fill=(255, 200, 60))
    elif name == "font":
        f = font(F_BLACK, int(S * 0.72))
        tw = d.textlength("A", font=f)
        d.text(((S - tw) / 2, S * 0.06), "A", font=f, fill=oc, stroke_width=max(2, int(S * .05)), stroke_fill=oc)
        d.text(((S - tw) / 2, S * 0.06), "A", font=f, fill=col)
    elif name == "triple":
        for dx, dy, sc in ((.0, .10, .9), (.16, .0, .7)):
            pts = []
            for i in range(10):
                a = -math.pi / 2 + i * math.pi / 5
                r = (.36 if i % 2 == 0 else .16) * sc
                pts.append((.38 + dx + r * math.cos(a), .58 - dy + r * math.sin(a)))
            poly(pts)
    else:
        # defaut : etoile
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = .44 if i % 2 == 0 else .19
            pts.append((.5 + r * math.cos(a), .52 + r * math.sin(a)))
        poly(pts)

def vgrad(size, top, bottom):
    w, h = size
    img = Image.new("RGBA", size, top + (255,))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
        for x in range(w):
            px[x, y] = c
    return img

def rounded_mask(size, radius):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return m

def finish(draw_fn, size, ss=3):
    W, H = size
    img = Image.new("RGBA", (W * ss, H * ss), (0, 0, 0, 0))
    draw_fn(img, W * ss, H * ss)
    return img.resize((W, H), Image.LANCZOS)

def wrap_draw(fn, W, H, ss):
    """enveloppe : fn(d, W, H) recoit la surface de dessin en pixels."""
    def run(img, w, h):
        fn(img, w, h)
    return run

# ---------------- badge (icones) ----------------
CAT_COL = {
    "combat": ((255, 120, 80), (200, 40, 40)),
    "aim": ((255, 210, 70), (220, 120, 20)),
    "dodge": ((70, 220, 255), (20, 120, 210)),
    "move": ((60, 230, 180), (10, 140, 120)),
    "farm": ((150, 230, 90), (40, 140, 40)),
    "battle": ((190, 120, 255), (100, 50, 200)),
    "visual": ((255, 120, 210), (180, 40, 150)),
    "settings": ((170, 190, 225), (70, 90, 130)),
    "all": ((90, 170, 255), (30, 80, 200)),
}

def make_icon(name, cat, path, size=64):
    top, bot = CAT_COL.get(cat, CAT_COL["all"])
    def draw(img, W, H):
        S = H
        d = ImageDraw.Draw(img)
        # ombre
        d.rounded_rectangle([S * .07, S * .09, S * .93, S * .95], radius=int(S * .24), fill=(0, 0, 0, 90))
        g = vgrad((int(S * .86), int(S * .86)), top, bot)
        m = rounded_mask(g.size, int(S * .22))
        img.paste(g, (int(S * .07), int(S * .05)), m)
        d.rounded_rectangle([S * .07, S * .05, S * .93, S * .91], radius=int(S * .22), outline=(12, 20, 38, 255), width=max(3, int(S * .055)))
        d.arc([S * .12, S * .08, S * .88, S * .60], start=200, end=320, fill=(255, 255, 255, 120), width=max(2, int(S * .025)))
        # glyphe
        sub = Image.new("RGBA", (int(S * .62), int(S * .62)), (0, 0, 0, 0))
        gd = ImageDraw.Draw(sub)
        glyph(name, gd, sub.size[0], col=(255, 255, 255), oc=(12, 20, 38))
        img.alpha_composite(sub, (int(S * .19), int(S * .17)))
    img = finish(draw, (size, size))
    img.save(os.path.join(OUT, path))

# ---------------- tuiles (categories) ----------------
def make_tab(key, label, glyph_name, cat, enabled, path):
    W, H = 296, 96
    top, bot = (CAT_COL.get(cat, CAT_COL["all"]) if not enabled else ((105, 240, 100), (18, 140, 36)))
    def draw(img, W, H):
        d = ImageDraw.Draw(img)
        R = H * .22
        d.rounded_rectangle([H * .02, H * .10, W - H * .02, H * .98], radius=int(R), fill=(0, 0, 0, 110))
        g = vgrad((int(W - H * .06), int(H * .80)), top, bot)
        m = rounded_mask(g.size, int(R * .9))
        img.paste(g, (int(H * .03), int(H * .04)), m)
        d.rounded_rectangle([H * .03, H * .04, W - H * .03, H * .84], radius=int(R * .9), outline=(8, 18, 36, 255), width=max(4, int(H * .045)))
        d.arc([H * .08, H * .06, W - H * .08, H * .56], start=195, end=345, fill=(255, 255, 255, 130), width=max(3, int(H * .022)))
        r = H * .155
        cx, cy = H * .62, H * .44
        d.ellipse([cx - r - H * .03, cy - r - H * .03, cx + r + H * .03, cy + r + H * .03], fill=(8, 18, 36, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 245))
        sub = Image.new("RGBA", (int(r * 1.7), int(r * 1.7)), (0, 0, 0, 0))
        glyph(glyph_name, ImageDraw.Draw(sub), sub.size[0], col=top, oc=None)
        img.alpha_composite(sub, (int(cx - r * .85), int(cy - r * .85)))
        fs = int(H * .30)
        f = font(F_BLACK, fs)
        while d.textlength(label, font=f) > W - H * 1.42 and fs > 10:
            fs -= 2
            f = font(F_BLACK, fs)
        tx = H * 1.18
        ty = H * .44 - fs * .60
        d.text((tx, ty), label, font=f, fill=(8, 18, 36), stroke_width=int(H * .035), stroke_fill=(8, 18, 36))
        d.text((tx, ty), label, font=f, fill=(255, 255, 255))
    img = finish(draw, (W, H), 2)
    img.save(os.path.join(OUT, path))

# ---------------- en-tete ----------------
def make_header(path):
    W, H = 1400, 60
    def draw(img, W, H):
        d = ImageDraw.Draw(img)
        R = H * .22
        d.rounded_rectangle([0, H * .06, W, H * .96], radius=int(R), fill=(0, 0, 0, 120))
        g = vgrad((int(W), int(H * .78)), (58, 82, 150), (18, 28, 58))
        m = rounded_mask(g.size, int(R * .9))
        img.paste(g, (0, int(H * .02)), m)
        d.rounded_rectangle([0, H * .02, W, H * .80], radius=int(R * .9), outline=(12, 20, 40, 255), width=max(4, int(H * .05)))
        d.rounded_rectangle([H * .02, H * .07, W - H * .02, H * .75], radius=int(H * .15), outline=(255, 200, 70, 255), width=max(2, int(H * .018)))
        for cx in (H * .72, W - H * .72):
            pts = []
            for i in range(10):
                a = -math.pi / 2 + i * math.pi / 5
                r = (.42 if i % 2 == 0 else .18) * H * .78
                pts.append((cx + r * math.cos(a), H * .41 + r * math.sin(a)))
            d.polygon(pts, fill=(255, 205, 70))
            d.line(pts + [pts[0]], fill=(12, 20, 40, 255), width=max(2, int(H * .03)))
        f = font(F_BLACK, int(H * .46))
        t = "VELOCITY BRAWL"
        tw = d.textlength(t, font=f)
        vt = "v31"
        fv = font(F_BLACK, int(H * .28))
        vw = H * .105
        gap = H * .055
        total = tw + gap + vw
        txt = W * .5 - total / 2
        d.text((txt, H * .13), t, font=f, fill=(12, 20, 40), stroke_width=int(H * .022), stroke_fill=(12, 20, 40))
        d.text((txt, H * .13), t, font=f, fill=(255, 255, 255))
        vx = txt + tw + gap
        d.rounded_rectangle([vx, H * .20, vx + vw, H * .59], radius=int(H * .1), fill=(255, 200, 70, 255), outline=(12, 20, 40, 255), width=max(2, int(H * .014)))
        d.text((vx + (vw - d.textlength(vt, font=fv)) / 2, H * .245), vt, font=fv, fill=(40, 24, 8))
        fs = font(F_BOLD, int(H * .16))
        sub = "MOD MENU"
        d.text((W * .5 - d.textlength(sub, font=fs) / 2, H * .655), sub, font=fs, fill=(255, 200, 70))
    img = finish(draw, (W, H), 2)
    img.save(os.path.join(OUT, path))

# ---------------- cartes ----------------
def make_card(cat, enabled, path, W=300, H=140):
    if enabled:
        t2, b2 = (52, 200, 86), (16, 112, 40)
        border = (190, 255, 120)
    else:
        t2, b2 = (40, 62, 110), (18, 28, 52)
        border = CAT_COL.get(cat, CAT_COL["all"])[0]
    def draw(img, W, H):
        d = ImageDraw.Draw(img)
        d.rounded_rectangle([W * .015, H * .05, W * .985, H * .97], radius=int(H * .17), fill=(0, 0, 0, 110))
        g = vgrad((int(W * .96), int(H * .86)), t2, b2)
        m = rounded_mask(g.size, int(H * .15))
        img.paste(g, (int(W * .02), int(H * .02)), m)
        d.rounded_rectangle([W * .02, H * .02, W * .98, H * .88], radius=int(H * .15), outline=(10, 18, 34, 255), width=max(4, int(H * .035)))
        d.rounded_rectangle([W * .045, H * .05, W * .955, H * .85], radius=int(H * .12), outline=border + (255,), width=max(2, int(H * .015)))
        if enabled:
            d.arc([W * .07, H * .07, W * .93, H * .60], start=200, end=330, fill=(255, 255, 255, 110), width=max(3, int(H * .02)))
    img = finish(draw, (W, H), 2)
    img.save(os.path.join(OUT, path))

# ---------------- generation ----------------
def main():
    tabs = [
        ("all", "ALL", "triple", "all"),
        ("combat", "COMBAT", "sword", "combat"),
        ("aim", "AIM", "crosshair", "aim"),
        ("dodge", "DODGE", "dodge", "dodge"),
        ("move", "MOVE", "boot", "move"),
        ("farm", "FARM", "coin", "farm"),
        ("battle", "BATTLE", "shield", "battle"),
        ("visual", "VISUAL", "eye", "visual"),
        ("settings", "SETTINGS", "gear", "settings"),
    ]
    for key, label, gy, cat in tabs:
        make_tab(key, label, gy, cat, False, "tab_%s.png" % key)
        make_tab(key, label, gy, cat, True, "tab_%s_on.png" % key)
    make_header("header.png")
    for cat in ("all", "combat", "aim", "dodge", "move", "farm", "battle", "visual", "settings"):
        make_card(cat, False, "card_%s_off.png" % cat)
        make_card(cat, True, "card_%s_on.png" % cat)
    # icones de cartes : (nom du glyphe, categorie)
    icons = [
        ("eye", "combat"), ("crosshair", "aim"), ("skull", "combat"), ("star", "aim"), ("bolt", "aim"),
        ("dodge", "dodge"), ("boot", "move"), ("coin", "farm"), ("shield", "battle"), ("sword", "combat"),
        ("gear", "settings"), ("clock", "battle"), ("chat", "settings"), ("tv", "visual"), ("home", "visual"),
        ("note", "visual"), ("tag", "settings"), ("globe", "settings"), ("cards", "battle"), ("bullet", "combat"),
        ("ghost", "combat"), ("pencil", "visual"), ("frame", "visual"), ("sliders", "settings"), ("pin", "battle"),
        ("flame", "combat"), ("box", "aim"), ("image", "visual"), ("list", "battle"), ("signal", "settings"),
        ("loop", "battle"), ("slash", "combat"), ("gauge", "settings"), ("hat", "combat"), ("ball", "combat"),
        ("wind", "combat"), ("balloon", "combat"), ("rainbow", "visual"), ("shirt", "visual"), ("film", "visual"),
        ("camera", "visual"), ("calendar", "visual"), ("gift", "settings"), ("search", "settings"), ("server", "settings"),
        ("eyeslash", "settings"), ("font", "visual"), ("triple", "all"),
    ]
    for gname, cat in icons:
        make_icon(gname, cat, "ic_%s.png" % gname)
    # icones des lignes de pages (moteurs / move / farm)
    make_icon("dodge", "dodge", "ri_both.png", 64)
    make_icon("shield", "dodge", "ri_anode.png", 64)
    make_icon("bolt", "move", "ri_velocity.png", 64)
    make_icon("boot", "move", "ri_move.png", 64)
    make_icon("coin", "farm", "ri_farm.png", 64)
    print("OK", len(os.listdir(OUT)), "images ->", OUT)

if __name__ == "__main__":
    main()
