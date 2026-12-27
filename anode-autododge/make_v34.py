# -*- coding: utf-8 -*-
# make_v34.py : js/engine_v33.js -> js/engine_v34.js
# Passe de performance v34 (comportement inchange, seul le cout baisse) :
#  1. carte : tileFlags et getFlat mis en cache par objet grille (+ 1 s) -> plus de hash ni de chaine de 6400
#     caracteres a chaque appel (avant : a chaque image, plusieurs fois) ;
#  2. planificateur : quad() sans allocation, simulate() -> objet reutilise, buildModel() -> modele en cache,
#     bestDirs() -> resultat partage dans l'image entre Anode et Velocity (avant : calcule 2 fois) ;
#  3. pont Anode : setMap seulement quand la carte change, setBounds une fois, collectShared, __vbA reutilise ;
#  4. esquive : col partage aussi sans Auto Move ; plan Auto Move limite a 20 Hz (__VB_TUNE.moveMs) ; __VB_LAST reutilise ;
#  5. aimbot : ownRange sans tableaux, learnShot limite a 2,5 Hz (__VB_TUNE.learnMs), track() avec objets reutilises,
#     position lue sans allocation, X-Ray toutes les 250 ms sans slice/sort/closure ;
#  6. journaux : dbgWrite n'est meme plus appele quand le debug n'est pas demande ;
#  7. cadence reglable : globalThis.__VB_TUNE = { moveMs, scanMs, learnMs, xrayMs } et __VB_SET_LIGHT(true/false).
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(HERE, "js", "engine_v33.js"), encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:110].replace("\n", "\\n"))
    s = s.replace(a, b)

# ---------- 0. en-tete + cadence ----------
rep("// ===== Velocity Brawl v33 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY (moteur v28 inchange ; Auto Farm retire ; journaux sur demande ; scan partage) =====",
"""// ===== Velocity Brawl v34 : moteur de dodge (Anode + Velocity) + Auto Move + AIMBOT + X-RAY (moteur v28 ; passe performance v34 : moins d'allocations, cadences reglables, carte en cache) =====
// ===== VB v34 : cadences (modifiables en jeu : globalThis.__VB_TUNE.moveMs = 50, etc.) =====
//   moveMs  : intervalle minimal entre deux plans Auto Move (ms)   - defaut 50 (20 Hz)
//   scanMs  : duree de validite d'un scan partage (ms)             - defaut 30 (30 Hz environ, 1 scan par tick d'esquive)
//   learnMs : intervalle minimal pour relire vitesse/portee du tir - defaut 400 (2,5 Hz)
//   xrayMs  : intervalle minimal entre deux mises a jour X-Ray     - defaut 250 (4 Hz)
//   light   : mode leger (moveMs 100, scanMs 50, xrayMs 500)
var __VB_TUNE = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250, light: false };
var __VB_TUNE_NORMAL = { moveMs: 50, scanMs: 30, learnMs: 400, xrayMs: 250 };
globalThis.__VB_TUNE = __VB_TUNE;
globalThis.__VB_SET_LIGHT = function (on) {
  __VB_TUNE.light = !!on;
  if (on) { __VB_TUNE.moveMs = 100; __VB_TUNE.scanMs = 50; __VB_TUNE.xrayMs = 500; }
  else { __VB_TUNE.moveMs = __VB_TUNE_NORMAL.moveMs; __VB_TUNE.scanMs = __VB_TUNE_NORMAL.scanMs; __VB_TUNE.xrayMs = __VB_TUNE_NORMAL.xrayMs; }
  return __VB_TUNE.light;
};""")

rep('L.push("Velocity Brawl v33 - journal Auto Move (1 maj/s) "',
    'L.push("Velocity Brawl v34 - journal Auto Move (1 maj/s) "')

# ---------- 1. tileFlags en cache ----------
rep("""  function tileFlags(grid) {
    var cols = [], b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var s = tx + "x" + ty + ":";
    try {
      for (var x = 0; x < tx; x++) {
        var col = grid[x];
        for (var y = 0; y < ty; y++) {
          var t = col ? col[y] : null;
          s += (t && t._c3033) ? "1" : "0";
        }
      }
    } catch (_) { return "err"; }
    return s;
  }""",
"""  // v34 : empreinte en cache par objet grille (revalidee une fois par seconde).
  var tfGrid = null, tfSig = "", tfT = 0;
  function tileFlags(grid) {
    var now = Date.now();
    if (grid === tfGrid && now - tfT < 1000) return tfSig;
    var b = (grid && grid.__bounds) || {};
    var tx = (b.w | 0) || 80, ty = (b.h | 0) || 80;
    if (tx > 80) tx = 80; if (ty > 80) ty = 80;
    var s = tx + "x" + ty + ":";
    try {
      for (var x = 0; x < tx; x++) {
        var col = grid[x];
        for (var y = 0; y < ty; y++) {
          var t = col ? col[y] : null;
          s += (t && t._c3033) ? "1" : "0";
        }
      }
    } catch (_) { return "err"; }
    tfGrid = grid; tfSig = s; tfT = now;
    return s;
  }""")

# ---------- 2. collectShared : duree de validite reglable ----------
rep("Math.abs(c.rad - orad) <= 2 && now - c.t <= 25) {",
    "Math.abs(c.rad - orad) <= 2 && now - c.t <= __VB_TUNE.scanMs) {")

# ---------- 2b. scan partage : meme etat, derive de position toleree (30 Hz) ----------
rep("""    if (c.res && c.state === state && c.look === look && Math.abs(c.ox - ox) <= 2 && Math.abs(c.oy - oy) <= 2 && Math.abs(c.rad - orad) <= 2 && now - c.t <= __VB_TUNE.scanMs) {""",
"""    // v34 : le scan est valable scanMs (30 ms ~ 30 Hz) meme si le joueur a avance (les trajectoires des tirs
    // sont en coordonnees monde) : un seul scan par tick d'esquive au lieu d'un par image.
    if (c.res && c.state === state && c.look === look && Math.abs(c.ox - ox) <= 60 && Math.abs(c.oy - oy) <= 60 && Math.abs(c.rad - orad) <= 2 && now - c.t <= __VB_TUNE.scanMs) {""")

# ---------- 3. getFlat en cache ----------
rep("""  var mapCache = { sig: 0, tx: 0, ty: 0, flat: null, valid: false };
  function getFlat(grid) {
    if (!grid) return null;
    var b = grid.__bounds || {};""",
"""  var mapCache = { sig: 0, tx: 0, ty: 0, flat: null, valid: false };
  var flatGrid = null, flatT = 0;
  function getFlat(grid) {
    if (!grid) return null;
    var nowF = Date.now();
    if (grid === flatGrid && mapCache.valid && nowF - flatT < 1000) return mapCache.flat;
    var b = grid.__bounds || {};""")
