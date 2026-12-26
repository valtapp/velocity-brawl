# -*- coding: utf-8 -*-
import os
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "js", "engine_v22.js")
dst = os.path.join(HERE, "js", "engine_v23.js")
planner = os.path.join(HERE, "js", "planner_v23.js")
mover = os.path.join(HERE, "js", "move_v23.js")
s = open(src, encoding="utf-8").read().replace("\r\n", "\n")
P = open(planner, encoding="utf-8").read().replace("\r\n", "\n")
M = open(mover, encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert a in s, "introuvable: " + a[:80]
    s = s.replace(a, b, n)

# A. en-tete
old_head = s[:s.index("var __VB_ENG = (function () {")]
new_head = """// ===== Velocity Brawl v23 : moteur de dodge (Anode natif + Velocity JS) + Auto Move =====
// Base v22 inchangee (esquive prioritaire, menu, 3 moteurs, config).
// Correctifs Valt :
//  1. dangers du decor : collectHazards lit les objets / tuiles / dangers de la carte (trains fixes ou mobiles,
//     objets a collision qui font des degats) ; zones d'exclusion "decor" (1e6) autour, avec trajectoire prevue
//     (vitesse / trajet exposes) pour les objets mobiles, sinon zone autour de la position actuelle ;
//  2. distance de combat : bande 70-80 % de la portee (cible 75 %), orbite 1.04 x cible, recul franc sous la
//     bande, penalite de proximite "near" dans le planificateur (tous modes), direction Auto Move jamais vers
//     l'ennemi quand l'esquive ne donne rien.
"""
s = new_head + s[len(old_head):]

# B. collectHazards + zones dans collectAll
rep("""    // v20 : detection des volees en eventail""",
"""    // v23 : dangers du decor (trains, objets a collision qui font des degats) -> zones d'exclusion
    var D = collectHazards(state);
    for (var di = 0; di < D.length; di++) {
      var HZ = D[di];
      var hzR = HZ.r + orad + 60;
      if (HZ.moving) {
        // trajectoire prevue : une zone par tranche de 5 ticks le long du trajet
        if (Math.hypot(HZ.vx, HZ.vy) > 0) {
          for (var hk = 5; hk <= H; hk += 5) {
            if (HZ.ttl > 0 && hk * TICK > HZ.ttl) break;
            var hpx = HZ.x + HZ.vx * TICK * hk, hpy = HZ.y + HZ.vy * TICK * hk;
            addZone(hpx, hpy, hzR, Math.max(1, hk - 4), Math.min(H, hk + 4), "decor", 1e6);
          }
          continue;
        }
      }
      addZone(HZ.x, HZ.y, hzR, 1, H, "decor", 1e6);
    }
    // v20 : detection des volees en eventail""")

rep("""  // ---------- collecte des menaces, zones, ennemis ----------""",
"""  // ---------- v23 : dangers du decor (trains, objets a collision qui font des degats) ----------
  function ptOf(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return ptOf(v.pos);
    if (v.position) return ptOf(v.position);
    return null;
  }
  function numAny(o, names) {
    for (var i = 0; i < names.length; i++) { var v = o ? o[names[i]] : undefined; if (typeof v === "number" && isFinite(v)) return v; }
    return 0;
  }
  var HAZ_WORDS = /train|minecart|trolley|cart|laser|saw|spike|fire|flame|poison|toxic|gas|acid|fuse|barrel|bomb|danger|hazard|hurt|kill|damage/i;
  function hazRadius(o) { var r = numAny(o, ["r", "radius", "rad", "size", "zoneR"]); return r > 0 ? r : 150; }
  var hzTileGrid = null, hzTileVal = null; // cache : tuiles dangereuses d'une carte (scan 80x80 fait une fois)
  // Retourne [{x, y, r, vx, vy, moving, ttl}] : objets / tuiles / dangers de la carte qui font des degats.
  function collectHazards(state) {
    var out = [];
    if (!state) return out;
    function addHaz(x, y, r, o) {
      if (typeof x !== "number" || typeof y !== "number" || !isFinite(x) || !isFinite(y)) return;
      if (!(r > 0)) r = 150;
      var h = { x: x, y: y, r: r, vx: 0, vy: 0, moving: false, ttl: 0 };
      var ttl = numAny(o, ["ttl", "life", "remain", "duration"]);
      if (ttl > 0) h.ttl = ttl;
      var sp = numAny(o, ["speed", "vel", "moveSpeed"]);
      var ang = numAny(o, ["dir", "direction", "heading", "angle"]);
      var vx = numAny(o, ["vx", "velX", "speedX"]), vy = numAny(o, ["vy", "velY", "speedY"]);
      var p0 = ptOf(o && (o.from || o.start || o.p0 || o.src));
      var p1 = ptOf(o && (o.to || o.end || o.p1 || o.dst || o.target));
      var path = o && (o.path || o.route || o.points || o.waypoints);
      if (!vx && !vy && sp > 0) {
        if (p0 && p1) { var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dl = Math.hypot(dx, dy) || 1; vx = dx / dl * sp; vy = dy / dl * sp; }
        else if (path && path.length >= 2) {
          var best = 0, bd = 1e18;
          for (var pi = 0; pi < path.length - 1; pi++) { var q = ptOf(path[pi]); if (!q) continue; var dq = Math.hypot(q[0] - x, q[1] - y); if (dq < bd) { bd = dq; best = pi; } }
          var q0 = ptOf(path[best]), q1 = ptOf(path[best + 1] || path[0]);
          if (q0 && q1) { var ex2 = q1[0] - q0[0], ey2 = q1[1] - q0[1], el = Math.hypot(ex2, ey2) || 1; vx = ex2 / el * sp; vy = ey2 / el * sp; }
        } else { var ar = ang * D2R; vx = Math.cos(ar) * sp; vy = Math.sin(ar) * sp; }
      } else if (!vx && !vy && p0 && p1) {
        // deplacement expose seulement par from / to : vitesse par defaut 600 px/s
        var dx2 = p1[0] - p0[0], dy2 = p1[1] - p0[1], dl2 = Math.hypot(dx2, dy2) || 1;
        vx = dx2 / dl2 * 600; vy = dy2 / dl2 * 600;
      }
      if (vx || vy) {
        h.vx = vx; h.vy = vy; h.moving = true;
        if (!h.ttl && p1) { var L = Math.hypot(p1[0] - x, p1[1] - y); if (L > 0) h.ttl = L / (Math.hypot(vx, vy) || 1); }
      }
      out.push(h);
    }
    function scanList(list, trusted) {
      if (!list || typeof list !== "object") return;
      var n = 0;
      for (var k in list) {
        if (n++ > 64) break;
        var o = list[k];
        if (!o || typeof o !== "object") continue;
        var p = ptOf(o);
        if (!p) continue;
        var nm = String(o.name || o.type || o.kind || o.kindName || "");
        var explicit = trusted || o.danger === true || o.hazard === true || o.hurt === true || o.damage > 0 || o.dps > 0 || HAZ_WORDS.test(nm);
        if (!explicit) continue;
        addHaz(p[0], p[1], hazRadius(o), o);
      }
    }
    // listes de dangers / trains : entrees acceptees directement ; objets generiques : marqueur requis
    var trustedKeys = ["Dangers", "Hazards", "MapDangers", "DecorDangers", "WorldDangers", "DangerZones", "Trains", "hazards", "dangers"];
    for (var ki = 0; ki < trustedKeys.length; ki++) { try { scanList(state[trustedKeys[ki]], true); } catch (_) {} }
    var keys = ["Movables", "MovingObjects", "MapObjects", "Decor", "mapObjects", "decor"];
    for (var kj = 0; kj < keys.length; kj++) { try { scanList(state[keys[kj]], false); } catch (_) {} }
    // tuiles de la carte marquees dangereuses (resultat mis en cache par objet grille)
    try {
      var grid = state._c1012;
      if (grid) {
        var tiles = null;
        if (hzTileGrid === grid && hzTileVal) tiles = hzTileVal;
        else {
          tiles = [];
          var b = grid.__bounds || {};
          var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
          if (tx > 80) tx = 80; if (ty > 80) ty = 80;
          for (var x = 0; x < tx; x++) {
            var col = grid[x]; if (!col) continue;
            for (var y = 0; y < ty; y++) {
              var t = col[y]; if (!t || typeof t !== "object") continue;
              var dg = t.hazard === true || t.danger === true || t.hurt === true || t.isDanger === true || t.deadly === true ||
                (typeof t.damage === "number" && t.damage > 0) || (typeof t.dps === "number" && t.dps > 0);
              if (!dg) continue;
              var tp = ptOf(t) || [x * TILE + 150, y * TILE + 150];
              tiles.push({ x: tp[0], y: tp[1], r: hazRadius(t), vx: 0, vy: 0, moving: false, ttl: 0 });
            }
          }
          hzTileGrid = grid; hzTileVal = tiles;
        }
        for (var ti = 0; ti < tiles.length; ti++) out.push(tiles[ti]);
      }
    } catch (_) {}
    return out;
  }

  // ---------- collecte des menaces, zones, ennemis ----------""")

rep("""    collectAll: collectAll, gridOf: gridOf, tileFlags: tileFlags, isTankEnemy: isTankEnemy, normName: normName,""",
    """    collectAll: collectAll, gridOf: gridOf, tileFlags: tileFlags, isTankEnemy: isTankEnemy, normName: normName, collectHazards: collectHazards,""")

# C. planificateur v23 + Auto Move v23
b1 = "// ===== Planificateur commun v22 : score degats attendus + Auto Move (but + candidats) =====\n"
b2 = "// ===== Velocity (JS) : candidats v20 + affinage fin + Auto Move =====\n"
i1 = s.index(b1); i2 = s.index(b2)
s = s[:i1] + P + "\n" + s[i2:]

b3 = "// ===== Auto Move v22 : deplacement automatique (direction desiree + candidats pour l'esquive) =====\n"
b4 = "// Dispatch : Anode d'abord ; Velocity prend le relais dans TOUS les modes si Anode ne donne rien.\n"
j1 = s.index(b3); j2 = s.index(b4)
s = s[:j1] + M + "\n" + s[j2:]

open(dst, "w", encoding="utf-8", newline="\n").write(s)
print("engine_v23.js:", len(s), "chars")
