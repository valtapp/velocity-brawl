// ===== v49 : cerveau Auto Move v29 (celui de la v47) garde en secours, utilise seulement si le cerveau v3 echoue =====
var __VB_BRAIN_V29 = (function () {
  // v29 Auto Move (work_automove) : distance contre la portee ennemie + lecons par brawler + couvert/peek
  // + tir dans les buissons + score de cible continu + objectifs/retraite ameliores.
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
    maxTurnFast: 32,      // v28 : rotation max en combat / fuite (deg)
    bandHyst: 45,         // v29 : marge d'hysteresis de la bande de confort (px)
    comfortHalf: 140,     // v29 : demi-largeur de la zone de confort (px)
    retreatCalm: 0.72,    // v29 : on sort du recul au-dessus de cette vie
    lessonReachMax: 1.6,  // v29 : portee apprise plafonnee a 1,6 x portee de base
    cautionMax: 260,      // v29 : prudence max ajoutee a la distance (px)
    coverSearchMs: 250,   // v29 : cache des spots couvert / peek (ms)
    lessonSaveMs: 4000,   // v29 : sauvegarde des lecons au plus toutes les 4 s
    coverPeek: 1          // v29 : placement couvert / peek actif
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
  // v33 : mesure d'appels (tests / diagnostic)
  var stats = { plan: 0, pathCalls: 0, pathReuse: 0, coverSearch: 0, peekSearch: 0, lessonUpdates: 0, lessonSaves: 0 };
  // v33 : cache du dernier chemin A* (meme grille, memes tuiles de depart/arrivee, moins de 300 ms)
  var pathCache = { grid: null, sx: -1, sy: -1, gx: -1, gy: -1, t: 0, res: null };
  // v33 : tampons A* reutilises (80 x 80 tuiles max) : plus d'allocation de 4 tableaux par appel
  var _aN = 80 * 80;
  var _gScore = new Float32Array(_aN), _fScore = new Float32Array(_aN), _came = new Int32Array(_aN), _closed = new Uint8Array(_aN), _heap = new Int32Array(_aN + 8);
  // v29 : etat de combat (hysteresis de bande et de recul) + caches couvert / peek
  var retreating = false, bandHoldId = null, bandHold = false, lastHpFrac = -1, lastLessonGrid = null;
  // v37 : dernier hpFrac connu de chaque ennemi (detection propre des kills pour lessons.closeTrade)
  var lastEnemyHp = {};
  var coverCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, t: 0, pos: null };
  var peekCache = { grid: null, ptx: -1, pty: -1, etx: -1, ety: -1, wb: -1, t: 0, pos: null };

  // ===== v29 : lecons par brawler (fichier save/vb_automove_lessons.json) =====
  // Chaque brawler retient : reach (portee efficace observee, px) et caution (prudence, px ajoutes a la distance).
  // Lecture une seule fois au demarrage ; ecriture cadencee (lessonSaveMs) et seulement si les donnees changent.
  var lessons = (function () {
    var data = { v: 1, brawlers: {} };
    var loaded = false, dirty = false, lastSave = 0;
    function filePath() {
      try {
        if (typeof globalThis.__VB_AUTO_PATH === "function") {
          var p = globalThis.__VB_AUTO_PATH();
          if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_automove_lessons.json");
        }
      } catch (_) {}
      return "/data/user/0/com.supercell.brawlstars/save/vb_automove_lessons.json";
    }
    function load() {
      if (loaded) return;
      loaded = true;
      try {
        var f = new File(filePath(), "r");
        var t = "";
        try { t = String(f.readText()); } catch (_) { t = ""; }
        try { f.close(); } catch (_) {}
        if (!t) return;
        var d = JSON.parse(t);
        if (d && typeof d === "object" && d.brawlers && typeof d.brawlers === "object") {
          data = { v: 1, brawlers: {} };
          for (var k in d.brawlers) {
            var B = d.brawlers[k];
            if (!B || typeof B !== "object") continue;
            data.brawlers[k] = {
              reach: Math.max(0, Math.min(6000, Number(B.reach) || 0)),
              caution: Math.max(0, Math.min(opts.cautionMax, Number(B.caution) || 0)),
              trades: Math.max(0, Number(B.trades) || 0),
              kills: Math.max(0, Number(B.kills) || 0),
              deaths: Math.max(0, Number(B.deaths) || 0)
            };
          }
        }
      } catch (_) {}
    }
    function entry(k) {
      var e = data.brawlers[k];
      if (!e) e = data.brawlers[k] = { reach: 0, caution: 0, trades: 0, kills: 0, deaths: 0 };
      return e;
    }
    function get(k) { load(); return data.brawlers[k] || null; }
    function reachFor(k) { var e = get(k); return e ? e.reach : 0; }
    function cautionFor(k) { var e = get(k); return e ? e.caution : 0; }
    // Tir recu hors de la portee connue : on agrandit la portee efficace observee de ce brawler.
    function recordHit(k, dist, baseRange) {
      if (!k || !(dist > 0) || !isFinite(dist)) return false;
      load();
      var e = entry(k);
      var maxR = (baseRange > 0 ? baseRange : opts.range) * opts.lessonReachMax;
      var r = Math.min(maxR, Math.max(e.reach, dist + 40));
      if (r > e.reach + 1) { e.reach = r; dirty = true; return true; }
      return false;
    }
    // Bilan d'un echange : meurt sous portee / trop pres -> plus prudent ; kill propre -> moins prudent.
    function closeTrade(k, r) {
      if (!k) return false;
      load();
      var e = entry(k); r = r || {};
      e.trades++;
      var c = e.caution;
      if (r.died) { e.deaths++; c += 140; if (r.underRange) c += 120; if (r.tooClose) c += 100; }
      else { e.kills++; if (r.kill) { if (!r.damageTaken) c -= 100; else c -= 50; } }
      if (r.underRange && !r.died) c += 150;
      if (r.tooClose && !r.died) c += 80;
      e.caution = Math.max(0, Math.min(opts.cautionMax, c));
      dirty = true;
      return true;
    }
    function onDeath(k, r) {
      if (!k) return;
      load();
      var e = entry(k);
      e.deaths++;
      e.caution = Math.max(0, Math.min(opts.cautionMax, e.caution + 60));
      dirty = true;
    }
    // Fin de partie : decroissance douce (la prudence s'efface, la portee observee persiste a 92 %).
    function onMatchEnd() {
      load();
      var changed = false;
      for (var k in data.brawlers) {
        var e = data.brawlers[k];
        if (e.caution > 0) { e.caution = Math.round(e.caution * 0.85); changed = true; }
        if (e.reach > 0) { e.reach = Math.round(e.reach * 0.92); changed = true; }
      }
      if (changed) dirty = true;
    }
    function save(force, now) {
      load();
      var t = now == null ? Date.now() : now;
      if (!force) {
        if (!dirty) return false;
        if (lastSave && t - lastSave < opts.lessonSaveMs) return false;
      }
      try {
        var f = new File(filePath(), "w");
        f.write(JSON.stringify({ v: 1, brawlers: data.brawlers }));
        try { f.flush(); } catch (_) {}
        f.close();
      } catch (_) { return false; }
      lastSave = t; dirty = false;
      stats.lessonSaves++;
      return true;
    }
    function reset() { data = { v: 1, brawlers: {} }; loaded = true; dirty = false; lastSave = 0; try { save(true, 0); } catch (_) {} }
    function reload() { loaded = false; data = { v: 1, brawlers: {} }; load(); }
    function all() { load(); return data.brawlers; }
    return { filePath: filePath, get: get, reachFor: reachFor, cautionFor: cautionFor, recordHit: recordHit, closeTrade: closeTrade, onDeath: onDeath, onMatchEnd: onMatchEnd, save: save, pending: function () { return dirty; }, reset: reset, reload: reload, all: all };
  })();
  function bkey(v) {
    if (v == null) return "";
    if (typeof v === "object") v = v.name || v.brawler || v.brawlerName || v.character || v.hero || "";
    return String(v).toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  // --- tuiles : buisson (drapeaux optionnels) et proximite d'un mur / buisson ---
  function tileHasBush(grid, tx, ty) {
    try {
      var c = grid && grid[tx], t = c && c[ty];
      return !!(t && (t._c3034 === true || t._c3035 === true || t.bush === true || t.inBush === true || t.bushTile === true));
    } catch (_) { return false; }
  }
  function tileNearWallOrBush(grid, x, y) {
    if (!grid) return 0;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var ix = tx - 1; ix <= tx + 1; ix++) {
      for (var iy = ty - 1; iy <= ty + 1; iy++) {
        if (E.isBlocked(grid, ix, iy)) return 1;
        if (tileHasBush(grid, ix, iy)) return 2;
      }
    }
    return 0;
  }
  function isInBush(grid, e) {
    if (!e) return false;
    if (e.bush === true || e.bush === 1 || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) return true;
    if (!grid) return false;
    return tileHasBush(grid, Math.floor(e.x / TILE), Math.floor(e.y / TILE));
  }
  // Tir possible dans un ennemi cache dans un buisson : ligne directe, sinon 8 points autour de l'ennemi.
  function hasClearShot(grid, ox, oy, e, margin) {
    if (!grid) return true;
    if (losFree(grid, ox, oy, e.x, e.y, margin)) return true;
    if (!isInBush(grid, e)) return false;
    var r = 130;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      if (losFree(grid, ox, oy, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, margin)) return true;
    }
    return false;
  }
  function aimAngleOf(state) {
    try {
      var v;
      v = state.aimAngle; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownAim; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.ownDir; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state.aimAngleDeg; if (typeof v === "number" && isFinite(v)) return norm360(v);
      // v37 : champ reel de l etat de jeu (angle de visee du joueur lu par l esquive) ; absent -> repli sur la derniere direction
      v = state._c2984; if (typeof v === "number" && isFinite(v)) return norm360(v);
      v = state._c2991; if (typeof v === "number" && isFinite(v)) return norm360(v);
    } catch (_) {}
    return (typeof lastState2.ang === "number" && isFinite(lastState2.ang)) ? lastState2.ang : null;
  }
  function pointHazardFree(hz, x, y, rad) {
    if (!hz || !hz.length) return true;
    for (var i = 0; i < hz.length; i++) {
      var H = hz[i];
      if (H.moving) continue;
      if (Math.hypot(x - H.x, y - H.y) < H.r + rad + 60) return false;
    }
    return true;
  }
  // Spot de couvert : cache de l'ennemi (pas de ligne de vue), proche d'un mur ou buisson, libre, pas dans un danger.
  function findCoverSpot(grid, ox, oy, ownRad, enemy, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var c = coverCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && now - c.t < opts.coverSearchMs) return c.pos;
    stats.coverSearch++;
    var best = null, bestSc = -1e18;
    var rads = [180, 300, 440], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de < 220) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn + Math.min(de, 2200) * 0.22 + (ck === 1 ? 120 : 80);
        if (de > orng + 250) sc -= (de - orng - 250) * 0.5;
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.t = now; c.pos = best;
    return best;
  }
  // Spot de peek : ligne de vue sur l'ennemi, pres d'un mur/buisson, a portee de combat, proche du joueur.
  function findPeekSpot(grid, ox, oy, ownRad, enemy, want, orng, hz, gas) {
    if (!grid) return null;
    var now = Date.now(), ex = enemy.x, ey = enemy.y;
    var ptx = Math.floor(ox / TILE), pty = Math.floor(oy / TILE), etx = Math.floor(ex / TILE), ety = Math.floor(ey / TILE);
    var wb = Math.round(want / 60);
    var c = peekCache;
    if (c.grid === grid && c.ptx === ptx && c.pty === pty && c.etx === etx && c.ety === ety && c.wb === wb && now - c.t < opts.coverSearchMs) return c.pos;
    stats.peekSearch++;
    var best = null, bestSc = -1e18;
    var rads = [150, 260, 400, 560, 740], nAng = 12;
    for (var ri = 0; ri < rads.length; ri++) {
      for (var ai = 0; ai < nAng; ai++) {
        var a = ai * (2 * Math.PI / nAng);
        var x = ox + Math.cos(a) * rads[ri], y = oy + Math.sin(a) * rads[ri];
        if (E.blockedAt(grid, x, y, ownRad)) continue;
        if (!pointHazardFree(hz, x, y, ownRad)) continue;
        if (gas && Math.hypot(x - gas.x, y - gas.y) > gas.r * opts.gasMargin) continue;
        var ck = tileNearWallOrBush(grid, x, y);
        if (!ck) continue;
        if (!losFree(grid, x, y, ex, ey, opts.losMargin)) continue;
        var de = Math.hypot(x - ex, y - ey);
        if (de > orng * 1.05) continue;
        var dOwn = Math.hypot(x - ox, y - oy);
        var sc = -dOwn - Math.abs(de - want) * 0.6 + (ck === 1 ? 60 : 40);
        if (sc > bestSc) { bestSc = sc; best = [x, y]; }
      }
    }
    c.grid = grid; c.ptx = ptx; c.pty = pty; c.etx = etx; c.ety = ety; c.wb = wb; c.t = now; c.pos = best;
    return best;
  }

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
    if (N > _aN) return { path: [], nodes: 0 };
    stats.pathCalls++;
    var gScore = _gScore, fScore = _fScore, came = _came, closed = _closed;
    gScore.fill(1e9, 0, N); fScore.fill(1e9, 0, N); came.fill(-1, 0, N); closed.fill(0, 0, N);
    function openOut(ix, iy) {
      if (!gas || !(gas.r > 0)) return false;
      return Math.hypot(ix * TILE + TILE / 2 - gas.x, iy * TILE + TILE / 2 - gas.y) > gas.r * opts.gasMargin;
    }
    // tas binaire simple (indices de tuiles, priorite f) : tampon reutilise
    var heap = _heap, hn = 0;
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
  var BASE_SCORE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
  function scoreTargets(list, ox, oy, orng, grid, hp, now, aimAng) {
    var out = [], BASE = BASE_SCORE;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.visible === false) continue; // ennemi non visible = position memorisee -> SEARCH, pas de combat fantome
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > orng * 1.35) continue;
      var losOk = losFree(grid, ox, oy, e.x, e.y, opts.losMargin);
      var bush = isInBush(grid, e);
      var clearShot = losOk ? true : (bush ? hasClearShot(grid, ox, oy, e, opts.losMargin) : false);
      var low = e.hpFrac >= 0 && (e.hpFrac <= opts.lowEnemyHp || (e.hp > 0 && e.hp <= opts.lowEnemyAbs));
      var seen = losOk || clearShot;
      var type;
      if (seen) type = low ? "kill" : (d <= orng * 0.7 ? "fight" : (d <= orng ? "hit" : "group"));
      else type = low ? "wallkill" : "wallbreak";
      var hitBonus = seen ? 20 : 0;
      var sc = BASE[type] + hitBonus - (e.hpFrac >= 0 ? e.hpFrac * 10 : 0) - (d / orng) * 5;
      // v29 : score continu - plus proche du reticule, plus dangereuse (portee), tirable dans un buisson
      if (aimAng != null) {
        var angE = Math.atan2(e.y - oy, e.x - ox) * R2D;
        var da = ((angE - aimAng + 540) % 360) - 180;
        sc += Math.cos(da * D2R) * 9;
      }
      if (e.range > 0 && e.range + 120 >= d) sc += 6;
      if (low && seen) sc += 4;
      if (bush && seen) sc += 3;
      if (lastTarget != null && e.id === lastTarget && now - lastT < opts.targetHoldMs) sc += opts.holdBonus;
      out.push({ id: e.id, name: e.name || "", x: e.x, y: e.y, vx: e.vx || 0, vy: e.vy || 0, d: d, hpFrac: e.hpFrac, low: low, los: losOk, clearShot: clearShot, bush: bush, type: type, score: sc, visible: e.visible !== false,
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
    stats.plan++;
    var ox = ownPos[0], oy = ownPos[1], i;
    var grid = E.gridOf(state);
    var step = ownSpd * E.TICK; if (!(step > 0)) step = 27;
    var orng = ownRangeOf(state);
    var hp = hpFracOf(state);
    var mode = normMode(state);
    var center = mapCenterOf(state);
    var hz = [];
    try { hz = (col && col.hazardsRaw) || E.collectHazards(state) || []; } catch (_) { hz = []; }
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
      // v34 : entree memoire reutilisee (plus d'objet par ennemi et par plan)
      var mm2 = memory[id];
      if (!mm2) { mm2 = memory[id] = { x: 0, y: 0, t: 0, vx: 0, vy: 0, hpFrac: -1, hp: 0, tank: false, melee: false, range: 0, br: 40, name: "", bush: 0 }; }
      mm2.x = e.x; mm2.y = e.y; mm2.t = now; mm2.vx = vx; mm2.vy = vy; mm2.hpFrac = e.hpFrac; mm2.hp = e.hp || 0;
      mm2.tank = !!e.tank; mm2.melee = !!e.melee; mm2.range = e.range > 0 ? e.range : 0; mm2.br = e.br > 0 ? e.br : 40;
      mm2.name = e.name || e.brawler || "";
      mm2.bush = (e.bush === true || e.inBush === true || e.hidden === true || e.hiddenInBush === true || e.stealth === true) ? 1 : 0;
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
      known.push({ id: mid, name: m.name || "", bush: m.bush || 0, x: px, y: py, vx: visible ? m.vx : 0, vy: visible ? m.vy : 0, hpFrac: m.hpFrac, hp: m.hp,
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
    var ownName = "";
    try {
      ownName = bkey(state.ownName || state.brawler || state.brawlerName || state.ownBrawler || state.hero || (state.own && (state.own.name || state.own.brawler)) || "");
    } catch (_) {}
    var aimAng = aimAngleOf(state);
    var scored = scoreTargets(known, ox, oy, orng, grid, hp, now, aimAng);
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
        // v29 : preferer une fuite qui longe un mur / buisson
        if (grid && tileNearWallOrBush(grid, nx, ny) === 1) score += 60;
        if (score > bestScore) { bestScore = score; bestG = [nx, ny]; }
      }
      return bestG || awayPoint(700);
    }
    // v29 : portee ennemie reelle ou apprise (lecons par brawler)
    function enemyReachOf(t) {
      if (!t) return 0;
      var r = t.range > 0 ? t.range : 0;
      var lr = t.name ? lessons.reachFor(bkey(t.name)) : 0;
      return Math.max(r, lr);
    }
    // Distance de combat visee selon la classe du brawler, la portee ENNEMIE et les lecons.
    function wantDist(t) {
      var melee = orng <= 600;
      var want;
      if (melee) want = ownRad + 150;
      else if (orng >= 1600) want = 0.80 * orng;        // longue portee : rester vers 80 % de la portee
      else want = 0.66 * orng;                          // portee moyenne : rester vers 66 %
      var er = enemyReachOf(t);
      var ownC = ownName ? lessons.cautionFor(ownName) : 0;
      var enC = (t && t.name) ? lessons.cautionFor(bkey(t.name)) : 0;
      var caution = Math.min(opts.cautionMax, ownC * 0.5 + enC);
      if (er > 0) {
        var pressing = hp >= 0.80; // pousse si on a l'avantage de vie
        if (want >= er + 100) {
          // on depasse la portee ennemie : se tenir juste au-dela (+ prudence)
          want = pressing ? er + 50 + caution : er + 150 + caution;
          var loC = ownRad + 120; if (want < loC) want = loC;
        } else if (er >= orng) {
          // l'ennemi porte plus loin : il faut fermer jusqu'a notre distance efficace
          if (caution > 0) want = Math.min(0.92 * orng, want + caution * 0.5);
        } else {
          // portees qui se chevauchent : rester hors de sa portee si la zone de confort le permet
          var w2 = er + 150 + caution;
          if (er >= want - 50) want = Math.min(0.92 * orng, w2);
          else if (w2 < want) want = w2;
          if (want < 0.55 * orng) want = 0.55 * orng;
        }
      } else if (caution > 0) {
        want = Math.min(want + caution * 0.5, 0.92 * orng);
      }
      // tank / ennemi au corps a corps : ne jamais coller (recul adapte)
      if (t && (t.tank || t.melee)) {
        want = Math.max(want, 0.85 * orng);
        if (er > 0) want = Math.max(want, er + 120 + caution);
      }
      want = Math.max(want, ownRad + 120);
      want = Math.min(want, 0.92 * orng);
      return want;
    }
    function bandOf(t, want) {
      var half = orng <= 600 ? 60 : opts.comfortHalf;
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
    var st = "ROAM", goal = null, why = "", fire = false, coverUsed = "";
    var nearestV = null;
    for (i = 0; i < known.length; i++) { if (known[i].visible) { nearestV = known[i]; break; } }
    var wantV = best ? wantDist(best) : (nearTgtWant(farTgt || tgt));
    function nearTgtWant(t) { return t ? wantDist(t) : 0; }
    if (outOfGas) {
      st = "GAS";
      var gd = Math.hypot(ox - gas.x, oy - gas.y) || 1;
      goal = [gas.x + (ox - gas.x) / gd * gas.r * 0.55, gas.y + (oy - gas.y) / gd * gas.r * 0.55];
      why = "hors zone sure (d=" + Math.round(dGas) + " > " + Math.round(gas.r * opts.gasMargin) + "): retour dans le gaz";
    } else if (best && (best.los || best.clearShot) && best.d <= orng * 1.02) {
      fire = true;
    }
    if (!goal) {
      var lowHp = hp > 0 && hp < opts.lowHp && best && best.d < 0.8 * orng + 150;
      var veryLow = hp > 0 && hp < opts.veryLowHp && nearestV && nearestV.d < 1150;
      var vsTank = best && (best.tank || best.melee) && hp < 0.7 && best.d < 0.6 * orng;
      // v29 : hysteresis de recul - on entre sous le seuil, on ne sort qu'au-dessus de retreatCalm
      if (!retreating) retreating = !!(veryLow || lowHp || vsTank);
      else if (hp >= opts.retreatCalm && (!nearestV || nearestV.d > 0.6 * orng)) retreating = false;
      if (retreating) {
        st = "RETREAT"; goal = fleeGoal();
        why = "recul: " + (veryLow ? "vie tres basse " : (lowHp ? "vie basse " : "contre tank/corps a corps ")) + Math.round(hp * 100) + "%, ennemi a " + Math.round(best ? best.d : (nearestV ? nearestV.d : 0)) + " px";
      } else if (best && (best.type === "kill" || best.type === "wallkill")) {
        st = "KILL"; goal = combatGoal(best);
        why = "combat " + best.id + " (bas en vie): d=" + Math.round(best.d) + ", vise " + Math.round(wantV) + ", portee " + Math.round(orng) + ", " + (best.los ? "ligne de vue OK" : "contourne le mur");
      } else if (best) {
        var w0 = wantV, bd0 = bandOf(best, w0);
        // hysteresis de bande : une fois dans la bande, on y reste avec une marge de bandHyst
        var loE = bd0[0], hiE = bd0[1], sameT = bandHoldId === best.id;
        if (sameT && bandHold) { loE -= opts.bandHyst; hiE += opts.bandHyst; }
        else if (sameT) { loE += 15; hiE -= 15; }
        var inBand = best.d >= loE && best.d <= hiE && best.los;
        bandHold = inBand; bandHoldId = best.id;
        st = inBand ? "KEEP" : "FIGHT";
        // v29 : couvert / peek quand on ne tire pas (rechargement ou pas de ligne de vue)
        if (opts.coverPeek && grid && best.d <= orng * 1.05) {
          if (reloading) {
            var cs = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
            if (cs) { goal = cs; coverUsed = " | couvert (rechargement)"; }
          } else if (!best.los && !best.clearShot) {
            var ps = findPeekSpot(grid, ox, oy, ownRad, best, w0, orng, hz, gas);
            if (ps) { goal = ps; coverUsed = " | peek: sortie de couvert pour tirer"; }
            else {
              var cs2 = findCoverSpot(grid, ox, oy, ownRad, best, orng, hz, gas);
              if (cs2) { goal = cs2; coverUsed = " | couvert (sans ligne de vue)"; }
            }
          }
        }
        if (!goal) goal = combatGoal(best);
        why = (st === "KEEP" ? "combat a distance " : (best.d < bd0[0] ? "trop pres: recul controle " : "approche: ")) + best.id + ", d=" + Math.round(best.d) + ", bande " + Math.round(bd0[0]) + "-" + Math.round(bd0[1]) + ", portee " + Math.round(orng) + ", killaura=" + aura + (best.los ? "" : ", sans ligne de vue") + (best.clearShot && !best.los ? ", tir dans le buisson" : "") + coverUsed;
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
      var gc = null, objName = "", holdZone = false, zoneR = 0;
      try {
        if (mode === "gemgrab") {
          // v29 : prendre la gemme au sol la plus proche si la liste est fournie
          var gemList = null;
          if (Array.isArray(state.gems)) gemList = state.gems; else if (Array.isArray(state.gemList)) gemList = state.gemList;
          if (gemList && gemList.length) {
            var gp = null, gd2 = 1e18;
            for (var gi = 0; gi < gemList.length; gi++) {
              var gp2 = pt(gemList[gi]); if (!gp2) continue;
              var dg2 = Math.hypot(gp2[0] - ox, gp2[1] - oy);
              if (dg2 < gd2) { gd2 = dg2; gp = gp2; }
            }
            if (gp) { gc = gp; objName = "gemme la plus proche"; }
          }
          if (!gc) { gc = pt(state.gemCenter || state.gems || state.gemZone || state.objective); objName = "gemmes"; }
        }
        else if (mode === "brawlball") {
          var ball = pt(state.ball || state.Ball || state.ballPos || state.football);
          var eg = pt(state.enemyGoal || state.ballGoal || state.goal || state.enemyNet || state.targetGoal);
          var ownBall = state.hasBall === true || state.ownBall === true || state.ballOwned === true || state.ballOwner === "own" || state.ballOwner === "team";
          if (ownBall && eg) { gc = eg; objName = "ballon vers le but adverse (porte)"; }
          else if (ball) {
            gc = ball; objName = "ballon";
            if (eg && Math.hypot(ox - ball[0], oy - ball[1]) < 350) {
              var bx = eg[0] - ball[0], by = eg[1] - ball[1], bl = Math.hypot(bx, by) || 1;
              gc = [ball[0] + bx / bl * 350, ball[1] + by / bl * 350]; objName = "ballon vers le but adverse";
            }
          } else if (eg) { gc = eg; objName = "but adverse"; }
        }
        else if (mode === "hotzone") {
          gc = pt(state.hotZone || state.zone || state.captureZone || state.hotZoneCenter); objName = "zone chaude";
          var ho = state.hotZone || state.zone || state.captureZone;
          zoneR = (ho && (ho.r || ho.radius)) || (typeof state.hotZoneR === "number" && state.hotZoneR > 0 ? state.hotZoneR : 0) || 420;
          holdZone = true;
        }
        else if (mode === "heist") {
          gc = pt(state.enemySafe || state.enemyHeist || state.enemyVault); objName = "coffre ennemi";
          if (!gc) { gc = pt(state.enemyObjective || state.enemyBase); if (gc) objName = "objectif ennemi"; }
        }
        else if (gas) { gc = [gas.x, gas.y]; objName = "centre de la zone sure"; }
        else if (state.objective) { gc = pt(state.objective); objName = "objectif"; }
      } catch (_) { gc = null; }
      var distObj = gc ? Math.hypot(ox - gc[0], oy - gc[1]) : 1e9;
      var objArrive = (mode === "gemgrab" && /gemme/.test(objName)) ? 90 : 200;
      var needObj = !!gc && (holdZone ? distObj > zoneR * 0.55 : distObj > objArrive);
      if (gc && holdZone && !needObj) {
        // v29 : deja bien place dans la zone -> on tient la zone au lieu de partir en patrouille
        goal = gc; st = "ROAM";
        why = "objectif " + objName + ": tenue dans la zone (d=" + Math.round(distObj) + ", rayon " + Math.round(zoneR) + ")";
      } else if (needObj) {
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
    var dbgT = dtSrc ? { id: dtSrc.id, name: dtSrc.name || "", type: best ? best.type : "hunt", score: best ? r1(best.score) : 0, d: dtSrc.d, want: wantDist(dtSrc), band: bandOf(dtSrc, wantDist(dtSrc)),
      range: dtSrc.range || 0, enemyReach: enemyReachOf(dtSrc), x: dtSrc.x, y: dtSrc.y, vx: dtSrc.vx || 0, vy: dtSrc.vy || 0, hpFrac: dtSrc.hpFrac, visible: dtSrc.visible !== false, los: !!losOk,
      clearShot: best ? !!best.clearShot : false, bush: best ? !!best.bush : false } : null;
    if (dbgT && targetId == null) targetId = dbgT.id;

    // ---- 8. lecons par brawler : mises a jour rares, au rythme du plan (pas par image) ----
    try {
      if (lastHpFrac >= 0 && hp < lastHpFrac - 0.02 && nearestV && nearestV.name) {
        if (lessons.recordHit(bkey(nearestV.name), nearestV.d, nearestV.range > 0 ? nearestV.range : 0)) stats.lessonUpdates++;
      }
      // v37 : kills detectes proprement (hpFrac d un ennemi visible passe de > 0 a <= 0 entre deux plans) -> bilan d echange
      var tookDmg = lastHpFrac >= 0 && hp < lastHpFrac - 0.02;
      for (i = 0; i < vis.length; i++) {
        var ek = vis[i];
        if (!ek) continue;
        var ekId = ek.id != null ? String(ek.id) : ("e" + i);
        var ekHp = ek.hpFrac, ekPrev = lastEnemyHp[ekId];
        if (typeof ekHp === "number" && ekHp >= 0) {
          var ekName = ek.name || ek.brawler || (ekPrev && ekPrev.name) || "";
          var ekDist = Math.hypot(ek.x - ox, ek.y - oy);
          var ekRange = ek.range > 0 ? ek.range : ((ekPrev && ekPrev.range) || 0);
          if (ekPrev && ekPrev.hpFrac > 0 && ekHp <= 0 && ekName) {
            lessons.closeTrade(bkey(ekName), { kill: true, died: false,
              underRange: ekRange > 0 && ekDist <= ekRange + 120,
              tooClose: ekDist < 320 || (ekRange > 0 && ekDist < ekRange * 0.5),
              damageTaken: tookDmg });
            stats.lessonUpdates++;
            delete lastEnemyHp[ekId];
            continue;
          }
          lastEnemyHp[ekId] = { hpFrac: ekHp, name: ekName, range: ekRange, t: now };
        }
      }
      for (var ekKey in lastEnemyHp) { if (now - lastEnemyHp[ekKey].t > 12000) delete lastEnemyHp[ekKey]; }
      // v37 : propre mort -> bilan de l echange avec l ennemi le plus proche, puis memoire de deces du brawler joue
      if (lastHpFrac > 0.02 && hp <= 0.001) {
        if (nearestV && nearestV.name) {
          var nRange = nearestV.range > 0 ? nearestV.range : 0;
          lessons.closeTrade(bkey(nearestV.name), { kill: false, died: true,
            underRange: nRange > 0 && nearestV.d <= nRange + 120,
            tooClose: nearestV.d < 320 || (nRange > 0 && nearestV.d < nRange * 0.5),
            damageTaken: true });
          stats.lessonUpdates++;
        }
        if (ownName) lessons.onDeath(ownName);
        lastEnemyHp = {};
      }
    } catch (_) {}
    lastHpFrac = hp;
    if (lastLessonGrid && lastLessonGrid !== grid) { try { lessons.onMatchEnd(); } catch (_) {} }
    lastLessonGrid = grid;
    if (lessons.pending()) { try { lessons.save(false, now); } catch (_) {} }

    return { ang: ang, goal: [goal[0], goal[1]], navGoal: [navGoal[0], navGoal[1]], weight: 0.15, cands: cands, mode: mode,
      cls: orng >= 1600 ? "long" : (orng <= 600 ? "melee" : "short"), known: known.length, near: near, hazards: hz.length,
      orng: orng, orngSrc: state.__vbOwnSrc || "defaut", dbgT: dbgT, brain: true, state: st, aura: aura, why: why, fire: fire,
      cover: coverUsed, bush: best ? !!best.bush : false, clearShot: best ? !!best.clearShot : false,
      targetId: targetId, aim: aim, targetType: best ? best.type : (farTgt ? "hunt" : null), pathLen: pathRes.path.length, nodes: pathRes.nodes, targets: scored, hzList: hz };
  }

  return { plan: plan, opts: opts, CFG: DEFAULTS, auraOf: auraOf, scoreTargets: scoreTargets, losFree: losFree,
    findPath: findPath, smoothWaypoint: smoothWaypoint, normMode: normMode, norm360: norm360,
    lessons: lessons, findCoverSpot: findCoverSpot, findPeekSpot: findPeekSpot, hasClearShot: hasClearShot, isInBush: isInBush, tileHasBush: tileHasBush, bkey: bkey,
    stats: stats, pathStats: function () { return { plan: stats.plan, pathCalls: stats.pathCalls, pathReuse: stats.pathReuse, coverSearch: stats.coverSearch, peekSearch: stats.peekSearch, lessonUpdates: stats.lessonUpdates, lessonSaves: stats.lessonSaves }; },
    statsReset: function () { stats.plan = 0; stats.pathCalls = 0; stats.pathReuse = 0; stats.coverSearch = 0; stats.peekSearch = 0; stats.lessonUpdates = 0; stats.lessonSaves = 0; pathCache.res = null; pathCache.grid = null; },
    reset: function () {
      memory = {}; lastTarget = null; lastT = 0; lastState = null; patrol = { goal: null, idx: -1, t: 0 }; lastState2 = { ang: null };
      strafeDir = 1; orbitDir = 1; pathCache.res = null; pathCache.grid = null;
      retreating = false; bandHoldId = null; bandHold = false; lastHpFrac = -1; lastLessonGrid = null; lastEnemyHp = {};
      coverCache.grid = null; coverCache.pos = null; coverCache.t = 0; peekCache.grid = null; peekCache.pos = null; peekCache.t = 0;
    },
    patrol: function () { return patrol; } };
})();
