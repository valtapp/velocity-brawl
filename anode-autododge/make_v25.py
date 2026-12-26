# -*- coding: utf-8 -*-
# make_v25.py : js/engine_v24.js + js/aim_v25.js -> js/engine_v25.js
# v25 : Aimbot (__VB_AIM) + X-Ray (meme lecture des ennemis), aimbot du mod desactive, journal save/vb_aimbot_debug.txt.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "js", "engine_v24.js"), encoding="utf-8").read().replace("\r\n", "\n")
A = open(os.path.join(HERE, "js", "aim_v25.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:80])
    s = s.replace(a, b)

# a. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v25 : moteur de dodge + Auto Move (inchange v24) + AIMBOT + X-RAY + journaux =====
// Base v24 inchangee (menu, 3 moteurs, config, Auto Move en arriere-plan, journal Auto Move).
// Nouveau v25 :
//  - AIMBOT (__VB_AIM, js/aim_v25.js) : remplace l'aimbot du mod (desactive au demarrage : Config._c136,
//    _c140, _c4504, _c124 = false). Meme canal natif que l'aimbot du mod (NativeAPI._c255._c1269._c2876,
//    onLeave : point de visee remplace). Prediction par vitesse reelle de l'ennemi (deplacement entre deux
//    images) et vitesse de balle du brawler (projectile du joueur, defaut 2200 px/s). Refus de tir hors
//    portee reelle ou derriere un mur. Vise le centre de la hitbox.
//  - X-RAY : panneau texte a l'ecran (overlay Android) avec les ennemis lus en memoire (buissons,
//    invisibilite), vie, nom, distance ; memes lectures que l'aimbot ; trains et decor exclus.
//  - JOURNAL save/vb_aimbot_debug.txt (1 maj/s) : cible, position, vitesse, vitesse de balle, portee, angle
//    calcule, point applique, raison si pas de tir, erreurs.
"""
s = new_head + s[len(old_head):]

# b. demarrage : desactiver les aimbots du mod (evite deux hooks sur le meme canal)
rep("""// ===== v24 : journal de debug Auto Move (1 mise a jour par seconde) =====""",
"""// v25 : aimbots du mod desactives (notre __VB_AIM utilise le meme canal natif)
try {
  if (typeof Config !== "undefined" && Config) {
    if ("_c136" in Config) Config._c136 = false;     // Aim Bot du mod
    if ("_c140" in Config) Config._c140 = false;     // Aim Lock du mod
    if ("_c4504" in Config) Config._c4504 = false;   // 2e module de visee du mod
    if ("_c124" in Config) Config._c124 = false;     // 1er module de visee du mod
  }
} catch (_) {}

// ===== v24 : journal de debug Auto Move (1 mise a jour par seconde) =====""")

# c. ajoute le module aimbot + xray a la fin
s = s.rstrip("\n") + "\n\n" + A

DST = os.path.join(HERE, "js", "engine_v25.js")
open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