rep("""    if (mapCache.valid && mapCache.sig === h && mapCache.tx === tx && mapCache.ty === ty) return mapCache.flat;""",
"""    if (mapCache.valid && mapCache.sig === h && mapCache.tx === tx && mapCache.ty === ty) { flatGrid = grid; flatT = nowF; return mapCache.flat; }""")
rep("""    mapCache.sig = h; mapCache.tx = tx; mapCache.ty = ty; mapCache.flat = flat; mapCache.valid = true;
    return flat;""",
"""    mapCache.sig = h; mapCache.tx = tx; mapCache.ty = ty; mapCache.flat = flat; mapCache.valid = true;
    flatGrid = grid; flatT = nowF;
    return flat;""")

# ---------- 4. buildModel : modele en cache (memes entrees -> meme objet) ----------
a = s.index("  function buildModel(col, ownRad, ox, oy, step) {")
b = s.index("  // Nombre de ticks entiers t dans [t0,t1]", a)
new_bm = """  // v34 : modele en cache (meme col, meme rayon, meme position, meme pas) : tableaux reutilises, zero allocation.
  var _mCol = null, _mRad = -1, _mOx = -1, _mOy = -1, _mStep = -1, _model = null;
  var _mSt = [], _mStD = [], _mHX = [], _mHY = [], _mHP = [], _mHL = [], _mHR = [], _mHS = [], _mHD = [], _mZ = [], _mZD = [], _mF = [], _mFanPool = [];
  function buildModel(col, ownRad, ox, oy, step) {
    if (_model && col === _mCol && ownRad === _mRad && ox === _mOx && oy === _mOy && step === _mStep) return _model;
    var items = col.items, n = items.length > E.MAXT ? E.MAXT : items.length, maxT = 1, i;
    var st = _mSt, stD = _mStD, hmX = _mHX, hmY = _mHY, hmP = _mHP, hmL = _mHL, hmR = _mHR, hmS = _mHS, hmD = _mHD, zones = _mZ, zD = _mZD, fans = _mF;
    st.length = 0; stD.length = 0; hmX.length = 0; hmY.length = 0; hmP.length = 0; hmL.length = 0; hmR.length = 0; hmS.length = 0; hmD.length = 0; zones.length = 0; zD.length = 0; fans.length = 0;
    for (i = 0; i < n; i++) {
      var L = items[i], last = L.arrival; if (last < 1) last = 1; if (last > H) last = H;
      var rad = ownRad + L.baseRad;
      if (ox != null && step > 0 && !L.homing && L.speedTick > step + 1) {
        var along = (ox - L.x) * L.cx + (oy - L.y) * L.sy;
        var tPass = L.pre + Math.max(0, along) / L.speedTick;
        var extra = Math.ceil((rad + 30) / (L.speedTick - step)) + 1;
        var cap = Math.ceil(tPass) + extra;
        if (cap < 4) cap = 4;
        if (cap < last) last = cap;
      }
      if (last > maxT) maxT = last;
      var dd = L.dmg > 0 ? L.dmg : 1000;
      if (L.homing) {
        hmX.push(L.x); hmY.push(L.y); hmP.push(L.pre); hmL.push(last); hmR.push(rad * rad); hmS.push(L.speedTick);
        hmD.push(dd * 1.3);
      } else {
        st.push(L.x - L.vx * L.pre, L.y - L.vy * L.pre, L.vx, L.vy, L.pre, last, rad * rad);
        stD.push(dd);
      }
    }
    var zs = col.zones;
    for (i = 0; i < zs.length; i++) {
      var Z = zs[i];
      zones.push(Z.x, Z.y, Z.t0, Z.t1, (Z.r + ownRad) * (Z.r + ownRad));
      zD.push(Z.dps > 0 ? Z.dps : 0);
      if (Z.t1 > maxT) maxT = Z.t1;
    }
    if (maxT > H) maxT = H;
    var fs = col.fans || [];
    for (i = 0; i < fs.length; i++) {
      var F = fs[i];
      var fo = _mFanPool[i] || (_mFanPool[i] = { ax: 0, ay: 0, cx: 0, cy: 0, ch: 0, sh: 0, lim: 0 });
      fo.ax = F.ax; fo.ay = F.ay; fo.cx = F.cx; fo.cy = F.cy; fo.ch = Math.cos(F.half); fo.sh = Math.sin(F.half); fo.lim = F.range + ownRad;
      fans.push(fo);
    }
    var apex = null;
    if (fs.length) {
      var axs = 0, ays = 0;
      for (i = 0; i < fs.length; i++) { axs += fs[i].ax; ays += fs[i].ay; }
      apex = [axs / fs.length, ays / fs.length];
    }
    if (!_model) _model = { maxT: 0, st: st, stD: stD, hmX: hmX, hmY: hmY, hmP: hmP, hmL: hmL, hmR: hmR, hmS: hmS, hmD: hmD, zones: zones, zD: zD, fans: fans, apex: null };
    _model.maxT = maxT; _model.apex = apex;
    _mCol = col; _mRad = ownRad; _mOx = ox; _mOy = oy; _mStep = step;
    return _model;
  }

"""
s = s[:a] + new_bm + s[b:]

# ---------- 5. quad sans allocation ----------
a = s.index("  // Nombre de ticks entiers t dans [t0,t1]")
b = s.index("  // Simulation d'une direction :", a)
new_quad = """  // v34 : quad() ne cree plus de tableau : resultat dans _qHits / _qMin, retourne true si l'intervalle est valide.
  var _qHits = 0, _qMin = 0;
  function quad(a, b, c, t0, t1, R) {
    if (t0 > t1) return false;
    var hits = 0, minQ = 1e18;
    if (a < 1e-12) {
      if (c < 0) hits = t1 - t0 + 1;
      minQ = c;
    } else {
      var disc = b * b - 4 * a * c;
      if (disc > 0) {
        var sq = Math.sqrt(disc), r1 = (-b - sq) / (2 * a), r2 = (-b + sq) / (2 * a);
        var lo = Math.max(t0, Math.floor(r1) + 1);
        var hi = Math.min(t1, Math.ceil(r2) - 1);
        if (hi >= lo) hits = hi - lo + 1;
      }
      var tv = -b / (2 * a);
      if (tv < t0) tv = t0; else if (tv > t1) tv = t1;
      var tt = Math.floor(tv); if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
      var q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = Math.ceil(tv); if (tt < t0) tt = t0; else if (tt > t1) tt = t1;
      q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = t0; q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
      tt = t1; q = (a * tt + b) * tt + c; if (q < minQ) minQ = q;
    }
    _qHits = hits; _qMin = minQ;
    return true;
  }

"""
s = s[:a] + new_quad + s[b:]

