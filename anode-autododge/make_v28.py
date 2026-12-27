# -*- coding: utf-8 -*-
# make_v28.py : js/engine_v27.js + js/brain_v28.js -> js/engine_v28.js
# v28 : Auto Move BRF avec comportement de jeu (cible verrouillee, portee par brawler, strafe, direction lissee,
# recul vie basse / tank, A* pour les longs trajets), journal enrichi (tir, portee, visee, ligne de vue).
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v27.js"), encoding="utf-8").read().replace("\r\n", "\n")
B = io.open(os.path.join(HERE, "js", "brain_v28.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:90])
    s = s.replace(a, b)

# ---- a. en-tete
i = s.index("var __VB_ENG = (function () {")
s = """// ===== Velocity Brawl v28 : moteur de dodge + Auto Move BRF (comportement de jeu) + Auto Farm BRF + AIMBOT + X-RAY + journaux =====
// Base v27 inchangee (esquive, planificateur, aimbot, X-Ray, Auto Farm, menu, config, lecture des ennemis).
// Change en v28 : cerveau Auto Move (__VB_BRAIN, js/brain_v28.js) :
//  - cible verrouillee 700 ms (gardee tant qu'elle reste valide) ; portee de combat selon le brawler (80 % longue, 66 %
//    moyenne, corps a corps rayon+150, tank >= 85 %) ; bande +-140 px avec strafe a distance constante ;
//  - recul si vie basse / tres basse / contre tank ou corps a corps ; priorite au combat (tir si ligne de vue
//    et d <= portee) sinon objectif de mode (gemmes, ballon, zone, coffre, gaz) sinon patrouille ;
//  - direction lissee (rotation max 22 deg/image, 32 en combat/fuite), anti-blocage une fois par 0,9 s ;
//  - A* seulement pour les longs trajets, direction directe en combat.
//  - journal save/vb_automove_debug.txt : etat, raison, cible, d, portee, visee, bande, tir, direction, but, waypoint.
""" + s[i:]

# ---- b. cerveau v27 -> cerveau v28
b0 = s.index('// ===== Velocity Brawl v27 : Auto Move "BRF" (__VB_BRAIN) =====')
b1 = s.index('// ===== Velocity Brawl v26 : Auto Farm "BRF" (__VB_FARM) =====', b0)
s = s[:b0] + B.rstrip("\n") + "\n\n" + s[b1:]

# ---- c. journal
rep('L.push("Velocity Brawl v27 - journal Auto Move BRF (1 maj/s) "', 'L.push("Velocity Brawl v28 - journal Auto Move BRF (1 maj/s) "')
rep('''      L.push("choix: etat=" + mv.state + " | raison=" + (mv.why || "?") + " | cible=" + (mv.targetId != null ? mv.targetId : "aucune"));''',
'''      L.push("choix: etat=" + mv.state + " | raison=" + (mv.why || "?") + " | cible=" + (mv.targetId != null ? mv.targetId : "aucune") + " | portee=" + Math.round(mv.orng) + " | vise=" + (dt ? Math.round(dt.want) : 0) + " | tir=" + (mv.fire ? "OUI" : "NON"));''')

rep(""" + " | bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) + (dt.visible === false ? " | position memorisee" : ""));""",
    """ + " | bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) + " | los=" + (dt.los ? "oui" : "non") + (dt.visible === false ? " | position memorisee" : ""));""")

DST = os.path.join(HERE, "js", "engine_v28.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
