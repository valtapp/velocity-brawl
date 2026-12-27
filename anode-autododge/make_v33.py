# -*- coding: utf-8 -*-
# make_v33.py : js/engine_v30.js -> js/engine_v33.js
# v33 :
#  - Auto Farm BRF retire (code, flag, tick, API) ;
#  - Auto Move BRF renomme Auto Move (journal) ;
#  - esquive : plus de choix de moteur (Anode + Velocity par defaut) ;
#  - performance : scan des ennemis partage par image (collectShared), dangers du decor reutilises,
#    tampons A* reutilises + cache de chemin, journaux de debug sur demande seulement (__VB_DEBUG / vb_debug.on).
# Moteur v28 inchange par ailleurs.
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v30.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:100])
    s = s.replace(a, b)

# ---------- 1. en-tete ----------
rep("// ===== Velocity Brawl v30 : moteur de dodge + Auto Move BRF + Auto Farm BRF + AIMBOT + X-RAY + journaux (moteur v28 inchange, interface v30 : etat relu dans les vrais flags) =====",
    "// ===== Velocity Brawl v33 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY (moteur v28 inchange ; Auto Farm retire ; journaux sur demande ; scan partage) =====")

# ---------- 2. scan partage + dangers reutilises (dans __VB_ENG) ----------
rep("""  function collectAll(state, scanMod, ownPos, ownRad, cfg) {
    var now = Date.now();""",
"""  // v33 : scan partage par image entre aimbot, X-Ray et Auto Move (meme state, meme position, < 25 ms).
  var scanCache = { state: null, ox: 0, oy: 0, rad: 0, look: 0, t: 0, res: null, scans: 0, reuse: 0 };
  function collectShared(state, scanMod, ownPos, ownRad, cfg) {
    if (!state || !ownPos) return collectAll(state, scanMod, ownPos, ownRad, cfg);
    var now = Date.now();
    var ox = ownPos[0], oy = ownPos[1], orad = ownRad > 0 ? ownRad : OWN_R;
    var look = 300 * (cfg && cfg.vision > 0 ? cfg.vision : 10);
    var c = scanCache;
    if (c.res && c.state === state && c.look === look && Math.abs(c.ox - ox) <= 2 && Math.abs(c.oy - oy) <= 2 && Math.abs(c.rad - orad) <= 2 && now - c.t <= 25) {
      c.reuse++;
      return c.res;
    }
    var res = collectAll(state, scanMod, ownPos, ownRad, cfg);
    c.state = state; c.ox = ox; c.oy = oy; c.rad = orad; c.look = look; c.t = now; c.res = res; c.scans++;
    return res;
  }
  function scanStats() { return { scans: scanCache.scans, reuse: scanCache.reuse }; }
  function scanReset() { scanCache.res = null; scanCache.state = null; scanCache.scans = 0; scanCache.reuse = 0; }

  function collectAll(state, scanMod, ownPos, ownRad, cfg) {
    var now = Date.now();""")

rep("""    var D = collectHazards(state);
    for (var di = 0; di < D.length; di++) {""",
"""    var D = collectHazards(state);
    out.hazardsRaw = D;
    for (var di = 0; di < D.length; di++) {""")

rep("""    collectAll: collectAll, stateKeyNames: stateKeyNames,""",
"""    collectAll: collectAll, collectShared: collectShared, scanStats: scanStats, scanReset: scanReset, stateKeyNames: stateKeyNames,""")

# ---------- 3. journaux de debug sur demande seulement ----------
rep("""// ===== Anode (natif) : pont vers libanode_autododge.so =====""",
"""// ===== VB v33 : journaux de debug sur demande seulement =====
// Rien n'est ecrit (et aucun texte n'est construit) tant que le debug n'est pas demande :
//   - globalThis.__VB_DEBUG = true, ou
//   - fichier save/vb_debug.on present.
// Les fonctions DBG explicites (tests) forcent l'ecriture.
var __VB_DEBUG_ON = null;
function __vbDebugWanted() {
  if (__VB_DEBUG_ON !== null) return __VB_DEBUG_ON;
  var on = false;
  try { on = globalThis.__VB_DEBUG === true; } catch (_) {}
  if (!on) { try { var d = new File("/data/user/0/com.supercell.brawlstars/save/vb_debug.on", "r"); on = !!d.exists(); } catch (_) { on = false; } }
  __VB_DEBUG_ON = on;
  return on;
}
function __vbDebugForce(fn) {
  var old = __VB_DEBUG_ON;
  __VB_DEBUG_ON = true;
  try { return fn(); } finally { __VB_DEBUG_ON = old; }
}
globalThis.__VB_DEBUG_RESET = function () { __VB_DEBUG_ON = null; };

// ===== Anode (natif) : pont vers libanode_autododge.so =====""")

