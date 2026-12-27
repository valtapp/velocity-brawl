# -*- coding: utf-8 -*-
# make_v27.py : js/engine_v26.js + js/brain_v27.js -> js/engine_v27.js
# v27 : Auto Move BRF corrige :
#  - ennemis : lecture aussi de l'etat global du mod (vr_405._c2915 / Players / Enemies / _c2990) et
#    acceptation des entrees {target, position, _c2916} (le state de l'Auto Move a Players/_c2915 vides) ;
#  - cerveau v27 (js/brain_v27.js) : patrouille au lieu d'orbite au centre, HUNT vers ennemi connu hors portee,
#    SEARCH corrige, raison du choix (why) ;
#  - journal save/vb_automove_debug.txt : etat, raison, cible (pos, vitesse, vie, bande), but, waypoint, direction.
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v26.js"), encoding="utf-8").read().replace("\r\n", "\n")
B = io.open(os.path.join(HERE, "js", "brain_v27.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:90])
    s = s.replace(a, b)

# ---- a. en-tete
i = s.index("var __VB_ENG = (function () {")
s = """// ===== Velocity Brawl v27 : moteur de dodge + Auto Move BRF corrige + Auto Farm BRF + AIMBOT + X-RAY + journaux =====
// Base v26 inchangee (dodge, planificateur, aimbot, X-Ray, Auto Farm, menu, config).
// Change en v27 (Auto Move BRF "va au centre et tourne dans le vide") :
//  - ennemis : collectEnemies lit aussi l'etat global du mod (vr_405._c2915 / Players / Enemies / _c2990) et
//    accepte les entrees {target, position, _c2916} ; le state du dodge a Players/_c2915 vides en jeu.
//    (l'aimbot et le X-Ray utilisent la meme lecture : ils en profitent aussi)
//  - cerveau v27 (__VB_BRAIN) : ROAM = objectif de mode sinon PATROUILLE (points de carte eloignes, changes
//    a l'arrivee ou apres 3,5 s ; plus d'orbite sans fin autour du centre) ; HUNT vers tout ennemi connu
//    hors portee ; SEARCH vers la derniere position connue (meme proche) ; combatGoal a sa propre ligne de vue.
//  - journal save/vb_automove_debug.txt : ajoute raison du choix, etat, cible (position, vitesse, vie, bande),
//    but, waypoint, direction.
""" + s[i:]

# ---- b. collectEnemies : entrees {target, position, _c2916} + propre pointeur cible
rep("""        if (ownPtr != null && o === ownPtr) continue;
        if (o.isOwn === true || o.enemy === false || o.own === true) continue;""",
"""        if (ownPtr != null && o === ownPtr) continue;
        // v27 : entree du mod {target: pointeur, position: [x,y], _c2916} : sauter le joueur lui-meme
        try {
          if (ownPtr != null && o.target != null && typeof o.target.equals === "function" && typeof ownPtr.equals === "function" && o.target.equals(ownPtr)) continue;
          if (ownPtr != null && o.player === ownPtr) continue;
        } catch (_) {}
        if (o.isOwn === true || o.enemy === false || o.own === true) continue;""")

rep("""        if (!force && !hasHp && !hasTeam && !hasPlayer) continue;""",
"""        // v27 : entree joueur du mod (position + pointeur cible) acceptee meme sans champ hp/team nomme
        var hasModRef = !!(o.position && (o.target != null || o._c2916 != null));
        if (!force && !hasHp && !hasTeam && !hasPlayer && !hasModRef) continue;""")

rep("""    addFrom(state.Players, "Players", false);
    addFrom(state._c2915, "_c2915", false);
    var scanned = 0;""",
"""    addFrom(state.Players, "Players", false);
    addFrom(state._c2915, "_c2915", false);
    // v27 : en jeu, le state de l'Auto Move (vr_430._c2983) garde Players/_c2915 vides : la liste des joueurs
    // est sur l'etat global du mod (vr_405._c2915, vr_405.Players). Memes filtres (ni soi, ni decor).
    try {
      var alts = [];
      if (typeof vr_405 !== "undefined" && vr_405 && vr_405 !== state) alts.push(["vr405", vr_405]);
      if (typeof vr_430 !== "undefined" && vr_430 && vr_430 !== state && (!vr_430._c2983 || vr_430._c2983 !== state)) alts.push(["vr430", vr_430]);
      for (var ai = 0; ai < alts.length; ai++) {
        var AST = alts[ai][1], APFX = alts[ai][0];
        addFrom(AST._c2915, APFX + "._c2915", false);
        addFrom(AST.Players, APFX + ".Players", false);
        addFrom(AST.Enemies, APFX + ".Enemies", false);
        addFrom(AST._c2990, APFX + "._c2990", false);
      }
    } catch (_) {}
    var scanned = 0;""")

# ---- c. brain v26 -> brain v27
b0 = s.index('// ===== Velocity Brawl v26 : Auto Move "BRF" (__VB_BRAIN) =====')
b1 = s.index('// ===== Velocity Brawl v26 : Auto Farm "BRF" (__VB_FARM) =====', b0)
s = s[:b0] + B.rstrip("\n") + "\n\n" + s[b1:]

# ---- d. journal Auto Move : titre v27 + raison / cible / but / waypoint
rep('L.push("Velocity Brawl v26 - journal Auto Move BRF (1 maj/s) "', 'L.push("Velocity Brawl v27 - journal Auto Move BRF (1 maj/s) "')
rep("""    if (mv.brain) L.push("BRF: etat=" + mv.state + " | killaura=" + mv.aura + " | chemin: noeuds=" + mv.nodes + " points=" + mv.pathLen + (dt ? " | score=" + __vbFmt(dt.score) + " type=" + dt.type : ""));""",
"""    if (mv.brain) L.push("BRF: etat=" + mv.state + " | killaura=" + mv.aura + " | chemin: noeuds=" + mv.nodes + " points=" + mv.pathLen + (dt ? " | score=" + __vbFmt(dt.score) + " type=" + dt.type : ""));
    if (mv.brain) {
      L.push("choix: etat=" + mv.state + " | raison=" + (mv.why || "?") + " | cible=" + (mv.targetId != null ? mv.targetId : "aucune"));
      L.push("direction=" + __vbFmt(mv.ang) + " | but=" + Math.round(mv.goal[0]) + "," + Math.round(mv.goal[1]) + " | waypoint=" + Math.round(mv.navGoal[0]) + "," + Math.round(mv.navGoal[1]));
      if (dt) L.push("cible: " + dt.id + " pos=" + Math.round(dt.x) + "," + Math.round(dt.y) + " vitesse=" + __vbFmt(dt.vx) + "," + __vbFmt(dt.vy) + " px/s | d=" + Math.round(dt.d) + " | vie=" + (dt.hpFrac >= 0 ? Math.round(dt.hpFrac * 100) + "%" : "?") + " | bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) + (dt.visible === false ? " | position memorisee" : ""));
    }""")

# ---- e. titre du journal Auto Farm inchange ; ecrit engine_v27
DST = os.path.join(HERE, "js", "engine_v27.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