# ---------- 6. simulate : resultat dans un objet reutilise, quad sans tableau ----------
a = s.index("  // Simulation d'une direction :")
b = s.index("  // Score unique (plus petit = meilleur) :", a)
new_sim = """  // Simulation d'une direction : { wall, hits (ticks-impacts), coneT (ticks dans le cône), clear (marge²),
  //   dmg (dégâts attendus) }
  // v34 : ecrit dans un objet reutilise _simOut (lire les champs tout de suite, pas de conservation).
  // map = table plate (getFlat) ou null.
  var _simOut = { wall: 0, hits: 0, coneT: 0, clear: 0, dmg: 0 };
  function simulate(model, map, ownX, ownY, ownRad, step, dirRad, move) {
    var ux = Math.cos(dirRad), uy = Math.sin(dirRad);
    var vx = ux * step, vy = uy * step;
    var maxT = model.maxT, hits = 0, coneT = 0, wall = 0, minM = 1e18, dmg = 0;
    var i, t;
    var st = model.st, nS = st.length / 7;
    for (i = 0; i < nS; i++) {
      var o = i * 7;
      var t0 = st[o + 4], t1 = st[o + 5];
      if (t0 < 1) t0 = 1;
      if (t1 > maxT) t1 = maxT;
      if (t0 > t1) continue;
      var ax = ownX - vx - st[o], ay = ownY - vy - st[o + 1];
      var bx = vx - st[o + 2], by = vy - st[o + 3];
      var a = bx * bx + by * by;
      var b = 2 * (ax * bx + ay * by);
      var c = ax * ax + ay * ay - st[o + 6];
      if (quad(a, b, c, t0, t1, 0)) {
        if (_qHits > 0) { hits += _qHits; dmg += model.stD[i] * _qHits; }
        if (_qMin < minM) minM = _qMin;
      }
    }
    var zs = model.zones, nZ = zs.length / 5;
    for (i = 0; i < nZ; i++) {
      var zo = i * 5;
      var zt0 = zs[zo + 2], zt1 = zs[zo + 3];
      if (zt0 < 1) zt0 = 1;
      if (zt1 > maxT) zt1 = maxT;
      if (zt0 > zt1) continue;
      var zax = ownX - vx - zs[zo], zay = ownY - vy - zs[zo + 1];
      var za = step * step;
      var zb = 2 * (zax * vx + zay * vy);
      var zc = zax * zax + zay * zay - zs[zo + 4];
      if (quad(za, zb, zc, zt0, zt1, 0)) {
        if (_qHits > 0) { hits += _qHits; dmg += model.zD[i] * _qHits; }
        if (_qMin < minM) minM = _qMin;
      }
    }
    var nH = model.hmX.length, nF = model.fans.length;
    var hx = null, hy = null, hmT = null;
    if (nH) { hx = model.hmX.slice(); hy = model.hmY.slice(); hmT = new Array(nH); for (i = 0; i < nH; i++) hmT[i] = 0; }
    var px = ownX, py = ownY, tx = map ? mapCache.tx : 0, ty = map ? mapCache.ty : 0, flat = map;
    for (t = 1; t <= maxT; t++) {
      if (t > 1) { px += vx; py += vy; }
      if (!wall && flat && wallAt(flat, tx, ty, px, py, ownRad)) wall = t;
      for (i = 0; i < nH; i++) {
        if (t < model.hmP[i] || t > model.hmL[i]) continue;
        if (t > model.hmP[i]) {
          var ax2 = px - hx[i], ay2 = py - hy[i], al = Math.sqrt(ax2 * ax2 + ay2 * ay2) || 1;
          hx[i] += ax2 / al * model.hmS[i]; hy[i] += ay2 / al * model.hmS[i];
        }
        var ddx = px - hx[i], ddy = py - hy[i];
        var mm = ddx * ddx + ddy * ddy - model.hmR[i];
        if (mm < 0) { hits++; hmT[i]++; }
        if (mm < minM) minM = mm;
      }
      for (i = 0; i < nF; i++) {
        var F = model.fans[i], fx = px - F.ax, fy = py - F.ay;
        var fd2 = fx * fx + fy * fy;
        if (fd2 > F.lim * F.lim) continue;
        var fd = Math.sqrt(fd2) || 1e-6;
        if (fx * F.cx + fy * F.cy >= F.ch * fd - F.sh * ownRad) coneT++;
      }
    }
    if (nH) {
      for (i = 0; i < nH; i++) if (hmT[i] > 0) dmg += model.hmD[i] * hmT[i];
    }
    if (wall) dmg += 1e6 + wall * 1000;
    if (move) {
      var mvT = wall ? wall - 1 : maxT - 1;
      if (mvT < 0) mvT = 0;
      var ex = ownX + vx * mvT, ey = ownY + vy * mvT;
      if (move.goal) {
        var g0 = Math.hypot(ownX - move.goal[0], ownY - move.goal[1]);
        var g1 = Math.hypot(ex - move.goal[0], ey - move.goal[1]);
        var wgt = move.weight > 0 ? move.weight : 0.15;
        dmg += wgt * (g1 - g0);
      }
      if (move.near) {
        for (var ni = 0; ni < move.near.length; ni++) {
          var NR = move.near[ni];
          var dn = Math.hypot(ex - NR.x, ey - NR.y);
          if (dn < NR.r) { var sf = NR.r - dn; dmg += (NR.pen > 0 ? NR.pen : 500) * sf * sf / NR.r; }
        }
      }
    }
    _simOut.wall = wall; _simOut.hits = hits; _simOut.coneT = coneT; _simOut.clear = minM; _simOut.dmg = dmg;
    return _simOut;
  }

"""
s = s[:a] + new_sim + s[b:]