# ---------- 4. __VB_DODGE : plus d'Auto Farm, moteur "both", scan partage, dangers reutilises ----------
rep("""// v26 : si l'Auto Move BRF est actif (globalThis.__VB_AUTOMOVE), __VB_BRAIN.plan donne la direction et
// alimente l'esquive. L'Auto Farm BRF lit l'etat une fois par appel (__VB_FARM_TICK).
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  try { if (typeof globalThis.__VB_FARM_TICK === "function") globalThis.__VB_FARM_TICK(state); } catch (_) {}
  var e = "anode";
  try { e = globalThis.__VB_ENGINE || "anode"; } catch (_) {}""",
"""// v26 : si l'Auto Move est actif (globalThis.__VB_AUTOMOVE), __VB_BRAIN.plan donne la direction et
// alimente l'esquive.
// v33 : Auto Farm retire ; moteur par defaut = "both" (Anode + Velocity) ; scan des ennemis partage.
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {
  var e = "both";
  try { e = globalThis.__VB_ENGINE || "both"; } catch (_) {}""")

rep("""    col = __VB_ENG.collectAll(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg);""",
"""    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg);""")

rep("""      hz: col ? __VB_ENG.collectHazards(state) : [], err: globalThis.__VB_LAST_ERR || "" };""",
"""      hz: (move && move.hzList) ? move.hzList : [], err: globalThis.__VB_LAST_ERR || "" };""")

# ---------- 5. journal Auto Move : renomme + sur demande ----------
rep('L.push("Velocity Brawl v30 - journal Auto Move BRF (1 maj/s) "',
    'L.push("Velocity Brawl v33 - journal Auto Move (1 maj/s) "')

rep("""globalThis.__VB_DBG_FLUSH__ = function (state, ownPos, ownSpd, ownRad, picked, targetDir) {
  var T = Date.now();""",
"""globalThis.__VB_DBG_FLUSH__ = function (state, ownPos, ownSpd, ownRad, picked, targetDir) {
  if (!__vbDebugWanted()) return "";
  var T = Date.now();""")

rep("""globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, DODGE: __VB_DODGE, DBG: function (s, pos, spd, rad, picked, targetDir) { __VB_DBGM.t = 0; return globalThis.__VB_DBG_FLUSH__(s, pos, spd, rad, picked, targetDir); } };""",
"""globalThis.__VB_TEST = { ANODE: __ANODE, VELOCITY: __VELOCITY, ENG: __VB_ENG, PLAN: __VB_PLAN, DODGE: __VB_DODGE, DBG: function (s, pos, spd, rad, picked, targetDir) { return __vbDebugForce(function () { __VB_DBGM.t = 0; __VB_DBGM.n = 0; return globalThis.__VB_DBG_FLUSH__(s, pos, spd, rad, picked, targetDir); }); } };""")

# ---------- 6. aimbot : journal sur demande, scan partage ----------
rep("""  function dbgWrite(st, force) {
    var T = nowMs();
    if (!force && mem.dbgT && T - mem.dbgT < 1000) return mem.dbgText;""",
"""  function dbgWrite(st, force) {
    if (!force && !__vbDebugWanted()) return mem.dbgText;
    var T = nowMs();
    if (!force && mem.dbgT && T - mem.dbgT < 1000) return mem.dbgText;""")

rep("""            var col = E.collectAll(st, null, pos, 40, { vision: 10 });
            mem.col = col;""",
"""            var col = E.collectShared ? E.collectShared(st, null, pos, 40, { vision: 10 }) : E.collectAll(st, null, pos, 40, { vision: 10 });
            mem.col = col;""")

rep("""  try { install(); } catch (_) {}
  try { dbgWrite(null, true); } catch (_) {}
  return api;""",
"""  try { install(); } catch (_) {}
  try { dbgWrite(null, false); } catch (_) {}
  return api;""")

# ---------- 7. cerveau Auto Move : tampons A* reutilises, cache de chemin, stats, dangers reutilises ----------
rep("""  var lastState2 = { ang: null }, strafeDir = 1;
""",
"""  var lastState2 = { ang: null }, strafeDir = 1;
  // v33 : mesure d'appels (tests / diagnostic)
  var stats = { plan: 0, pathCalls: 0, pathReuse: 0 };
  // v33 : cache du dernier chemin A* (meme grille, memes tuiles de depart/arrivee, moins de 300 ms)
  var pathCache = { grid: null, sx: -1, sy: -1, gx: -1, gy: -1, t: 0, res: null };
  // v33 : tampons A* reutilises (80 x 80 tuiles max) : plus d'allocation de 4 tableaux par appel
  var _aN = 80 * 80;
  var _gScore = new Float32Array(_aN), _fScore = new Float32Array(_aN), _came = new Int32Array(_aN), _closed = new Uint8Array(_aN), _heap = new Int32Array(_aN + 8);
""")

