# -*- coding: utf-8 -*-
# make_brain28.py : js/brain_v27.js (prefixe utilitaires + A*) + js/tail_v28.txt -> js/brain_v28.js
import io
s = io.open("js/brain_v27.js", encoding="utf-8").read().replace("\r\n", "\n")
tail = io.open("js/tail_v28.txt", encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90])
    s = s.replace(a, b)

# a. en-tete
i = s.index("var __VB_AUTOMOVE = false;")
s = '''// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====
// Base v27 + comportement de jeu apres test en jeu ("mouvements bizarres, pas d'intelligence de jeu") :
//  1. Cible verrouillee : la cible choisie est gardee targetHoldMs (700 ms) tant qu'elle reste valide
//     (visible et a portee) ; plus de changement de cible a chaque image.
//  2. Portee de combat selon le brawler : longue portee (>= 1600) = 80 % de la portee, moyenne = 66 %, corps a
//     corps = rayon + 150 ; contre un tank / corps a corps : au moins 85 %. Bande avec hysteresis (half 140 px,
//     ecart dans la bande = strafe a distance constante, jamais de va-et-vient sur la borne).
//  3. Direction lissee : rotation maximale par image (maxTurn 22 deg, 32 deg en combat/fuite) ; un changement
//     de but ne fait plus sauter la direction. Anti-blocage : inverse le sens de strafe au plus 1 fois / 0,9 s.
//  4. Recule si vie basse (< 40 % avec ennemi proche), vie tres basse (< 25 %), ou contre un tank / corps a
//     corps a moins de 60 % de la portee avec moins de 70 % de vie.
//  5. A* seulement pour les longs trajets (ROAM / HUNT / SEARCH / RETREAT / GAS > 320 px ou mur sur le trajet) ;
//     en combat, direction directe (pas de recalcul de chemin qui tremble).
//  6. Priorite au combat quand un ennemi est a portee et visible (fire=true si ligne de vue et d <= portee),
//     sinon objectif du mode (gemmes, ballon, zone, coffre, gaz), sinon patrouille.
//  7. Journal : etat, raison, cible, distance, portee du brawler, distance visee, bande, direction, but, waypoint.
//  Meme flag __VB_AUTOMOVE, meme fichier save/vb_automove.txt, meme API __VB_SET_AUTOMOVE.
''' + s[i:]

# b. options
rep("    gasMargin: 0.9        // on est \"hors zone\" au-dela de 90 % du rayon sur\n",
    "    gasMargin: 0.9,       // on est \"hors zone\" au-dela de 90 % du rayon sur\n    targetHoldMs: 700,    // v28 : cible gardee au moins 700 ms tant qu'elle reste valide\n    maxTurn: 22,          // v28 : rotation max par image (deg)\n    maxTurnFast: 32       // v28 : rotation max en combat / fuite (deg)\n")

# c. variables d'etat
rep('  var patrol = { goal: null, idx: -1, t: 0 };',
    '  var patrol = { goal: null, idx: -1, t: 0 };\n  var lastState2 = { ang: null }, strafeDir = 1;')

# d. remplace a partir de KillAura
j = s.index("  // ---------- KillAura (etat d'attaque, comme BRF) ----------")
s = s[:j] + tail

io.open("js/brain_v28.js", "w", encoding="utf-8", newline="\n").write(s)
print("brain_v28 written", len(s))