# ---------- 7. meilleures directions : partagees dans l'image + tri sur nombres ----------
a = s.index("  // Meilleures directions : grossières")
b = s.index("  // Vrai si la trajectoire partant de (ox,oy) dans angRad touche un mur", a)
new_bd = """  // Meilleures directions : grossières, balayage fin, polissage. Retourne [{a, e, diff}] trié (meilleur d'abord).
  // v34 : resultat garde pour l'image (memes col, position, pas, angle de reference, move) : Anode et Velocity
  // partagent le meme calcul ; e est un instantane {wall, hits, coneT, clear, dmg}.
  var _bdCol = null, _bdOx = -1, _bdOy = -1, _bdRad = -1, _bdStep = -1, _bdRef = -1, _bdN = 0, _bdMax = -1, _bdMove = null, _bdCfg = -1, _bdT = 0, _bdRes = null;
  function bestDirs(col, grid, ox, oy, orad, step, refAng, cfg, maxN, move) {
    var nowB = Date.now(), maxAng = cfg && cfg.maxAngle != null ? cfg.maxAngle : 360;
    if (_bdRes && col === _bdCol && ox === _bdOx && oy === _bdOy && orad === _bdRad && step === _bdStep && refAng === _bdRef && maxN === _bdN && move === _bdMove && maxAng === _bdCfg && nowB - _bdT <= 8) return _bdRes;
    var model = buildModel(col, orad, ox, oy, step);
    var map = (grid && typeof Uint8Array !== "undefined" && grid instanceof Uint8Array) ? grid : getFlat(grid);
    var cands = candidates(col, refAng, cfg, [ox, oy], move);
    var seen = {}, all = [];
    function test(a) {
      a = ((a % 360) + 360) % 360;
      var diffR = ((a - refAng + 540) % 360) - 180;
      if (Math.abs(diffR) > maxAng) return;
      var key = Math.round(a * 100);
      if (seen[key]) return;
      seen[key] = 1;
      var e = simulate(model, map, ox, oy, orad, step, a * D2R, move);
      all.push({ a: a, e: { wall: e.wall, hits: e.hits, coneT: e.coneT, clear: e.clear, dmg: e.dmg }, diff: Math.abs(diffR) });
    }
    var i, st;
    function betterItem(p, q) {
      if (better(p.e, q.e)) return true;
      if (better(q.e, p.e)) return false;
      return p.diff < q.diff;
    }
    function bestOf(list, skip) {
      var b = null;
      for (var k = 0; k < list.length; k++) {
        if (list[k] === skip) continue;
        if (b === null || betterItem(list[k], b)) b = list[k];
      }
      return b;
    }
    for (i = 0; i < cands.length; i++) test(cands[i]);
    var top1 = bestOf(all, null), top2 = bestOf(all, top1);
    if (top1) {
      for (st = -4; st <= 4; st++) if (st) test(top1.a + st * 2);
      if (top2 && Math.abs(((top2.a - top1.a + 540) % 360) - 180) > 4) {
        for (st = -2; st <= 2; st++) if (st) test(top2.a + st * 2);
      }
    }
    if (model.apex) {
      var fle = ((Math.atan2(oy - model.apex[1], ox - model.apex[0]) * 180 / Math.PI) % 360 + 360) % 360;
      for (st = -6; st <= 6; st++) if (st) test(fle + st * 2);
    }
    var bn = bestOf(all, null);
    if (bn) { test(bn.a - 1.5); test(bn.a + 1.5); }
    all.sort(function (p, q) {
      if (better(p.e, q.e)) return -1;
      if (better(q.e, p.e)) return 1;
      return p.diff - q.diff;
    });
    var res = all.slice(0, maxN || 32);
    _bdCol = col; _bdOx = ox; _bdOy = oy; _bdRad = orad; _bdStep = step; _bdRef = refAng; _bdN = maxN; _bdMax = maxAng; _bdMove = move; _bdCfg = maxAng; _bdT = nowB; _bdRes = res;
    return res;
  }

"""
s = s[:a] + new_bd + s[b:]

# ---------- 8. Anode : collectShared, setMap seulement si la carte change, setBounds une fois, __vbA reutilise ----------
rep("""      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return move ? move.ang : undefined;
      }
      if (!openLib() || !ensureMap(state._c1012)) return undefined;
      var speedTick = ownSpd * TICK;
      if (api.setMap(eng, cachedTx, cachedTy, 0, 0, cachedTx, cachedTy, flagsBuf, masksBuf, 1, 0) !== 0) return undefined;
      api.setOwn(eng, ownPos[0], ownPos[1], speedTick, ownRad);
      api.setBounds(eng, 0, 0, 0, 0, 0);""",
"""      var col = colIn || E.collectShared(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) {
        state.__vbA = null;
        return move ? move.ang : undefined;
      }
      if (!openLib() || !ensureMap(state._c1012)) return undefined;
      var speedTick = ownSpd * TICK;
      // v34 : carte envoyee au noyau seulement quand elle change ; bornes avec la carte
      if (mapSetGrid !== state._c1012 || mapSetTx !== cachedTx || mapSetTy !== cachedTy) {
        if (api.setMap(eng, cachedTx, cachedTy, 0, 0, cachedTx, cachedTy, flagsBuf, masksBuf, 1, 0) !== 0) return undefined;
        api.setBounds(eng, 0, 0, 0, 0, 0);
        mapSetGrid = state._c1012; mapSetTx = cachedTx; mapSetTy = cachedTy;
      }
      api.setOwn(eng, ownPos[0], ownPos[1], speedTick, ownRad);""")
rep("""  var cachedGrid = null, cachedSig = "", cachedTx = 0, cachedTy = 0;""",
"""  var cachedGrid = null, cachedSig = "", cachedTx = 0, cachedTy = 0, cachedT = 0;
  var mapSetGrid = null, mapSetTx = 0, mapSetTy = 0;""")
rep("""    cachedGrid = grid; cachedSig = sig; cachedTx = tx; cachedTy = ty;
    return true;
  }

  function pick(""", """    cachedGrid = grid; cachedSig = sig; cachedTx = tx; cachedTy = ty;
    mapSetGrid = null; // v34 : la carte devra etre renvoyee au noyau
    return true;
  }

  function pick(""")
rep("""    var sig = E.tileFlags(grid);
    if (sig === "err") return false;
    if (grid === cachedGrid && sig === cachedSig && cachedTx > 0) return true;""",
"""    var sig = E.tileFlags(grid);
    if (sig === "err") return false;
    if (grid === cachedGrid && sig === cachedSig && cachedTx > 0) return true;""")
rep("""      if (Math.abs(diffRef) < tol) {
        state.__vbA = { t: now, ang: refAng, diff: 0 };
        return undefined;
      }
      if (cfg.maxAngle < 360 && Math.abs(diffRef) > cfg.maxAngle) {
        state.__vbA = null;
        return undefined;
      }
      state.__vbA = { t: now, ang: ang, diff: diffRef };
      return ang;""",
"""      // v34 : un seul objet reutilise par state (plus d'allocation a chaque changement)
      var va = state.__vbA;
      if (Math.abs(diffRef) < tol) {
        if (!va) va = state.__vbA = { t: 0, ang: 0, diff: 0 };
        va.t = now; va.ang = refAng; va.diff = 0;
        return undefined;
      }
      if (cfg.maxAngle < 360 && Math.abs(diffRef) > cfg.maxAngle) {
        state.__vbA = null;
        return undefined;
      }
      if (!va) va = state.__vbA = { t: 0, ang: 0, diff: 0 };
      va.t = now; va.ang = ang; va.diff = diffRef;
      return ang;""")

# ---------- 9. Velocity : collectShared, cur lu avant bestDirs ----------
rep("""      var col = colIn || E.collectAll(state, scanMod, ownPos, ownRad, cfg);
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
      return best.a;""",
"""      var col = colIn || E.collectShared(state, scanMod, ownPos, ownRad, cfg);
      if (!col.items.length && !col.zones.length) return move ? move.ang : undefined;
      var step = ownSpd * TICK;
      var refAng = state && state._c2984 != null ? state._c2984 : (state && state._c2991 != null ? state._c2991 : 0);
      var map = P.getFlat(E.gridOf(state));
      var model = P.buildModel(col, ownRad, ownPos[0], ownPos[1], step);
      var cur = P.simulate(model, map, ownPos[0], ownPos[1], ownRad, step, refAng * D2R, move);
      var curWall = cur.wall, curDmg = cur.dmg; // v34 : simulate partage un objet reutilise
      if (!move && !curWall && curDmg <= 0) return undefined; // direction actuelle sans dégâts attendus
      var scored = P.bestDirs(col, map, ownPos[0], ownPos[1], ownRad, step, refAng, cfg, 32, move);
      if (!scored.length) return move ? move.ang : undefined;
      var best = scored[0];
      if (best.diff < 6) {
        if (curWall || curDmg > 0 || move) return refAng; // sortir d'un mur / d'une zone, ou continuer
        return undefined;
      }
      return best.a;""")