rep("""    var N = tx * ty;
    var gScore = new Float32Array(N); gScore.fill(1e9);
    var fScore = new Float32Array(N); fScore.fill(1e9);
    var came = new Int32Array(N); came.fill(-1);
    var closed = new Uint8Array(N);""",
"""    var N = tx * ty;
    if (N > _aN) return { path: [], nodes: 0 };
    stats.pathCalls++;
    var gScore = _gScore, fScore = _fScore, came = _came, closed = _closed;
    gScore.fill(1e9, 0, N); fScore.fill(1e9, 0, N); came.fill(-1, 0, N); closed.fill(0, 0, N);""")

rep("""    // tas binaire simple (indices de tuiles, priorite f)
    var heap = [], hn = 0;""",
"""    // tas binaire simple (indices de tuiles, priorite f) : tampon reutilise
    var heap = _heap, hn = 0;""")

rep("""    var hz = [];
    try { hz = E.collectHazards(state) || []; } catch (_) { hz = []; }""",
"""    var hz = [];
    try { hz = (col && col.hazardsRaw) || E.collectHazards(state) || []; } catch (_) { hz = []; }""")

rep("""  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();""",
"""  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    stats.plan++;""")

rep("""    if (needPath) {
      try { pathRes = findPath(grid, ox, oy, goal[0], goal[1], gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
      waypoint = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
    }""",
"""    if (needPath) {
      // v33 : A* recalcule seulement si la grille, la tuile de depart ou la tuile d'arrivee change (ou apres 300 ms)
      var pc = pathCache;
      var gtx = Math.floor(goal[0] / TILE), gty = Math.floor(goal[1] / TILE);
      var stx = Math.floor(ox / TILE), sty = Math.floor(oy / TILE);
      if (pc.res && pc.grid === grid && pc.gx === gtx && pc.gy === gty && pc.sx === stx && pc.sy === sty && (now - pc.t) < 300 && pc.res.path.length > 0) {
        pathRes = { path: pc.res.path, nodes: 0 };
        stats.pathReuse++;
      } else {
        try { pathRes = findPath(grid, ox, oy, goal[0], goal[1], gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
        if (pathRes.path.length > 0 || !pc.res) { pc.grid = grid; pc.sx = stx; pc.sy = sty; pc.gx = gtx; pc.gy = gty; pc.t = now; pc.res = pathRes; }
      }
      waypoint = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
    }""")

rep("""      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored };""",
"""      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored, hzList: hz };""")

rep("""  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    reset: function () { memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null }; strafeDir = 1; orbitDir = 1; },""",
"""  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    stats: stats, pathStats: function () { return { plan: stats.plan, pathCalls: stats.pathCalls, pathReuse: stats.pathReuse }; },
    statsReset: function () { stats.plan = 0; stats.pathCalls = 0; stats.pathReuse = 0; pathCache.res = null; pathCache.grid = null; },
    reset: function () { memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null }; strafeDir = 1; orbitDir = 1; pathCache.res = null; pathCache.grid = null; },""")

# ---------- 8. Auto Farm BRF : suppression complete ----------
a = s.index('// ===== Velocity Brawl v26 : Auto Farm "BRF" (__VB_FARM) =====')
b = s.index("globalThis.__VB_BRAIN = __VB_BRAIN;")
s = s[:a] + s[b:]

rep("""globalThis.__VB_BRAIN = __VB_BRAIN;
globalThis.__VB_FARM = __VB_FARM;
try { globalThis.__VB_TEST.BRAIN = __VB_BRAIN; globalThis.__VB_TEST.FARM = __VB_FARM; } catch (_) {}""",
"""globalThis.__VB_BRAIN = __VB_BRAIN;
try { globalThis.__VB_TEST.BRAIN = __VB_BRAIN; } catch (_) {}""")

# securite : plus aucune reference a l'Auto Farm dans le moteur
for bad in ["__VB_FARM", "vb_farm", "farm_v26", "Auto Farm BRF", "Auto Move BRF"]:
    if bad in s:
        raise SystemExit("reste une reference interdite dans engine_v33: " + bad)

DST = os.path.join(HERE, "js", "engine_v33.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
