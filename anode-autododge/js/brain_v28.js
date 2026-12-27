// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====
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
var __VB_AUTOMOVE = false;
(function () {
  function amPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_automove.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_automove.txt";
  }
  if (typeof globalThis.__VB_AUTO_PATH !== "function") globalThis.__VB_AUTO_PATH = amPath;
  try {
    var f = new File(amPath(), "r");
    var t = "";
    try { t = String(f.readText()); } catch (_) { try { t = String(f.readBytes(16)); } catch (_) { t = ""; } }
    try { f.close(); } catch (_) {}
    t = t.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    if (t === "on" || t === "true" || t === "1" || t === "actif") __VB_AUTOMOVE = true;
  } catch (_) {}
  globalThis.__VB_AUTOMOVE = __VB_AUTOMOVE;
  globalThis.__VB_SET_AUTOMOVE = function (on) {
    __VB_AUTOMOVE = !!on;
    globalThis.__VB_AUTOMOVE = __VB_AUTOMOVE;
    try {
      var f2 = new File(amPath(), "w");
      f2.write(__VB_AUTOMOVE ? "on" : "off");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return __VB_AUTOMOVE;
  };
})();

var __VB_BRAIN = (function () {
  var E = __VB_ENG, P = __VB_PLAN, D2R = E.D2R, R2D = E.R2D, TILE = 300;
  var DEFAULTS = {
    range: 1800,          // portee si les donnees du jeu manquent (px)
    lowHp: 0.40, veryLowHp: 0.25,
    lowEnemyHp: 0.35, lowEnemyAbs: 2200,
    memMs: 6000,          // memoire ennemie (ms)
    bulletSpeed: 2200,    // vitesse de balle supposee pour le point anticipe (px/s)
    maxLeadT: 1.2,        // avance max (s)
    losStep: 30,          // pas du controle de ligne de vue (px)
    losMargin: 14,        // marge laterale du controle de ligne de vue (px, comme BRF)
    holdBonus: 5,         // bonus cible en cours (comme BRF)
    holdMs: 1500,
    searchNodes: 2500,    // limite A*
    gasMargin: 0.9,       // on est "hors zone" au-dela de 90 % du rayon sur
    targetHoldMs: 700,    // v28 : cible gardee au moins 700 ms tant qu'elle reste valide
    maxTurn: 22,          // v28 : rotation max par image (deg)
    maxTurnFast: 32       // v28 : rotation max en combat / fuite (deg)
  };
  var opts = {};
  for (var dk in DEFAULTS) opts[dk] = DEFAULTS[dk];
  try {
    var uo = globalThis.__VB_BRAIN_OPTS;
    if (uo) for (var uk in DEFAULTS) if (typeof uo[uk] === "number" && isFinite(uo[uk])) opts[uk] = uo[uk];
  } catch (_) {}
  var memory = {}, lastTarget = null, lastT = 0, orbitDir = 1, lastState = null, lastMapSig = "";
  var patrol = { goal: null, idx: -1, t: 0 };
  var lastState2 = { ang: null }, strafeDir = 1;

  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function normMode(state) {
    var v = null;
    try {
      v = state.mode || state.gameMode || state.Mode || state.modeName || null;
      if (v == null && state._c2989) v = state._c2989.BattleMode || state._c2989.mode || state._c2989.gameMode || null;
      if (v == null) v = state.BattleMode || null;
      if (v == null && state.game && typeof state.game === "object") v = state.game.mode || state.game.name || null;
    } catch (_) {}
    if (v && typeof v === "object") v = v.name || v.id || v.type || null;
    if (typeof v === "number") v = null;
    var s = String(v == null ? "" : v).toLowerCase().replace(/[^a-z]/g, "");
    if (!s) return "generic";
    if (s.indexOf("gem") >= 0) return "gemgrab";
    if (s.indexOf("ball") >= 0) return "brawlball";
    if (s.indexOf("heist") >= 0 || s.indexOf("safe") >= 0) return "heist";
    if (s.indexOf("hot") >= 0) return "hotzone";
    if (s.indexOf("knock") >= 0 || s.indexOf("hors") >= 0 || s.indexOf("bounty") >= 0) return "knockout";
    if (s.indexOf("showdown") >= 0 || s.indexOf("survival") >= 0 || s.indexOf("solo") >= 0 || s.indexOf("duo") >= 0) return "showdown";
    return "generic";
  }
  function ownRangeOf(state) {
    var out = 0, src = "defaut";
    try {
      if (typeof state.__vbOwnRange === "number" && state.__vbOwnRange > 0 && isFinite(state.__vbOwnRange)) { out = state.__vbOwnRange; src = "tir joueur (maxRange)"; }
      if (!out) {
        var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
        var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
        for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) { out = c[i]; src = "state." + nm[i]; break; }
      }
      if (!out) {
        var ow = state.own;
        if (ow && typeof ow === "object") {
          var c2 = [ow.range, ow.attackRange, ow.rangeMax];
          for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) { out = c2[j]; src = "state.own"; break; }
        }
      }
    } catch (_) {}
    if (!out) out = opts.range;
    try { state.__vbOwnSrc = src; } catch (_) {}
    return out;
  }
  function hpFracOf(state) {
    try {
      var a = state.ownHp != null ? state.ownHp : (state.hp != null ? state.hp : null);
      var b = state.ownMaxHp != null ? state.ownMaxHp : (state.maxHp != null ? state.maxHp : null);
      if (a != null && b > 0) return Math.max(0, Math.min(1, a / b));
      var f = state.ownHpFrac != null ? state.ownHpFrac : state.hpFrac;
      if (typeof f === "number" && isFinite(f)) return Math.max(0, Math.min(1, f));
    } catch (_) {}
    return 1;
  }
  function reloadingOf(state) {
    try { return state.ownReloading === true || state.reloading === true || state.ownAmmo === 0 || state.ammo === 0; } catch (_) { return false; }
  }
  function mapCenterOf(state) {
    try {
      var mc = pt(state.mapCenter);
      if (mc) return mc;
      var ms = state.mapSize;
      if (ms && ms.w > 0 && ms.h > 0) return [ms.w / 2, ms.h / 2];
      if (ms && ms[0] > 0 && ms[1] > 0) return [ms[0] / 2, ms[1] / 2];
      var g = E.gridOf(state);
      if (g && g.__bounds && g.__bounds.w > 0 && g.__bounds.h > 0) return [g.__bounds.w * TILE / 2, g.__bounds.h * TILE / 2];
    } catch (_) {}
    return [0, 0];
  }
  function wallFree(state, ox, oy, orad, step, ang, ticks) {
    var grid = E.gridOf(state);
    if (!grid) return true;
    try { return !P.dirBlocked(grid, ox, oy, orad, step, ang * D2R, ticks); } catch (_) { return true; }
  }
  function hazardFree(hz, ox, oy, orad, step, ang, ticks) {
    if (!hz || !hz.length) return true;
    var ux = Math.cos(ang * D2R), uy = Math.sin(ang * D2R);
    for (var t = 1; t <= ticks; t++) {
      var px = ox + ux * step * t, py = oy + uy * step * t;
      for (var i = 0; i < hz.length; i++) {
        var H = hz[i];
        var ts = t * E.TICK;
        if (H.ttl > 0 && ts > H.ttl) continue;
        var hx = H.x + H.vx * ts, hy = H.y + H.vy * ts;
        if (Math.hypot(px - hx, py - hy) < H.r + orad + 60) return false;
      }
    }
    return true;
  }
  function freeAngle(state, hz, ox, oy, orad, step, ang, ticks) {
    var offs = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];
    for (var i = 0; i < offs.length; i++) {
      var a = ang + offs[i];
      if (wallFree(state, ox, oy, orad, step, a, ticks) && hazardFree(hz, ox, oy, orad, step, a, ticks)) return a;
    }
    return ang + 180;
  }
  function tileBlocked(grid, x, y) { return E.isBlocked(grid, Math.floor(x / TILE), Math.floor(y / TILE)); }
  // Ligne de vue : aucun mur entre (x0,y0) et (x1,y1), avec marge laterale (comme BRF, 14 px).
  function losFree(grid, x0, y0, x1, y1, margin) {
    if (!grid) return true;
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    if (!(d > 0)) return true;
    var m = margin == null ? opts.losMargin : margin;
    var ux = dx / d, uy = dy / d, px = -uy * m, py = ux * m;
    var n = Math.ceil(d / opts.losStep);
    for (var i = 2; i < n; i++) {
      var f = i / n, x = x0 + dx * f, y = y0 + dy * f;
      if (tileBlocked(grid, x, y)) return false;
      if (m > 0 && (tileBlocked(grid, x + px, y + py) || tileBlocked(grid, x - px, y - py))) return false;
    }
    return true;
  }
  // ---------- grille : A* (8 directions) avec evasion du gaz ----------
  function tileOf(grid, x, y) {
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var ix = Math.floor(x / TILE), iy = Math.floor(y / TILE);
    return [Math.max(0, Math.min(tx - 1, ix)), Math.max(0, Math.min(ty - 1, iy)), tx, ty];
  }
  function nearestFreeTile(grid, ix, iy, tx, ty, maxR) {
    if (ix < 0 || iy < 0 || ix >= tx || iy >= ty) return null;
    if (!E.isBlocked(grid, ix, iy)) return [ix, iy];
    for (var r = 1; r <= (maxR || 6); r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var nx = ix + dx, ny = iy + dy;
          if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
          if (!E.isBlocked(grid, nx, ny)) return [nx, ny];
        }
      }
    }
    return null;
  }
  // Retourne { path: [[x,y],...], nodes } ; path vide si pas de chemin.
  function findPath(grid, sx, sy, gx, gy, gas) {
    if (!grid) return { path: [], nodes: 0 };
    var s = tileOf(grid, sx, sy), g = tileOf(grid, gx, gy);
    var tx = s[2], ty = s[3];
    var st = nearestFreeTile(grid, s[0], s[1], tx, ty, 3);
    var gl = nearestFreeTile(grid, g[0], g[1], tx, ty, 6);
    if (!st || !gl) return { path: [], nodes: 0 };
    var N = tx * ty;
    var gScore = new Float32Array(N); gScore.fill(1e9);
    var fScore = new Float32Array(N); fScore.fill(1e9);
    var came = new Int32Array(N); came.fill(-1);
    var closed = new Uint8Array(N);
    function openOut(ix, iy) {
      if (!gas || !(gas.r > 0)) return false;
      return Math.hypot(ix * TILE + TILE / 2 - gas.x, iy * TILE + TILE / 2 - gas.y) > gas.r * opts.gasMargin;
    }
    // tas binaire simple (indices de tuiles, priorite f)
    var heap = [], hn = 0;
    function push(idx) { heap[hn] = idx; var i = hn++; while (i > 0) { var p = (i - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[i]]) break; var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; } }
    function pop() {
      var top = heap[0]; hn--; if (hn > 0) { heap[0] = heap[hn]; var i = 0; while (true) { var l = i * 2 + 1, rr = l + 1, m = i; if (l < hn && fScore[heap[l]] < fScore[heap[m]]) m = l; if (rr < hn && fScore[heap[rr]] < fScore[heap[m]]) m = rr; if (m === i) break; var tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m; } } return top;
    }
    var sIdx = st[0] * ty + st[1], gIdx = gl[0] * ty + gl[1];
    gScore[sIdx] = 0; fScore[sIdx] = Math.hypot(st[0] - gl[0], st[1] - gl[1]);
    push(sIdx);
    var nodes = 0, found = false;
    var DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (hn > 0 && nodes < opts.searchNodes) {
      var cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1; nodes++;
      if (cur === gIdx) { found = true; break; }
      var cx = (cur / ty) | 0, cy = cur % ty;
      for (var k = 0; k < 8; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (nx < 0 || ny < 0 || nx >= tx || ny >= ty) continue;
        var ni = nx * ty + ny;
        if (closed[ni]) continue;
        if (E.isBlocked(grid, nx, ny)) continue;
        if (openOut(nx, ny)) continue; // tuile dans le gaz : interdite
        if (DIRS[k][0] && DIRS[k][1]) {
          // pas de coupe de coin en diagonale
          if (E.isBlocked(grid, cx + DIRS[k][0], cy) || E.isBlocked(grid, cx, cy + DIRS[k][1])) continue;
        }
        var ng = gScore[cur] + DIRS[k][2];
        if (ng < gScore[ni]) {
          came[ni] = cur; gScore[ni] = ng;
          fScore[ni] = ng + Math.hypot(nx - gl[0], ny - gl[1]);
          push(ni);
        }
      }
    }
    if (!found) return { path: [], nodes: nodes };
    var rev = [], ci = gIdx, guard = 0;
    while (ci >= 0 && guard++ < 5000) { rev.push([(ci / ty) | 0, ci % ty]); if (ci === sIdx) break; ci = came[ci]; }
    rev.reverse();
    var path = [];
    for (var p = 1; p < rev.length; p++) path.push([rev[p][0] * TILE + TILE / 2, rev[p][1] * TILE + TILE / 2]);
    return { path: path, nodes: nodes };
  }
  // Chemin lisse : point le plus loin du chemin visible sans mur depuis la position.
  function smoothWaypoint(grid, ox, oy, orad, path) {
    if (!path || !path.length) return null;
    var pick = path[0];
    for (var i = 1; i < path.length && i < 4; i++) {
      if (!losFree(grid, ox, oy, path[i][0], path[i][1], orad * 0.6)) break;
      pick = path[i];
    }
    return pick;
  }

  // ---------- KillAura (etat d'attaque, comme BRF) ----------
  function auraOf(state, tgt, orng, hp, losOk, reloading, grid) {
    if (!(orng > 0)) return "NO RANGE";
    if (!tgt) return "AIR";
    var d = tgt.d;
    if (d > orng * 1.35) return "FAR";
    if (reloading) return "RELOAD";
    if (!losOk) return "WALL";
    if (hp > 0 && hp < 0.35 && d > 1500) return "REGEN";
    if (d <= orng) return "FIRE";
    return "AMMO";
  }
  // ---------- score des cibles (comme BRF 0x90c) ; v28 : bonus de verrouillage plus fort, cible conservee ----------
  function scoreTargets(list, ox, oy, orng, grid, hp, now) {
    var out = [], BASE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > orng * 1.35) continue;
      var losOk = losFree(grid, ox, oy, e.x, e.y, opts.losMargin);
      var low = e.hpFrac >= 0 && (e.hpFrac <= opts.lowEnemyHp || (e.hp > 0 && e.hp <= opts.lowEnemyAbs));
      var type;
      if (losOk) type = low ? "kill" : (d <= orng * 0.7 ? "fight" : (d <= orng ? "hit" : "group"));
      else type = low ? "wallkill" : "wallbreak";
      var hitBonus = losOk ? 20 : 0;
      var sc = BASE[type] + hitBonus - (e.hpFrac >= 0 ? e.hpFrac * 10 : 0) - (d / orng) * 5;
      if (lastTarget != null && e.id === lastTarget && now - lastT < opts.targetHoldMs) sc += opts.holdBonus;
      out.push({ id: e.id, x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, type: type, score: sc, visible: e.visible !== false,
        range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40, tank: !!e.tank, melee: !!e.melee });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }
  function predictAim(state, t, orng) {
    var bs = opts.bulletSpeed;
    try { if (state && state.__vbShot && state.__vbShot.speed > 0) bs = state.__vbShot.speed; } catch (_) {}
    if (!(bs > 0)) bs = opts.bulletSpeed;
    var ox = lastState ? lastState.ox : 0, oy = lastState ? lastState.oy : 0;
    var t0 = 0, px = t.x, py = t.y;
    for (var i = 0; i < 10; i++) {
      px = t.x + t.vx * t0; py = t.y + t.vy * t0;
      var nt = Math.hypot(px - ox, py - oy) / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (nt > opts.maxLeadT) nt = opts.maxLeadT;
      t0 = nt;
    }
    return { x: t.x + t.vx * t0, y: t.y + t.vy * t0, t: t0 };
  }

  function plan(state, col, ownPos, ownSpd, ownRad, cfg) {
    var now = Date.now();
    var ox = ownPos[0], oy = ownPos[1], i;
    var grid = E.gridOf(state);
    var step = ownSpd * E.TICK; if (!(step > 0)) step = 27;
    var orng = ownRangeOf(state);
    var hp = hpFracOf(state);
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = E.collectHazards(state) || []; } catch (_) { hz = []; }
    var reloading = reloadingOf(state);

    // ---- 1. ennemis : memoire + vitesse ----
    var vis = (col && col.enemies) || [];
    var seen = {};
    for (i = 0; i < vis.length; i++) {
      var e = vis[i];
      var id = e.id != null ? String(e.id) : ("e" + i);
      var prev = memory[id], vx = 0, vy = 0;
      if (prev && now > prev.t) {
        var dt = (now - prev.t) / 1000;
        if (dt > 0.02 && dt < 2) { vx = (e.x - prev.x) / dt; vy = (e.y - prev.y) / dt; }
        else { vx = prev.vx; vy = prev.vy; }
      }
      memory[id] = { x: e.x, y: e.y, t: now, vx: vx, vy: vy, hpFrac: e.hpFrac, hp: e.hp || 0,
        tank: !!e.tank, melee: !!e.melee, range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40 };
      seen[id] = 1;
    }
    var known = [];
    for (var mid in memory) {
      var m = memory[mid];
      var age = now - m.t;
      if (age > opts.memMs) { delete memory[mid]; continue; }
      var visible = !!seen[mid];
      var ageS = age / 1000;
      var px = m.x + (visible ? 0 : m.vx * Math.min(ageS, 1.5) * 0.6);
      var py = m.y + (visible ? 0 : m.vy * Math.min(ageS, 1.5) * 0.6);
      known.push({ id: mid, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
        range: m.range || 0, br: m.br || 40, tank: !!m.tank, melee: !!m.melee,
        visible: visible, age: age, d: Math.hypot(px - ox, py - oy) });
    }
    known.sort(function (a, b) { return a.d - b.d; });
    var tgt = known.length ? known[0] : null;

    // ---- 2. gaz (mode showdown / zone) ----
    var gasP = pt(state.gas || state.gasCenter || state.poison || state.safeZone || state.showdownZone);
    var gasR = 0;
    try {
      var go = state.gas || state.poison || state.safeZone || state.showdownZone;
      if (go) gasR = go.r || go.radius || go[2] || 0;
    } catch (_) { gasR = 0; }
    var gas = (gasP && gasR > 0) ? { x: gasP[0], y: gasP[1], r: gasR } : null;
    var dGas = gas ? Math.hypot(ox - gas.x, oy - gas.y) : 0;
    var outOfGas = !!(gas && dGas > gas.r * opts.gasMargin);

    // ---- 3. cibles scorees + verrouillage (v28 : la cible choisie est gardee targetHoldMs) ----
    var scored = scoreTargets(known, ox, oy, orng, grid, hp, now);
    var best = null;
    if (scored.length) {
      best = scored[0];
      // verrou : la cible en cours est gardee targetHoldMs tant qu'elle reste valide (elle ne disparait pas du score)
      if (lastTarget != null && now - lastT < opts.targetHoldMs && best.id !== lastTarget) {
        for (i = 0; i < scored.length; i++) {
          if (scored[i].id === lastTarget) { best = scored[i]; break; }
        }
      }
    }
    var farTgt = null;
    if (!best) for (i = 0; i < known.length; i++) { if (known[i].visible && known[i].d > orng * 1.35) { farTgt = known[i]; break; } }
    var tgtRef = best || farTgt || tgt;
    var losOk = tgtRef ? losFree(grid, ox, oy, tgtRef.x, tgtRef.y, opts.losMargin) : false;
    var aura = auraOf(state, tgtRef, orng, hp, losOk, reloading, grid);
    lastState = { ox: ox, oy: oy };

    // ---- 4. buts utilitaires ----
    function awayPoint(dist) {
      var ax = 0, ay = 0;
      for (var q = 0; q < known.length; q++) {
        var K = known[q];
        var dx = ox - K.x, dy = oy - K.y, dd = Math.hypot(dx, dy) || 1;
        var wgt = (1 / (dd * dd)) * (K.visible ? 1 : 0.8);
        ax += dx / dd * wgt; ay += dy / dd * wgt;
      }
      if (Math.hypot(ax, ay) < 1e-9) {
        ax = center[0] - ox; ay = center[1] - oy;
        if (Math.hypot(ax, ay) < 1) { ax = 1; ay = 0; }
      }
      var al = Math.hypot(ax, ay) || 1;
      return [ox + ax / al * dist, oy + ay / al * dist];
    }
    function fleeGoal() {
      var bestG = null, bestScore = -1e18;
      for (var s = 0; s < 24; s++) {
        var a = s * 15;
        var ux = Math.cos(a * D2R), uy = Math.sin(a * D2R);
        var nx = ox + ux * 700, ny = oy + uy * 700;
        var clear = 1e9;
        for (var q = 0; q < known.length; q++) {
          var K = known[q];
          var c = Math.hypot(nx - K.x, ny - K.y) - (K.range > 0 ? K.range : orng * 0.88);
          if (c < clear) clear = c;
        }
        var score = Math.min(clear, 900);
        if (!wallFree(state, ox, oy, ownRad, step, a, 18)) score -= 100000;
        if (hz.length && !hazardFree(hz, ox, oy, ownRad, step, a, 18)) score -= 200000;
        if (gas && Math.hypot(nx - gas.x, ny - gas.y) < gas.r * 0.6) score -= 50000;
        score -= 0.08 * Math.hypot(nx - center[0], ny - center[1]);
        if (score > bestScore) { bestScore = score; bestG = [nx, ny]; }
      }
      return bestG || awayPoint(700);
    }
    // Distance de combat visee selon la classe du brawler et le type d'ennemi.
    function wantDist(t) {
      var melee = orng <= 600;
      var want;
      if (melee) want = ownRad + 150;
      else if (orng >= 1600) want = 0.80 * orng;        // longue portee : rester vers 80 % de la portee
      else want = 0.66 * orng;                          // portee moyenne : rester vers 66 %
      // tank / ennemi au corps a corps : ne jamais coller
      if (t && (t.tank || t.melee)) want = Math.max(want, 0.85 * orng);
      want = Math.max(want, ownRad + 120);
      want = Math.min(want, 0.92 * orng);
      return want;
    }
    function bandOf(t, want) {
      var half = orng <= 600 ? 60 : 140;
      return [Math.max(ownRad + 60, want - half), Math.min(0.95 * orng, want + half)];
    }
    function combatGoal(t) {
      var want = wantDist(t), bd = bandOf(t, want);
      var dx = ox - t.x, dy = oy - t.y, d = Math.hypot(dx, dy) || 1;
      var tlos = losFree(grid, ox, oy, t.x, t.y, opts.losMargin);
      if (d < bd[0]) {
        // trop pres : reculer droit a l'oppose de l'ennemi (jamais vers lui)
        return [t.x + dx / d * (bd[1] + 40), t.y + dy / d * (bd[1] + 40)];
      }
      if (d > bd[1]) {
        // trop loin : approcher jusqu'a la distance visee
        return [t.x + dx / d * want, t.y + dy / d * want];
      }
      // dans la bande : strafe autour de l'ennemi a distance constante (sens garde, change rarement)
      if (!tlos) {
        // mur entre nous et la cible : chercher un cote qui voit la cible et est libre
        for (var s = 1; s <= 6; s++) {
          for (var sign = -1; sign <= 1; sign += 2) {
            var a = Math.atan2(dy, dx) + sign * strafeDir * (0.35 * s);
            var cx = t.x + Math.cos(a) * want, cy = t.y + Math.sin(a) * want;
            if (losFree(grid, cx, cy, t.x, t.y, opts.losMargin) && !E.blockedAt(grid, cx, cy, ownRad)) return [cx, cy];
          }
        }
        return [t.x, t.y];
      }
      var a2 = Math.atan2(dy, dx) + strafeDir * 0.32;
      return [t.x + Math.cos(a2) * want, t.y + Math.sin(a2) * want];
    }

    // ---- 5. machine d'etat (v28 : priorite au combat, sinon objectif / patrouille) ----
    var st = "ROAM", goal = null, why = "", fire = false;
    var nearestV = null;
    for (i = 0; i < known.length; i++) { if (known[i].visible) { nearestV = known[i]; break; } }
    var wantV = best ? wantDist(best) : (nearTgtWant(farTgt || tgt));
    function nearTgtWant(t) { return t ? wantDist(t) : 0; }
    if (outOfGas) {
      st = "GAS";
      var gd = Math.hypot(ox - gas.x, oy - gas.y) || 1;
      goal = [gas.x + (ox - gas.x) / gd * gas.r * 0.55, gas.y + (oy - gas.y) / gd * gas.r * 0.55];
      why = "hors zone sure (d=" + Math.round(dGas) + " > " + Math.round(gas.r * opts.gasMargin) + "): retour dans le gaz";
    } else if (best && best.los && best.d <= orng * 1.02) {
      fire = true;
    }
    if (!goal) {
      var lowHp = hp > 0 && hp < opts.lowHp && best && best.d < 0.8 * orng + 150;
      var veryLow = hp > 0 && hp < opts.veryLowHp && nearestV && nearestV.d < 1150;
      var vsTank = best && (best.tank || best.melee) && hp < 0.7 && best.d < 0.6 * orng;
      if (veryLow || lowHp || vsTank) {
        st = "RETREAT"; goal = fleeGoal();
        why = "recul: " + (veryLow ? "vie tres basse " : (lowHp ? "vie basse " : "contre tank/corps a corps ")) + Math.round(hp * 100) + "%, ennemi a " + Math.round(best ? best.d : (nearestV ? nearestV.d : 0)) + " px";
      } else if (best && (best.type === "kill" || best.type === "wallkill")) {
        st = "KILL"; goal = combatGoal(best);
        why = "combat " + best.id + " (bas en vie): d=" + Math.round(best.d) + ", vise " + Math.round(wantV) + ", portee " + Math.round(orng) + ", " + (best.los ? "ligne de vue OK" : "contourne le mur");
      } else if (best) {
        var w0 = wantV, bd0 = bandOf(best, w0);
        if (best.d >= bd0[0] && best.d <= bd0[1] && best.los) st = "KEEP";
        else st = "FIGHT";
        goal = combatGoal(best);
        why = (st === "KEEP" ? "combat a distance " : (best.d < bd0[0] ? "trop pres: recul controle " : "approche: ")) + best.id + ", d=" + Math.round(best.d) + ", bande " + Math.round(bd0[0]) + "-" + Math.round(bd0[1]) + ", portee " + Math.round(orng) + ", killaura=" + aura + (best.los ? "" : ", sans ligne de vue");
      } else if (farTgt) {
        st = "HUNT";
        goal = [farTgt.x, farTgt.y];
        why = "approche " + farTgt.id + ": d=" + Math.round(farTgt.d) + " > portee " + Math.round(orng);
      } else if (tgt && tgt.age < 2500) {
        st = "SEARCH";
        goal = [tgt.x, tgt.y];
        why = "recherche " + tgt.id + ": vu il y a " + Math.round(tgt.age) + " ms, d=" + Math.round(tgt.d);
      }
    }
    if (!goal) {
      // ROAM : objectif de mode si connu, sinon patrouille sur la carte
      var gc = null, objName = "";
      try {
        if (mode === "gemgrab") { gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective); objName = "gemmes"; }
        else if (mode === "brawlball") {
          var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
          var eg = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
          if (ball) {
            gc = ball; objName = "ballon";
            if (eg && Math.hypot(ox - ball[0], oy - ball[1]) < 350) {
              var bx = eg[0] - ball[0], by = eg[1] - ball[1], bl = Math.hypot(bx, by) || 1;
              gc = [ball[0] + bx / bl * 350, ball[1] + by / bl * 350]; objName = "ballon vers le but adverse";
            }
          }
        }
        else if (mode === "hotzone") { gc = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter); objName = "zone chaude"; }
        else if (mode === "heist") { gc = pt(state.enemySafe || state.enemyHeist || state.enemyVault); objName = "coffre ennemi"; }
        else if (gas) { gc = [gas.x, gas.y]; objName = "centre de la zone sure"; }
        else if (state.objective) { gc = pt(state.objective); objName = "objectif"; }
      } catch (_) { gc = null; }
      var distObj = gc ? Math.hypot(ox - gc[0], oy - gc[1]) : 1e9;
      if (gc && distObj > 200) {
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": d=" + Math.round(distObj);
      } else {
        // PATROUILLE : point de carte eloigne et libre ; change a l'arrivee (180 px) ou apres 2,8 s
        var pb = { w: 80, h: 80 };
        try { var gb = grid && grid.__bounds; if (gb && gb.w > 0 && gb.h > 0) pb = gb; } catch (_) {}
        var PW = pb.w * TILE, PH = pb.h * TILE;
        var patrolPts = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5]];
        var patrolPt = function (p) {
          var x = p[0] * PW, y = p[1] * PH;
          if (grid && E.blockedAt(grid, x, y, 60)) return null;
          return [x, y];
        };
        var needNew = !patrol.goal || now - patrol.t > 2800 || Math.hypot(ox - patrol.goal[0], oy - patrol.goal[1]) < 180;
        if (needNew) {
          var pickP = null, pickI = -1, pickSc = -1e18;
          for (var pi = 0; pi < patrolPts.length; pi++) {
            if (pi === patrol.idx) continue;
            var fp = patrolPt(patrolPts[pi]);
            if (!fp) continue;
            var pd = Math.hypot(fp[0] - ox, fp[1] - oy);
            if (pd < 300) continue;
            var sc3 = Math.min(pd, 2500) - Math.abs(pd - 1100) * 0.25;
            if (sc3 > pickSc) { pickSc = sc3; pickP = fp; pickI = pi; }
          }
          if (!pickP) { pickP = patrolPt([0.5, 0.5]) || [PW / 2, PH / 2]; pickI = 0; }
          patrol.goal = pickP; patrol.idx = pickI; patrol.t = now;
        }
        goal = patrol.goal; st = "ROAM";
        why = "patrouille: point " + patrol.idx + "/" + patrolPts.length + ", d=" + Math.round(Math.hypot(goal[0] - ox, goal[1] - oy));
      }
    }

    // ---- 6. chemin : A* seulement pour les longs trajets (ROAM, HUNT, SEARCH, RETREAT) ; combat = direct ----
    var pathRes = { path: [], nodes: 0 }, waypoint = null;
    var dGoal = Math.hypot(goal[0] - ox, goal[1] - oy);
    var needPath = !!grid && ((st === "ROAM" || st === "HUNT" || st === "SEARCH" || st === "RETREAT" || st === "GAS") ? dGoal > 320 : !wallFree(state, ox, oy, ownRad, step, Math.atan2(goal[1] - oy, goal[0] - ox) * R2D, 12));
    if (needPath) {
      try { pathRes = findPath(grid, ox, oy, goal[0], goal[1], gas); } catch (_) { pathRes = { path: [], nodes: 0 }; }
      waypoint = smoothWaypoint(grid, ox, oy, ownRad, pathRes.path);
    }
    var navGoal = waypoint ? waypoint : goal;
    // but dans un danger fixe du decor : on le sort
    if (hz.length) {
      for (i = 0; i < hz.length; i++) {
        var HK = hz[i];
        if (HK.moving) continue;
        if (Math.hypot(navGoal[0] - HK.x, navGoal[1] - HK.y) < HK.r + 120) {
          var hax = ox - HK.x, hay = oy - HK.y, hal = Math.hypot(hax, hay) || 1;
          navGoal = [HK.x + hax / hal * (HK.r + 240), HK.y + hay / hal * (HK.r + 240)];
        }
      }
    }

    // ---- 7. direction : lissage (pas de tremblement) + anti-blocage ----
    var wantAng = Math.atan2(navGoal[1] - oy, navGoal[0] - ox) * R2D;
    if (!isFinite(wantAng)) wantAng = tgtRef ? Math.atan2(tgtRef.y - oy, tgtRef.x - ox) * R2D : ((now / 100) % 360);
    if (!isFinite(wantAng)) wantAng = 0;
    wantAng = norm360(wantAng);
    // anti-blocage : peu de mouvement pendant > 450 ms alors qu'un but existe -> changer de sens de strafe, une fois
    try {
      var lm = state.__vbBrLast;
      if (lm && now - lm.t > 450 && now - lm.t < 1100 && Math.hypot(ox - lm.x, oy - lm.y) < 22) {
        if (!state.__vbUnstickT || now - state.__vbUnstickT > 900) {
          state.__vbUnstickT = now;
          strafeDir = -strafeDir;
          orbitDir = -orbitDir;
          why += " | deblocage: sens de strafe inverse";
        }
      }
      if (!lm || Math.hypot(ox - lm.x, oy - lm.y) >= 22 || now - lm.t > 1100) state.__vbBrLast = { x: ox, y: oy, t: now };
    } catch (_) {}
    var lastAng = lastState2.ang, ang = wantAng;
    if (typeof lastAng === "number" && isFinite(lastAng)) {
      var dA = ((wantAng - lastAng + 540) % 360) - 180;
      var maxTurn = st === "RETREAT" || st === "FIGHT" ? opts.maxTurnFast : opts.maxTurn;
      if (dA > maxTurn) dA = maxTurn; else if (dA < -maxTurn) dA = -maxTurn;
      ang = norm360(lastAng + dA);
    }
    // mur / danger sur la direction lissee : petit ecart autour, sinon freeAngle complet
    if (!(wallFree(state, ox, oy, ownRad, step, ang, 12) && hazardFree(hz, ox, oy, ownRad, step, ang, 12))) {
      var offs2 = [12, -12, 25, -25, 40, -40, 60, -60];
      var foundA = null;
      for (i = 0; i < offs2.length; i++) {
        var ca = norm360(ang + offs2[i]);
        if (wallFree(state, ox, oy, ownRad, step, ca, 12) && hazardFree(hz, ox, oy, ownRad, step, ca, 12)) { foundA = ca; break; }
      }
      if (foundA == null) foundA = norm360(freeAngle(state, hz, ox, oy, ownRad, step, ang, 18));
      ang = foundA;
    }
    lastState2.ang = ang;
    var cands = [ang];
    var offs3 = [15, -15, 35, -35, 60, -60];
    for (i = 0; i < offs3.length; i++) cands.push(norm360(ang + offs3[i]));
    // penalite de proximite (planificateur) : barriere douce autour des ennemis proches
    var near = [];
    for (i = 0; i < known.length; i++) {
      var NK = known[i];
      var bw = bandOf(NK, wantDist(NK));
      near.push({ x: NK.x, y: NK.y, r: bw[0] + 100, pen: 500 });
    }
    // point de visee anticipe pour la meilleure cible
    var aim = null, targetId = null;
    if (best) {
      aim = predictAim(state, best, orng);
      targetId = best.id; lastTarget = best.id; lastT = now;
    }
    var dtSrc = best || farTgt || null;
    var dbgT = dtSrc ? { id: dtSrc.id, type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: wantDist(dtSrc), band: bandOf(dtSrc, wantDist(dtSrc)),
      range: dtSrc.range || 0, x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false, los: !!losOk } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;
    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1600 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why, fire: fire,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored };
  }

  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    reset: function () { memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null }; strafeDir = 1; orbitDir = 1; },
    patrol: function () { return patrol; } };
})();
