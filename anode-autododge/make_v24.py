# -*- coding: utf-8 -*-
# make_v24.py : js/engine_v23.js + js/move_v24.js -> js/engine_v24.js
# v24 : journal de debug lisible (save/vb_automove_debug.txt + __VB_DEBUG_TEXT), decouverte large des ennemis
#       (listes connues + scan generique de state, noms de champs seulement), portees apprises des tirs,
#       direction toujours definie.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "js", "engine_v23.js"), encoding="utf-8").read().replace("\r\n", "\n")
P = open(os.path.join(HERE, "js", "planner_v23.js"), encoding="utf-8").read().replace("\r\n", "\n")
M = open(os.path.join(HERE, "js", "move_v24.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:80])
    s = s.replace(a, b)

# a. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v24 : moteur de dodge (Anode natif + Velocity JS) + Auto Move + journal de debug =====
// Base v23 inchangee (menu, 3 moteurs, config, esquive prioritaire, dangers du decor).
// Correctifs Valt (retour jeu v23 "aucun changement, ne garde pas la distance") :
//  1. JOURNAL DE DEBUG (1 mise a jour par seconde) : save/vb_automove_debug.txt + texte en memoire
//     (globalThis.__VB_DEBUG_TEXT). Contenu : Auto Move on/off, moteur, appels et etat des portes du hook
//     (ownOk, gate, pick, shouldDodge, direction appliquee), position/vitesse/rayon du joueur, mode de jeu,
//     portee du brawler joue et sa source, portees des ennemis et leur source, liste des ennemis lus
//     (id, position, distance, portee, champs), dangers du decor, direction Auto Move calculee, but, bande,
//     et si aucun ennemi n'est trouve : noms des champs de state (noms seulement, sans valeurs) ;
//  2. ENNEMIS : lecture dans Enemies, _c2990, Players, _c2915 puis scan generique des listes de state
//     (objets avec position + marqueur d'entite : vie, equipe, pointeur joueur) ; noms des listes lues dans le journal ;
//  3. PORTEES : portee du joueur deduite de ses propres tirs (maxRange), portee d'un ennemi deduite de ses tirs
//     (maxRange) sinon champs de l'ennemi sinon marges de securite (voir move_v24.js) ;
//  4. direction Auto Move toujours definie ; hook : journal ecrit a chaque passage (throttle 1 s).
"""
s = new_head + s[len(old_head):]

# b. helpers : collectEnemies + journal (avant collectAll)
rep("""  function collectAll(state, scanMod, ownPos, ownRad, cfg) {""",
"""  // ---------- v24 : decouverte des ennemis + journal de debug ----------
  function entityPt(o) {
    if (!o || typeof o !== "object") return null;
    try {
      if (typeof o.x === "number" && typeof o.y === "number" && isFinite(o.x) && isFinite(o.y)) return [o.x, o.y];
      if (typeof o[0] === "number" && typeof o[1] === "number" && isFinite(o[0]) && isFinite(o[1])) return [o[0], o[1]];
      var p = o.position || o.pos || o._c2947 || o.Position || null;
      if (p && p !== o) {
        if (typeof p.x === "number" && typeof p.y === "number") return [p.x, p.y];
        if (typeof p[0] === "number" && typeof p[1] === "number") return [p[0], p[1]];
      }
    } catch (_) {}
    return null;
  }
  function entityKeys(o, max) {
    var out = [];
    try { var n = 0; for (var k in o) { if (typeof o[k] === "function") continue; out.push(k); if (++n >= (max || 10)) break; } } catch (_) {}
    return out.join(",");
  }
  function stateKeyNames(state, max) {
    var out = [];
    try { var n = 0; for (var k in state) { out.push(k); if (++n >= (max || 60)) break; } } catch (_) {}
    return out.join(",");
  }
  // Retourne { list: [ennemis], info: "Enemies:2 Players:0 ...", keys: "noms des champs de state" }.
  function collectEnemies(state, ox, oy, orad, look) {
    var out = [], info = {}, seen = [];
    var ownPtr = null, ownTeam = null;
    try { ownPtr = state._c2892 || null; } catch (_) {}
    try { ownTeam = state.ownTeam != null ? state.ownTeam : (state.team != null ? state.team : null); } catch (_) {}
    function addFrom(list, srcName, force) {
      if (!list || typeof list !== "object") { info[srcName] = 0; return; }
      var keys = [], n = 0;
      if (Array.isArray(list)) { for (var i = 0; i < list.length && i < 64; i++) keys.push(i); }
      else { for (var k in list) { if (n++ >= 64) break; keys.push(k); } }
      var valid = 0;
      for (var ki = 0; ki < keys.length; ki++) {
        var kk = keys[ki], o = list[kk];
        if (!o || typeof o !== "object") continue;
        var dup = false;
        for (var si = 0; si < seen.length; si++) if (seen[si] === o) { dup = true; break; }
        if (dup) continue;
        seen.push(o);
        if (ownPtr != null && o === ownPtr) continue;
        if (o.isOwn === true || o.enemy === false || o.own === true) continue;
        var p = entityPt(o);
        if (!p) continue;
        // marqueur d'entite : vie / equipe / pointeur de joueur
        var hasHp = typeof o.hp === "number" || typeof o.health === "number" || typeof o.maxHp === "number" || typeof o.maxHealth === "number";
        var hasTeam = typeof o.team === "number" || typeof o.teamId === "number";
        var hasPlayer = typeof o._c2851 === "function" || typeof o._c2977 === "function" || typeof o._c1147 === "function" || o.isPlayer === true;
        if (!force && !hasHp && !hasTeam && !hasPlayer) continue;
        if (ownTeam != null && o.team != null && o.team === ownTeam && !force) continue;
        var d = Math.hypot(p[0] - ox, p[1] - oy);
        valid++;
        if (d > look + 150) continue;
        var eid = o.id != null ? String(o.id) : (o.uid != null ? String(o.uid) : srcName + "." + kk);
        var er = num(o.radius, num(o.rad, 40));
        var melee = o.melee === true || o.ranged === false;
        var tank = isTankEnemy(o);
        var erng = 0, rngSrc = "aucune";
        var rnames = ["range", "maxRange", "attackRange", "rangeMax", "attackDistance"];
        for (var ri = 0; ri < rnames.length; ri++) { var rv = o[rnames[ri]]; if (typeof rv === "number" && rv > 0 && isFinite(rv)) { erng = rv; rngSrc = rnames[ri]; break; } }
        var ehp = num(o.hp, num(o.health, num(o.hpFrac, -1)));
        var emax = num(o.maxHp, num(o.maxHealth, -1));
        out.push({ x: p[0], y: p[1], dist: d, melee: melee, tank: tank, br: er, range: erng, rngSrc: rngSrc,
          hpFrac: (ehp >= 0 && emax > 0) ? ehp / emax : -1, id: eid, name: o.name || o.brawler || "",
          src: srcName + "." + kk, fields: entityKeys(o, 10), zone: null });
      }
      info[srcName] = valid;
    }
    var used = { Projectiles: 1, _c1012: 1, _c2989: 1, Enemies: 1, _c2990: 1, Players: 1, _c2915: 1,
      Dangers: 1, Hazards: 1, Trains: 1, MapObjects: 1, Decor: 1, Movables: 1, MovingObjects: 1, MapDangers: 1, DecorDangers: 1, WorldDangers: 1, DangerZones: 1, hazards: 1, dangers: 1, mapObjects: 1, decor: 1 };
    addFrom(state.Enemies, "Enemies", true);
    addFrom(state._c2990, "_c2990", true);
    addFrom(state.Players, "Players", false);
    addFrom(state._c2915, "_c2915", false);
    var scanned = 0;
    try {
      for (var sk in state) {
        if (used[sk] || scanned >= 28) continue;
        if (sk.indexOf("__") === 0) continue;
        var v = state[sk];
        if (!v || typeof v !== "object" || v === state) continue;
        if (Array.isArray(v) || Object.prototype.toString.call(v) === "[object Object]") { scanned++; addFrom(v, "state." + sk, false); }
      }
    } catch (_) {}
    var parts = [];
    for (var ik in info) if (info[ik] > 0) parts.push(ik + ":" + info[ik]);
    return { list: out, info: parts.join(" ") || "aucun", keys: stateKeyNames(state, 60) };
  }

  function collectAll(state, scanMod, ownPos, ownRad, cfg) {""")

# c. bloc ennemis : remplacement complet
i0 = s.index("    // ennemis : position + marge (plus large pour les corps-a-corps)")
i1 = s.index("    // v23 : dangers du decor (trains, objets a collision qui font des degats) -> zones d'exclusion")
new_block = """    // v24 : ennemis (listes connues + scan generique de state), portee deduite des tirs
    var edisc = collectEnemies(state, ox, oy, orad, look);
    var eList = edisc.list;
    for (var ei = 0; ei < eList.length; ei++) {
      var e = eList[ei];
      var marginE = e.tank ? 520 : (e.melee ? 130 : 90);
      var rZone = e.br + orad + marginE + (e.range > 0 ? e.range : 0);
      e.r = rZone;
      out.enemies.push(e);
      if (out.zones.length < MAXZ) { var zz = { x: e.x, y: e.y, r: rZone, t0: 1, t1: H, kind: "enemy", dps: 1e6 }; out.zones.push(zz); e.zone = zz; }
    }
    out.enemySrc = edisc.info;
    out.stateKeys = edisc.keys;
    // portees apprises des tirs : maxRange du projectile (le notre -> portee jouee ; ceux des ennemis -> leur portee)
    try {
      var ownPtr = state ? state._c2892 : null;
      for (var li = 0; li < items.length; li++) {
        var L2 = items[li];
        var mr2 = L2.src && L2.src.maxRange > 0 && isFinite(L2.src.maxRange) ? L2.src.maxRange : 0;
        if (!(mr2 > 0)) continue;
        var ownShot = false;
        if (ownPtr != null && L2.owner != null) ownShot = (L2.owner === ownPtr);
        else if (ownPtr == null && L2.src && L2.src._c3011 && L2.src._c3011[0] != null) {
          ownShot = Math.hypot(L2.src._c3011[0] - ox, L2.src._c3011[1] - oy) < 90;
        }
        if (ownShot) {
          if (state && !(state.__vbOwnRange >= mr2)) state.__vbOwnRange = mr2;
          continue;
        }
        if (L2.src && L2.src._c3011) {
          var sx = L2.src._c3011[0], sy = L2.src._c3011[1];
          var bestE = null, bdE = 260;
          for (var ej = 0; ej < out.enemies.length; ej++) { var EE = out.enemies[ej]; var ddE = Math.hypot(EE.x - sx, EE.y - sy); if (ddE < bdE) { bdE = ddE; bestE = EE; } }
          if (bestE && !(bestE.range >= mr2)) {
            bestE.range = mr2; bestE.rngSrc = "tir (maxRange)";
            var nm = bestE.br + orad + (bestE.tank ? 520 : (bestE.melee ? 130 : 90)) + mr2;
            bestE.r = nm; if (bestE.zone) bestE.zone.r = nm;
          }
        }
      }
    } catch (_) {}
"""
s = s[:i0] + new_block + s[i1:]

# d. dispatch : memorise le dernier calcul pour le journal + nettoyage des messages d'erreur
rep("""  var col = null, move = null;
  try {
    col = __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_MOVE.plan(state, col, ownPos, ownSpd, ownRad, cfg);
  } catch (_) { move = null; }""",
"""  var col = null, move = null;
  try {
    col = __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_MOVE.plan(state, col, ownPos, ownSpd, ownRad, cfg);
  } catch (err) {
    move = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
  }
  try {
    globalThis.__VB_LAST = { t: Date.now(), state: state, col: col, move: move, ownPos: ownPos, ownSpd: ownSpd, ownRad: ownRad,
      hz: col ? __VB_ENG.collectHazards(state) : [], err: globalThis.__VB_LAST_ERR || "" };
  } catch (_) {}""")

# d2. bloc __VB_MOVE : remplace par js/move_v24.js
m0 = s.index("var __VB_MOVE = (function () {")
m1 = s.index("// Dispatch : Anode d'abord")
s = s[:m0] + M + chr(10) + s[m1:]

# e. journal de debug : fonction d'ecriture + flush appelable par le hook
i = s.index("// Expose pour les tests Node")
dbg = """// ===== v24 : journal de debug Auto Move (1 mise a jour par seconde) =====
var __VB_DBGM = { t: 0, text: "", n: 0 };
function __vbFmt(v) { return (typeof v === "number" && isFinite(v)) ? String(Math.round(v * 10) / 10) : String(v); }
function __vbDbgPath() {
  try {
    if (typeof globalThis.__VB_AUTO_PATH === "function") {
      var p = globalThis.__VB_AUTO_PATH();
      if (typeof p === "string" && p) return p.replace(/vb_automove\\.txt$/, "vb_automove_debug.txt");
    }
  } catch (_) {}
  return "/data/user/0/com.supercell.brawlstars/save/vb_automove_debug.txt";
}
function __vbDbgText(state, ownPos, ownSpd, ownRad, picked, targetDir) {
  var T = Date.now(), eng = "anode", am = false, H = globalThis.__VB_HOOKDBG || {};
  try { eng = globalThis.__VB_ENGINE || "anode"; } catch (_) {}
  try { am = !!globalThis.__VB_AUTOMOVE; } catch (_) {}
  var L = [];
  var hh = new Date(T), two = function (x) { return (x < 10 ? "0" : "") + x; };
  L.push("Velocity Brawl v24 - journal Auto Move (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
  L.push("AutoMove=" + (am ? "ON" : "OFF") + " | moteur=" + eng + " | hook: appels=" + (H.calls || 0) + " projectiles=" + (H.pCnt == null ? "?" : H.pCnt) +
    " ownOk=" + H.ownOk + " gate=" + H.gate + " pic=" + __vbFmt(picked) + " cible=" + __vbFmt(targetDir) + " shouldDodge=" + H.shouldDodge + " applique=" + __vbFmt(H.applied));
  if (H.lastGate) L.push("hook: " + H.lastGate + (H.err ? " | erreur=" + H.err : ""));
  var last = globalThis.__VB_LAST || {};
  var st = last.state || state;
  var col = last.col, mv = last.move;
  if (ownPos) L.push("joueur: pos=" + Math.round(ownPos[0]) + "," + Math.round(ownPos[1]) + " vitesse=" + __vbFmt(ownSpd) + " rayon=" + __vbFmt(ownRad));
  if (mv) {
    L.push("mode=" + mv.mode + " | classe=" + mv.cls + " | portee jouee=" + __vbFmt(mv.orng) + " (" + mv.orngSrc + ") | but=" + Math.round(mv.goal[0]) + "," + Math.round(mv.goal[1]));
    var dt = mv.dbgT;
    L.push("Auto Move: direction=" + __vbFmt(mv.ang) + (dt ? " | cible=" + dt.id + " d=" + Math.round(dt.d) + " porteeCible=" + __vbFmt(dt.range) + " vise=" + Math.round(dt.want) + " bande=" + Math.round(dt.band[0]) + "-" + Math.round(dt.band[1]) : " | aucune cible"));
  } else if (am) {
    L.push("Auto Move: aucun plan calcule (esquive sans plan ou erreur)" + (last.err ? " : " + last.err : ""));
  } else {
    L.push("Auto Move: OFF (plan non calcule)");
  }
  if (col) {
    L.push("ennemis lus=" + col.enemies.length + " | sources=" + col.enemySrc);
    for (var e = 0; e < col.enemies.length && e < 6; e++) {
      var E = col.enemies[e];
      L.push(" - " + E.id + " pos=" + Math.round(E.x) + "," + Math.round(E.y) + " d=" + Math.round(E.dist) + " portee=" + (E.range > 0 ? __vbFmt(E.range) + " (" + E.rngSrc + ")" : "inconnue") + " | " + E.src + " | champs: " + E.fields);
    }
  } else if (st) {
    L.push("ennemis: pas de collecte (Auto Move inactif)");
  }
  var hz = last.hz || [];
  var hzS = [];
  for (var h = 0; h < hz.length && h < 6; h++) hzS.push(Math.round(hz[h].x) + "," + Math.round(hz[h].y) + " r=" + Math.round(hz[h].r) + (hz[h].moving ? " mobile" : ""));
  L.push("dangers decor=" + hz.length + (hz.length ? " : " + hzS.join(" ; ") : ""));
  if (st) L.push("champs state (" + Object.keys(st).length + "): " + __VB_ENG.stateKeyNames(st, 60));
  if (last.err) L.push("erreur: " + last.err);
  return L.join("\\n") + "\\n";
}
globalThis.__VB_DEBUG_TEXT = "";
globalThis.__VB_DBG_FLUSH__ = function (state, ownPos, ownSpd, ownRad, picked, targetDir) {
  var T = Date.now();
  if (__VB_DBGM.n > 0 && T - __VB_DBGM.t < 1000) return __VB_DBGM.text;
  __VB_DBGM.t = T; __VB_DBGM.n++;
  var txt = "";
  try { txt = __vbDbgText(state, ownPos, ownSpd, ownRad, picked, targetDir); } catch (err) { txt = "journal: erreur " + String(err) + "\\n"; }
  __VB_DBGM.text = txt;
  globalThis.__VB_DEBUG_TEXT = txt;
  try {
    var f = new File(__vbDbgPath(), "w");
    f.write(txt);
    try { f.flush(); } catch (_) {}
    f.close();
  } catch (_) {}
  return txt;
};
try { globalThis.__VB_DBG_FLUSH__(null, null, 0, 0, undefined, undefined); } catch (_) {}

"""
s = s[:i] + dbg + s[i:]

# f. expose le helper pour les tests + noms des champs de state
rep("""    collectAll: collectAll, gridOf: gridOf,""", """    collectAll: collectAll, stateKeyNames: stateKeyNames, gridOf: gridOf,""")
rep("""globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, MOVE: __VB_MOVE, DODGE: __VB_DODGE };""",
"""globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, MOVE: __VB_MOVE, DODGE: __VB_DODGE, DBG: function (s, pos, spd, rad, picked, targetDir) { __VB_DBGM.t = 0; return globalThis.__VB_DBG_FLUSH__(s, pos, spd, rad, picked, targetDir); } };""")

DST = os.path.join(HERE, "js", "engine_v24.js")
open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