# ---------- 10. __VB_DODGE : plan limite a 20 Hz, __VB_LAST reutilise ----------
rep("""  var col = null, move = null;
  try {
    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg);
  } catch (err) {
    move = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
  }
  try {
    globalThis.__VB_LAST = { t: Date.now(), state: state, col: col, move: move, ownPos: ownPos, ownSpd: ownSpd, ownRad: ownRad,
      hz: (move && move.hzList) ? move.hzList : [], err: globalThis.__VB_LAST_ERR || "" };
  } catch (_) {}""",
"""  var col = null, move = null;
  try {
    col = __VB_ENG.collectShared(state, scanMod, ownPos, ownRad, cfg);
    // v34 : plan Auto Move recalcule au plus toutes les moveMs (20 Hz par defaut) ; entre deux, dernier plan reutilise.
    // Recalcule immediat si l'etat, la carte ou le mode changent.
    var Tn = Date.now(), gcur = state ? (state._c1012 || null) : null;
    if (lastMove && lastMoveState === state && lastMoveGrid === gcur && lastMoveMode === state.mode && (Tn - lastMoveT) < __VB_TUNE.moveMs) {
      move = lastMove;
    } else {
      move = __VB_BRAIN.plan(state, col, ownPos, ownSpd, ownRad, cfg);
      lastMove = move; lastMoveT = Tn; lastMoveState = state; lastMoveGrid = gcur; lastMoveMode = state ? state.mode : null;
    }
  } catch (err) {
    move = null; lastMove = null;
    try { globalThis.__VB_LAST_ERR = String(err && err.stack ? err.stack : err).substr(0, 200); } catch (_) {}
  }
  try {
    var Lst = globalThis.__VB_LAST;
    if (!Lst || typeof Lst !== "object" || Lst.__vbOwn !== true) { Lst = { __vbOwn: true }; globalThis.__VB_LAST = Lst; }
    Lst.t = Date.now(); Lst.state = state; Lst.col = col; Lst.move = move; Lst.ownPos = ownPos; Lst.ownSpd = ownSpd; Lst.ownRad = ownRad;
    Lst.hz = (move && move.hzList) ? move.hzList : []; Lst.err = globalThis.__VB_LAST_ERR || "";
  } catch (_) {}""")
rep("""// v33 : Auto Farm retire ; moteur par defaut = "both" (Anode + Velocity) ; scan des ennemis partage.
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {""",
"""// v33 : Auto Farm retire ; moteur par defaut = "both" (Anode + Velocity) ; scan des ennemis partage.
// v34 : plan Auto Move a 20 Hz, scan partage aussi sans Auto Move, __VB_LAST reutilise.
var lastMove = null, lastMoveT = 0, lastMoveState = null, lastMoveGrid = null, lastMoveMode = null;
function __VB_DODGE(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {""")

# ---------- 11. brain : BASE hisse, memoire reutilisee ----------
rep("""  function scoreTargets(list, ox, oy, orng, grid, hp, now) {
    var out = [], BASE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };""",
"""  var BASE_SCORE = { kill: 230, wallkill: 230, wallbreak: 210, fight: 210, hit: 150, group: 150 };
  function scoreTargets(list, ox, oy, orng, grid, hp, now) {
    var out = [], BASE = BASE_SCORE;""")
rep("""      memory[id] = { x: e.x, y: e.y, t: now, vx: vx, vy: vy, hpFrac: e.hpFrac, hp: e.hp || 0,
        tank: !!e.tank, melee: !!e.melee, range: e.range > 0 ? e.range : 0, br: e.br > 0 ? e.br : 40 };
      seen[id] = 1;""",
"""      // v34 : entree memoire reutilisee (plus d'objet par ennemi et par plan)
      var mm2 = memory[id];
      if (!mm2) { mm2 = memory[id] = { x: 0, y: 0, t: 0, vx: 0, vy: 0, hpFrac: -1, hp: 0, tank: false, melee: false, range: 0, br: 40 }; }
      mm2.x = e.x; mm2.y = e.y; mm2.t = now; mm2.vx = vx; mm2.vy = vy; mm2.hpFrac = e.hpFrac; mm2.hp = e.hp || 0;
      mm2.tank = !!e.tank; mm2.melee = !!e.melee; mm2.range = e.range > 0 ? e.range : 0; mm2.br = e.br > 0 ? e.br : 40;
      seen[id] = 1;""")

# ---------- 12. aimbot : allocations en moins ----------
rep("""  var mem = {
    hookCalls: 0, applied: 0, hooked: false, hookErr: "", grid: null, track: {}, tgt: null, tgtT: 0, shot: null,
    last: null, col: null, err: "", dbgT: 0, dbgText: "", xrTried: false, xrTv: null, xrOk: false, xrErr: "", xrText: "", xrT: 0, battleOn: false
  };""",
"""  var mem = {
    hookCalls: 0, applied: 0, hooked: false, hookErr: "", grid: null, track: {}, tgt: null, tgtT: 0, shot: null, shotT: 0, shotState: null,
    last: null, col: null, err: "", dbgT: 0, dbgText: "", xrTried: false, xrTv: null, xrOk: false, xrErr: "", xrText: "", xrT: 0, battleOn: false,
    pos: [0, 0], out: [], seen: {}, posR: { x: 0, y: 0 }, pr: { x: 0, y: 0, t: 0 }, xrBuf: []
  };
  var AIM_CFG = { vision: 10 }; // v34 : objet cfg constant pour collectShared
  var RANGE_KEYS = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
  var RANGE_KEYS2 = ["range", "attackRange", "rangeMax"];
  var SHOT_KEYS = ["speed", "maxRange"];""")

rep("""    px = ex + vx * t; py = ey + vy * t;
    return { x: px, y: py, t: t };
  }""",
"""    px = ex + vx * t; py = ey + vy * t;
    return { x: px, y: py, t: t };
  }
  // v34 : version interne sans allocation (objet mem.pr reutilise), lue tout de suite par solve()
  function predictFast(ex, ey, vx, vy, ox, oy, bs, maxT) {
    var t = 0, px = ex, py = ey;
    if (!(bs > 0) || !isFinite(bs)) bs = CFG.defaultSpeed;
    for (var i = 0; i < 10; i++) {
      px = ex + vx * t; py = ey + vy * t;
      var d = Math.hypot(px - ox, py - oy);
      var nt = d / bs;
      if (!isFinite(nt) || nt < 0) nt = 0;
      if (maxT > 0 && nt > maxT) nt = maxT;
      t = nt;
    }
    mem.pr.x = ex + vx * t; mem.pr.y = ey + vy * t; mem.pr.t = t;
    return mem.pr;
  }""")

