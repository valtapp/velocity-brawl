# -*- coding: utf-8 -*-
import os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "js", "engine_v21.js")
dst = os.path.join(HERE, "js", "engine_v22.js")
planner = os.path.join(HERE, "js", "planner_v22.js")
mover = os.path.join(HERE, "js", "move_v22.js")
s = open(src, encoding="utf-8").read().replace("\r\n", "\n")
P = open(planner, encoding="utf-8").read().replace("\r\n", "\n")
M = open(mover, encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert a in s, "introuvable: " + a[:80]
    s = s.replace(a, b, n)

# A. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v22 : moteur de dodge (Anode natif + Velocity JS) + Auto Move =====
// Base v21 inchangee (esquive prioritaire : memes menaces, memes scores, memes 3 moteurs).
// Ajouts :
//  1. collectAll : ennemis enrichis (portee max, Tank / shotgun, vie, identifiant) ; zone de danger =
//     portee ennemie + marge (marge Tank 520 px, corps-a-corps 130 px, sinon 90 px) ;
//  2. Auto Move (__VB_MOVE) : direction desiree + but + directions candidates, ajoutes au planificateur
//     (penalite de distance au but, poids 0.15) pour Velocity ET pour les 32 routes Anode ;
//  3. memoire des ennemis (derniere position + heure + vitesse), vie < 40 % / < 25 %, mode de jeu,
//     jamais de direction nulle ; si l'esquive ne donne rien, la direction Auto Move est rendue.
"""
s = new_head + s[len(old_head):]

# B. liste des Tanks / shotguns + lecture du nom
rep("""  var TURN_COS = 0.99452; // cos(6 deg) par tick : virage max d'une tete chercheuse
""",
"""  var TURN_COS = 0.99452; // cos(6 deg) par tick : virage max d'une tete chercheuse
  // v22 : Tanks / shotguns a degats bruts de proximite (evites avec une marge de securite plus grande)
  var TANKS = { bull: 1, shelly: 1, primo: 1, elprimo: 1, jacky: 1, rosa: 1, darryl: 1, frank: 1, edgar: 1, mortis: 1,
    fang: 1, mico: 1, bibi: 1, kenji: 1, shade: 1, lily: 1, sam: 1, draco: 1, clancy: 1, hank: 1 };
  function normName(v) { return String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function isTankEnemy(e) {
    if (!e) return false;
    if (e.tank === true) return true;
    var n = normName(e.name || e.brawler || e.brawlerName || e.character || e.characterName || e.hero || e.brawlerId);
    return TANKS[n] === 1;
  }
""")

# C. ennemis : portee max, Tank, vie, identifiant
rep("""        var er = num(e.radius, num(e.rad, 40));
        var melee = e.melee === true || e.ranged === false;
        var marginE = melee ? 130 : 90;
        var en = { x: ex, y: ey, r: er + orad + marginE, dist: distE, melee: melee };
        out.enemies.push(en);
        addZone(ex, ey, en.r, 1, H, "enemy", 1e6);""",
"""        var er = num(e.radius, num(e.rad, 40));
        var melee = e.melee === true || e.ranged === false;
        var tank = isTankEnemy(e);
        var erng = num(e.range, num(e.maxRange, num(e.attackRange, num(e.rangeMax, 0))));
        var marginE = tank ? 520 : (melee ? 130 : 90);
        // v22 : zone de danger = portee max de l'ennemi (si connue) + marge (Tank : marge grande)
        var rZone = er + orad + marginE + (erng > 0 ? erng : 0);
        var ehp = num(e.hp, num(e.health, num(e.hpFrac, -1)));
        var emax = num(e.maxHp, num(e.maxHealth, -1));
        var ettl = num(e.ttl, null);
        var eid = e.id != null ? String(e.id) : String(ek);
        var en = { x: ex, y: ey, r: rZone, dist: distE, melee: melee, tank: tank, br: er, range: erng,
          hpFrac: (ehp >= 0 && emax > 0) ? ehp / emax : -1, id: eid, name: e.name || e.brawler || "" };
        out.enemies.push(en);
        addZone(ex, ey, en.r, 1, H, "enemy", 1e6);""")

rep("""    collectAll: collectAll, gridOf: gridOf, tileFlags: tileFlags,""",
    """    collectAll: collectAll, gridOf: gridOf, tileFlags: tileFlags, isTankEnemy: isTankEnemy, normName: normName,""")

# D. Anode : collecte partagee + candidats Auto Move
rep("""  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
      var col = E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return undefined;
      }""",
"""  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!state || !ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var isHoldOrRecent = !!(state._c3050 || state._c3051 && Date.now() - state._c3051 < state._c3052);
      if (!cfg.alwaysDodge && !isHoldOrRecent) return undefined;
      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return move ? move.ang : undefined;
      }""")
rep("""      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32);""",
    """      var scored = __VB_PLAN.bestDirs(col, state._c1012, ownPos[0], ownPos[1], ownRad, speedTick, refAng, cfg, 32, move);""")
rep("""function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  if (!cfg) return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
}""",
"""function __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move) {
  if (!cfg) return undefined;
  return __ANODE.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
}""")

# E. remplace le planificateur + Velocity par la version v22
b1 = "// ===== Planificateur commun v21 : score par degats attendus (roquettes, zones, tetes chercheuses) =====\n"
b2 = "// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.\n"
i1 = s.index(b1); i2 = s.index(b2)
tail_new = """// ===== Velocity (JS) : candidats v20 + affinage fin + Auto Move =====
var __VELOCITY = (function () {
  var E = __VB_ENG, TICK = E.TICK, H = E.H, D2R = E.D2R;
  var P = __VB_PLAN;

  function pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, colIn, move) {
    try {
      if (!ownPos || !(ownSpd > 0) || !(ownRad > 0)) return undefined;
      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) return move ? move.ang : undefined;
      var step = ownSpd * TICK;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var map = P.getFlat(E.gridOf(state));
      var model = P.buildModel(col, ownRad);
      var cur = P.simulate(model, map, ownPos[0], ownPos[1], ownRad, step, refAng * D2R, move);
      if (!move && !cur.wall && cur.dmg <= 0) return undefined; // direction actuelle sans dégâts attendus
      var scored = P.bestDirs(col, map, ownPos[0], ownPos[1], ownRad, step, refAng, cfg, 32, move);
      if (!scored.length) return move ? move.ang : undefined;
      var best = scored[0];
      if (best.diff < 6) {
        if (cur.wall || cur.dmg > 0 || move) return refAng; // sortir d'un mur / d'une zone, ou continuer
        return undefined;
      }
      return best.a;
    } catch (e) { return undefined; }
  }

  return { pick: pick };
})();

function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move) {
  if (!cfg) return undefined;
  return __VELOCITY.pick(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
}

""" + M + """
// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.
// v22 : si l'Auto Move est actif (globalThis.__VB_AUTOMOVE), la direction Auto Move complete une esquive absente.
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "anode";
  try { e = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  var am = false;
  try { am = !!globalThis.__VB_AUTOMOVE; } catch (_) {}
  if (!am) {
    if (e === "velocity") return __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    var a0 = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    if (a0 === undefined) a0 = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg);
    return a0;
  }
  var col = null, move = null;
  try {
    col = __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_MOVE.plan(state, col, ownPos, ownSpd, ownRad, cfg);
  } catch (_) { move = null; }
  var r;
  if (e === "velocity") {
    r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  } else {
    r = __ANODE_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
    if (r === undefined) r = __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg, col, move);
  }
  if (r === undefined && move) r = move.ang;
  return r;
}

// Expose pour les tests Node
globalThis.__VB_COLLECT = function (state, scanMod, ownPos, ownRad, cfg) {
  return __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg || { vision: 10 });
};
globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, MOVE: __VB_MOVE, DODGE: __VB_DODGE };
"""
s = s[:i1] + P + "\n" + tail_new

open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("engine_v22.js:", len(s), "chars")