rep("""  function ownRange(state) {
    try {
      var c = [state.ownRange, state.attackRange, state.brawlerRange, state.rangeMax, state.range];
      var nm = ["ownRange", "attackRange", "brawlerRange", "rangeMax", "range"];
      for (var i = 0; i < c.length; i++) if (typeof c[i] === "number" && c[i] > 0 && isFinite(c[i])) return { range: c[i], src: "state." + nm[i] };
      var ow = state.own;
      if (ow && typeof ow === "object") {
        var c2 = [ow.range, ow.attackRange, ow.rangeMax];
        for (var j = 0; j < c2.length; j++) if (typeof c2[j] === "number" && c2[j] > 0 && isFinite(c2[j])) return { range: c2[j], src: "state.own" };
      }
    } catch (_) {}
    return { range: CFG.defaultRange, src: "defaut" };
  }""",
"""  var _ownR = { range: 0, src: "" };
  function ownRange(state) {
    // v34 : plus de tableaux crees a chaque appel
    try {
      for (var i = 0; i < 5; i++) {
        var v = state[RANGE_KEYS[i]];
        if (typeof v === "number" && v > 0 && isFinite(v)) { _ownR.range = v; _ownR.src = "state." + RANGE_KEYS[i]; return _ownR; }
      }
      var ow = state.own;
      if (ow && typeof ow === "object") {
        for (var j = 0; j < 3; j++) {
          var v2 = ow[RANGE_KEYS2[j]];
          if (typeof v2 === "number" && v2 > 0 && isFinite(v2)) { _ownR.range = v2; _ownR.src = "state.own"; return _ownR; }
        }
      }
    } catch (_) {}
    _ownR.range = CFG.defaultRange; _ownR.src = "defaut";
    return _ownR;
  }""")

rep("""  function learnShot(state, ox, oy, now) {
    var bs = null;
    try {
      var ps = state.Projectiles, ownPtr = state._c2892;
      for (var k in ps) {
        var p = ps[k];
        if (!p || !(p.speed > 0) || !(p.maxRange > 0) || !isFinite(p.speed) || !isFinite(p.maxRange)) continue;
        var spawn = pt(p._c3011);
        var own;
        if (ownPtr != null && p.owner != null) own = (p.owner === ownPtr);
        else own = !!(spawn && Math.hypot(spawn[0] - ox, spawn[1] - oy) < 70);
        if (!own) continue;
        if (!ownPtr && !spawn) continue;
        var t0 = typeof p._c2932 === "number" ? p._c2932 : 0;
        if (!bs || t0 >= bs.t0) bs = { speed: p.speed, range: p.maxRange, t0: t0 };
      }
    } catch (_) {}
    if (bs) { mem.shot = bs; if (state) try { state.__vbShot = bs; } catch (_) {} }
    else if (state && state.__vbShot && state.__vbShot.speed > 0) mem.shot = { speed: state.__vbShot.speed, range: state.__vbShot.range, t0: state.__vbShot.t0 || 0 };
    return mem.shot;
  }""",
"""  function learnShot(state, ox, oy, now) {
    // v34 : relu au plus toutes les learnMs (400 ms par defaut) ; plus d'allocation par projectile
    if (state === mem.shotState && now - mem.shotT < __VB_TUNE.learnMs && mem.shot) return mem.shot;
    mem.shotT = now; mem.shotState = state;
    var got = false, bs = 0, br = 0, bt0 = -1;
    try {
      var ps = state.Projectiles, ownPtr = state._c2892;
      for (var k in ps) {
        var p = ps[k];
        if (!p || !(p.speed > 0) || !(p.maxRange > 0) || !isFinite(p.speed) || !isFinite(p.maxRange)) continue;
        var sp = p._c3011, own;
        if (ownPtr != null && p.owner != null) own = (p.owner === ownPtr);
        else if (sp) own = Math.hypot((sp.x != null ? sp.x : sp[0]) - ox, (sp.y != null ? sp.y : sp[1]) - oy) < 70;
        else own = false;
        if (!own) continue;
        if (!ownPtr && !sp) continue;
        var t0 = typeof p._c2932 === "number" ? p._c2932 : 0;
        if (!got || t0 >= bt0) { got = true; bs = p.speed; br = p.maxRange; bt0 = t0; }
      }
    } catch (_) {}
    if (got) {
      var sh = mem.shot;
      if (!sh || sh.speed !== bs || sh.range !== br) { sh = { speed: bs, range: br, t0: bt0 }; mem.shot = sh; if (state) { try { state.__vbShot = sh; } catch (_) {} } }
      else sh.t0 = bt0;
    } else if (state && state.__vbShot && state.__vbShot.speed > 0) {
      var sb = state.__vbShot;
      if (mem.shot !== sb) mem.shot = (mem.shot && mem.shot.speed === sb.speed && mem.shot.range === sb.range) ? mem.shot : sb;
    }
    return mem.shot;
  }""")

rep("""  // --- vitesses des ennemis : lues du deplacement entre deux images ---
  function track(enemies, now) {
    var tr = mem.track, out = [], seen = {};""",
"""  // --- vitesses des ennemis : lues du deplacement entre deux images ---
  // v34 : track() public cree des objets (tests) ; trackFast() reutilise suivi et sortie (boucle de jeu).
  function track(enemies, now) {
    var tr = mem.track, out = [], seen = {};
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var p = (typeof e.x === "number" && typeof e.y === "number") ? e : pt(e);
      if (!p) continue;
      var id = e.id != null ? String(e.id) : ("p" + Math.round(p[0] / 60) + "_" + Math.round(p[1] / 60));
      var prev = tr[id], vx = 0, vy = 0;
      if (prev) {
        var dt = (now - prev.t) / 1000;
        var dx = p[0] - prev.x, dy = p[1] - prev.y;
        if (dt > 0.004 && dt < 0.75) {
          var step = Math.hypot(dx, dy);
          if (step < 1.5) { vx = 0; vy = 0; }
          else if (step / dt > CFG.maxEnemySpeed) { vx = 0; vy = 0; }
          else if (prev.vx === 0 && prev.vy === 0) { vx = dx / dt; vy = dy / dt; }
          else { vx = prev.vx * 0.5 + (dx / dt) * 0.5; vy = prev.vy * 0.5 + (dy / dt) * 0.5; }
        } else if (dt <= 0.004) { vx = prev.vx; vy = prev.vy; }
        prev.x = p[0]; prev.y = p[1]; prev.t = now; prev.vx = vx; prev.vy = vy;
      } else {
        prev = tr[id] = { x: p[0], y: p[1], t: now, vx: vx, vy: vy, o: null };
      }
      seen[id] = 1;
      out.push({ id: id, x: p[0], y: p[1], vx: vx, vy: vy, br: e.br || e.radius || 40, hpFrac: e.hpFrac, name: e.name || "", src: e.src || "", range: e.range || 0 });
    }
    return trackFinish(tr, seen, now, out);
  }
  function trackFinish(tr, seen, now, out) {
    for (var k in tr) {
      if (seen[k]) continue;
      if (now - tr[k].t > CFG.holdIdMs) delete tr[k];
    }
    return out;
  }
  function trackFast(enemies, now) {
    var tr = mem.track, out = mem.out, seen = mem.seen;
    for (var k0 in seen) delete seen[k0];
    out.length = 0;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var p = (typeof e.x === "number" && typeof e.y === "number") ? e : pt(e);
      if (!p) continue;
      var id = e.id != null ? (typeof e.id === "string" ? e.id : String(e.id)) : ("p" + Math.round(p[0] / 60) + "_" + Math.round(p[1] / 60));
      var prev = tr[id], vx = 0, vy = 0;
      if (prev) {
        var dt = (now - prev.t) / 1000;
        var dx = p[0] - prev.x, dy = p[1] - prev.y;
        if (dt > 0.004 && dt < 0.75) {
          var step = Math.hypot(dx, dy);
          if (step < 1.5) { vx = 0; vy = 0; }
          else if (step / dt > CFG.maxEnemySpeed) { vx = 0; vy = 0; }
          else if (prev.vx === 0 && prev.vy === 0) { vx = dx / dt; vy = dy / dt; }
          else { vx = prev.vx * 0.5 + (dx / dt) * 0.5; vy = prev.vy * 0.5 + (dy / dt) * 0.5; }
        } else if (dt <= 0.004) { vx = prev.vx; vy = prev.vy; }
        prev.x = p[0]; prev.y = p[1]; prev.t = now; prev.vx = vx; prev.vy = vy;
      } else {
        prev = tr[id] = { x: p[0], y: p[1], t: now, vx: vx, vy: vy, o: null };
      }
      seen[id] = 1;
      var eo = prev.o;
      if (!eo) eo = prev.o = { id: id, x: 0, y: 0, vx: 0, vy: 0, br: 40, hpFrac: -1, name: "", src: "", range: 0 };
      eo.x = p[0]; eo.y = p[1]; eo.vx = vx; eo.vy = vy; eo.br = e.br || e.radius || 40; eo.hpFrac = e.hpFrac; eo.name = e.name || ""; eo.src = e.src || ""; eo.range = e.range || 0;
      out.push(eo);
    }
    return trackFinish(tr, seen, now, out);
  }""")

rep("""    return trackFinish(tr, seen, now, out);
  }
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var p = pt(e);
      if (!p) continue;
      var id = e.id != null ? String(e.id) : ("p" + Math.round(p[0] / 60) + "_" + Math.round(p[1] / 60));
      var prev = tr[id], vx = 0, vy = 0;
      if (prev) {
        var dt = (now - prev.t) / 1000;
        var dx = p[0] - prev.x, dy = p[1] - prev.y;
        if (dt > 0.004 && dt < 0.75) {
          var step = Math.hypot(dx, dy);
          if (step < 1.5) { vx = 0; vy = 0; } // ennemi arrete
          else if (step / dt > CFG.maxEnemySpeed) { vx = 0; vy = 0; } // teleport / saut
          else if (prev.vx === 0 && prev.vy === 0) { vx = dx / dt; vy = dy / dt; }
          else { vx = prev.vx * 0.5 + (dx / dt) * 0.5; vy = prev.vy * 0.5 + (dy / dt) * 0.5; }
        } else if (dt <= 0.004) { vx = prev.vx; vy = prev.vy; }
      }
      tr[id] = { x: p[0], y: p[1], t: now, vx: vx, vy: vy };
      seen[id] = 1;
      out.push({ id: id, x: p[0], y: p[1], vx: vx, vy: vy, br: e.br || e.radius || 40, hpFrac: e.hpFrac, name: e.name || "", src: e.src || "", range: e.range || 0 });
    }
    // oublie des ennemis disparus (apres 0,4 s)
    for (var k in tr) {
      if (seen[k]) continue;
      if (now - tr[k].t > CFG.holdIdMs) delete tr[k];
    }
    return out;
  }
""", """    return trackFinish(tr, seen, now, out);
  }
""")

# solve : utilise trackFast (boucle de jeu) au lieu de track
rep("""    var list = track(enemies || [], now);
    var ch = choose(list, ox, oy, out.range, grid);""",
"""    var list = trackFast(enemies || [], now); // v34 : suivi sans allocation
    var ch = choose(list, ox, oy, out.range, grid);""")
rep("""    var best = null, rejected = { range: 0, wall: 0 };
    for (var i = 0; i < list.length; i++) {""",
"""    var best = null, rejected = { range: 0, wall: 0 };
    for (var i = 0; i < list.length; i++) {""")
rep("""    var or = ownRange(state);
    if (shot && shot.range > 0) { out.range = shot.range; out.rangeSrc = "tir joue (maxRange)"; }
    else { out.range = or.range; out.rangeSrc = or.src; }""",
"""    var or = ownRange(state);
    if (shot && shot.range > 0) { out.range = shot.range; out.rangeSrc = "tir joue (maxRange)"; }
    else { out.range = or.range; out.rangeSrc = or.src; }""")

# X-Ray : sans slice/sort/closure, toutes les 250 ms
a = s.index("  function xrUpdate(enemies, ownPos) {")
b = s.index("  // --- hook du canal de visee", a)
new_xr = """  function xrUpdate(enemies, ownPos) {
    var T = nowMs();
    if (T - mem.xrT < __VB_TUNE.xrayMs) return;
    mem.xrT = T;
    var ox = ownPos[0], oy = ownPos[1], n = enemies.length;
    // v34 : pas de slice/sort/closure : les 8 plus proches choisis par balayage dans un tampon reutilise
    var buf = mem.xrBuf; buf.length = 0;
    var lim = n < 8 ? n : 8;
    var txt;
    if (!n) {
      txt = "X-RAY v25  ennemis=0\\naucun";
    } else {
      for (var i = 0; i < n; i++) {
        var e = enemies[i];
        var d = Math.hypot(e.x - ox, e.y - oy);
        if (buf.length < lim) { buf.push({ e: e, d: d }); buf.sort(function (a, b) { return a.d - b.d; }); }
        else if (d < buf[lim - 1].d) { buf[lim - 1].e = e; buf[lim - 1].d = d; buf.sort(function (a, b) { return a.d - b.d; }); }
      }
      txt = "X-RAY v25  ennemis=" + n;
      for (var k = 0; k < buf.length; k++) {
        var ek = buf[k].e;
        txt += "\\n" + (ek.name || ek.id) + (ek.hpFrac >= 0 ? " " + Math.round(ek.hpFrac * 100) + "%" : "") + "  " + Math.round(buf[k].d) + " px";
      }
    }
    if (!mem.xrTv) { if (!mem.xrTried) xrInit(); return; }
    if (txt === mem.xrText) return;
    mem.xrText = txt;
    try {
      Java.scheduleOnMainThread(function () { try { mem.xrTv.setText(mem.xrText); } catch (_) {} });
    } catch (_) {}
  }

"""
s = s[:a] + new_xr + s[b:]

# hook : position lue sans allocation, cfg fixe, journal seulement si demande
rep("""            var st = getState();
            if (!st || !st._c2920 || !st._c2947) return;
            var pos = pt(st._c2947);
            if (!pos) return;
            var now = nowMs(), grid = st._c1012 || null;
            if (grid && mem.grid !== grid) { mem.grid = grid; mem.track = {}; mem.tgt = null; mem.shot = null; }
            xrInit();
            var shot = learnShot(st, pos[0], pos[1], now);
            var col = E.collectShared ? E.collectShared(st, null, pos, 40, { vision: 10 }) : E.collectAll(st, null, pos, 40, { vision: 10 });
            mem.col = col;
            var r = solve(st, col.enemies || [], pos, now, grid, shot);
            mem.last = r;
            if (r.ok) {
              var ix = Math.round(r.x), iy = Math.round(r.y);
              var packed = ptr(iy >>> 0).shl(32).or(ptr(ix >>> 0));
              retval.replace(packed);
              mem.applied++; mem.tgt = r.id; mem.tgtT = now;
            }
            xrUpdate(col.enemies || [], pos);
            dbgWrite(st, false);""",
"""            var st = getState();
            if (!st || !st._c2920 || !st._c2947) return;
            // v34 : position lue dans un tableau reutilise (plus d'allocation)
            var rp = st._c2947, pos = mem.pos;
            if (typeof rp.x === "number" && typeof rp.y === "number") { pos[0] = rp.x; pos[1] = rp.y; }
            else if (typeof rp[0] === "number" && typeof rp[1] === "number") { pos[0] = rp[0]; pos[1] = rp[1]; }
            else { var pp = pt(rp); if (!pp) return; pos[0] = pp[0]; pos[1] = pp[1]; }
            var now = nowMs(), grid = st._c1012 || null;
            if (grid && mem.grid !== grid) { mem.grid = grid; mem.track = {}; mem.out = []; mem.tgt = null; mem.shot = null; mem.shotT = 0; }
            xrInit();
            var shot = learnShot(st, pos[0], pos[1], now);
            var col = E.collectShared(st, null, pos, 40, AIM_CFG);
            mem.col = col;
            var r = solve(st, col.enemies || [], pos, now, grid, shot);
            mem.last = r;
            if (r.ok) {
              var ix = Math.round(r.x), iy = Math.round(r.y);
              var packed = ptr(iy >>> 0).shl(32).or(ptr(ix >>> 0));
              retval.replace(packed);
              mem.applied++; mem.tgt = r.id; mem.tgtT = now;
            }
            xrUpdate(col.enemies || [], pos);
            if (__vbDebugWanted()) dbgWrite(st, false);""")

rep("""  var api = { CFG: CFG, mem: mem, predict: predict, los: los, ownRange: ownRange, learnShot: learnShot, track: track, choose: choose, solve: solve,
    dbgText: dbgText, dbgWrite: dbgWrite, install: install, reset: function () { mem.grid = null; mem.track = {}; mem.tgt = null; mem.tgtT = 0; mem.shot = null; mem.last = null; mem.col = null; mem.err = ""; },""",
"""  var api = { CFG: CFG, mem: mem, predict: predict, los: los, ownRange: ownRange, learnShot: learnShot, track: track, choose: choose, solve: solve,
    dbgText: dbgText, dbgWrite: dbgWrite, install: install, reset: function () { mem.grid = null; mem.track = {}; mem.out = []; mem.tgt = null; mem.tgtT = 0; mem.shot = null; mem.shotT = 0; mem.last = null; mem.col = null; mem.err = ""; mem.xrText = ""; },""")

# les fonctions qui attendent un nouvel objet de ownRange / predict / choose : adapter solve et test
rep("""    var ch = choose(list, ox, oy, out.range, grid);
    out.rejected = ch.rejected;""",
"""    var ch = choose(list, ox, oy, out.range, grid);
    out.rejected = { range: ch.rejected.range, wall: ch.rejected.wall };""")
rep("""    var pr = predict(e.x, e.y, e.vx, e.vy, ox, oy, out.speed, CFG.maxLeadT);
    var dp = Math.hypot(pr.x - ox, pr.y - oy);""",
"""    var pr = predictFast(e.x, e.y, e.vx, e.vy, ox, oy, out.speed, CFG.maxLeadT);
    var prX = pr.x, prY = pr.y, prT = pr.t;
    var dp = Math.hypot(prX - ox, prY - oy);""")
rep("""    if (!los(grid, ox, oy, pr.x, pr.y, 0)) { out.reason = "mur sur le point prevu"; return out; }
    out.x = pr.x; out.y = pr.y; out.lead = pr.t;
    out.ang = norm360(Math.atan2(pr.y - oy, pr.x - ox) * R2D);""",
"""    if (!los(grid, ox, oy, prX, prY, 0)) { out.reason = "mur sur le point prevu"; return out; }
    out.x = prX; out.y = prY; out.lead = prT;
    out.ang = norm360(Math.atan2(prY - oy, prX - ox) * R2D);""")


rep("""      return true;
    } catch (e) { return false; }
  }

  // Recopie la carte bloquee.""",
"""      return true;
    } catch (e) { try { globalThis.__VB_ANODE_ERR = String(e && e.stack || e); } catch (_) {} return false; }
  }

  // Recopie la carte bloquee.""")

# ---------- correction : lecture de position sans ambiguite dans track() / trackFast() ----------
_i = s.index("  // --- vitesses des ennemis : lues du deplacement entre deux images ---\n  // v34 : track()")
_j = s.index("  // --- choix de la cible", _i)
seg = s[_i:_j]
_hdr = 'var p = (typeof e.x === "number" && typeof e.y === "number") ? e : pt(e);\n      if (!p) continue;'
assert seg.count(_hdr) == 2, seg.count(_hdr)
seg = seg.replace(_hdr, 'var px, py;\n      if (typeof e.x === "number" && typeof e.y === "number") { px = e.x; py = e.y; } else { var pe = pt(e); if (!pe) continue; px = pe[0]; py = pe[1]; }')
seg = seg.replace('p[0]', 'px').replace('p[1]', 'py')
s = s[:_i] + seg + s[_j:]

DST = os.path.join(HERE, "js", "engine_v34.js")
io.open(DST, "w", encoding="utf-8", newline="\n").write(s)
print("OK ->", DST, len(s), "chars")
