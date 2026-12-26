// ===== Velocity Brawl v25 : Aimbot (__VB_AIM) + X-Ray (meme lecture des ennemis) =====
// Remplace l'aimbot du mod (desactive au demarrage : Config._c136, _c140, _c4504, _c124 = false).
// Canal : meme fonction native que l'aimbot du mod (NativeAPI._c255._c1269._c2876) ; on remplace le point
// de visee renvoye par le point predit (x dans les 32 bits bas, y dans les 32 bits hauts).
//  - cible : ennemi dans la portee reelle (tir joueur observe, sinon champ du joueur, sinon 1800 px) + marge 30 px,
//    ligne de vue sans mur (tuiles bloquees _c3033) ; centre de la hitbox ;
//  - vitesse ennemie : lue du deplacement entre deux images (lissage 50 %, 0 si l'ennemi s'arrete, rejet si teleport) ;
//  - vitesse de balle : lue du projectile du joueur (speed, maxRange) ; defaut 2200 px/s avant le premier tir ;
//  - prediction : position future = position + vitesse x temps de vol, 10 iterations ;
//  - journal : save/vb_aimbot_debug.txt (1 maj/s) + __VB_AUTO_DEBUG (__VB_TEST.AIM.DBG pour Node) ;
//  - X-Ray : panneau texte a l'ecran (TextView overlay Android) : nom / vie / distance des ennemis lus
//    (buissons et invisibilite compris car lus en memoire), sans les trains ni le decor.
var __VB_AIM = (function () {
  var E = __VB_ENG, R2D = E.R2D;
  var CFG = { defaultSpeed: 2200, defaultRange: 1800, margin: 30, maxLeadT: 2.0, losStep: 30, maxEnemySpeed: 1600, holdIdMs: 400 };
  var mem = {
    hookCalls: 0, applied: 0, hooked: false, hookErr: "", grid: null, track: {}, tgt: null, tgtT: 0, shot: null,
    last: null, col: null, err: "", dbgT: 0, dbgText: "", xrTried: false, xrTv: null, xrOk: false, xrErr: "", xrText: "", xrT: 0, battleOn: false
  };
  function nowMs() { return Date.now(); }
  function pt(v) {
    if (!v) return null;
    if (typeof v.x === "number" && typeof v.y === "number") return [v.x, v.y];
    if (typeof v[0] === "number" && typeof v[1] === "number") return [v[0], v[1]];
    if (v.pos) return pt(v.pos);
    if (v.position) return pt(v.position);
    return null;
  }
  function norm360(a) { return ((a % 360) + 360) % 360; }
  function r1(v) { return Math.round(v * 10) / 10; }

  // --- prediction : position future du centre de la cible (10 iterations) ---
  function predict(ex, ey, vx, vy, ox, oy, bs, maxT) {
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
    px = ex + vx * t; py = ey + vy * t;
    return { x: px, y: py, t: t };
  }
  // --- ligne de vue : vrai si aucun mur (tuile bloquee) entre (x0,y0) et (x1,y1) ---
  function los(grid, x0, y0, x1, y1, rad) {
    if (!grid) return true;
    var d = Math.hypot(x1 - x0, y1 - y0);
    if (!(d > 0)) return true;
    var n = Math.ceil(d / CFG.losStep);
    for (var i = 2; i < n; i++) {
      var f = i / n;
      if (E.blockedAt(grid, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, rad || 1)) return false;
    }
    return true;
  }
  // --- portee du joueur : champ du state ou 1800 ---
  function ownRange(state) {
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
  }
  // --- vitesse de balle / portee : lues du projectile du joueur (speed, maxRange) ---
  function learnShot(state, ox, oy, now) {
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
  }
  // --- vitesses des ennemis : lues du deplacement entre deux images ---
  function track(enemies, now) {
    var tr = mem.track, out = [], seen = {};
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
  // --- choix de la cible : dans la portee (+ marge) et sans mur ; garde la cible actuelle si encore valide ---
  function choose(list, ox, oy, range, grid) {
    var best = null, rejected = { range: 0, wall: 0 };
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var d = Math.hypot(e.x - ox, e.y - oy);
      if (d > range + CFG.margin) { rejected.range++; continue; }
      if (!los(grid, ox, oy, e.x, e.y, 0)) { rejected.wall++; continue; }
      var score = d;
      if (mem.tgt && e.id === mem.tgt && mem.tgtT && (mem.nowT || 0) - mem.tgtT < 1500) score -= 250;
      if (!best || score < best.score) best = { e: e, d: d, score: score };
    }
    return { best: best, rejected: rejected };
  }
  // --- calcul complet (pur : utilisable en test Node) ---
  function solve(state, enemies, ownPos, now, grid, shot) {
    var ox = ownPos[0], oy = ownPos[1];
    mem.nowT = now;
    var out = { ok: false, reason: "", enemies: enemies.length, x: 0, y: 0, ang: 0, id: null, dist: 0, lead: 0, vx: 0, vy: 0, range: 0, speed: 0 };
    var or = ownRange(state);
    if (shot && shot.range > 0) { out.range = shot.range; out.rangeSrc = "tir joue (maxRange)"; }
    else { out.range = or.range; out.rangeSrc = or.src; }
    if (shot && shot.speed > 0) { out.speed = shot.speed; out.speedSrc = "tir joue (speed)"; }
    else { out.speed = CFG.defaultSpeed; out.speedSrc = "defaut"; }
    var list = track(enemies || [], now);
    var ch = choose(list, ox, oy, out.range, grid);
    out.rejected = ch.rejected;
    if (!ch.best) {
      out.reason = (enemies && enemies.length) ? ("aucune cible valide (hors portee=" + ch.rejected.range + ", mur=" + ch.rejected.wall + ")") : "aucun ennemi";
      return out;
    }
    var e = ch.best.e;
    out.id = e.id; out.dist = ch.best.d; out.vx = e.vx; out.vy = e.vy; out.ex = e.x; out.ey = e.y;
    var pr = predict(e.x, e.y, e.vx, e.vy, ox, oy, out.speed, CFG.maxLeadT);
    var dp = Math.hypot(pr.x - ox, pr.y - oy);
    if (dp > out.range + CFG.margin) { out.reason = "cible prevue hors portee (" + Math.round(dp) + " > " + Math.round(out.range + CFG.margin) + ")"; return out; }
    if (!los(grid, ox, oy, pr.x, pr.y, 0)) { out.reason = "mur sur le point prevu"; return out; }
    out.x = pr.x; out.y = pr.y; out.lead = pr.t;
    out.ang = norm360(Math.atan2(pr.y - oy, pr.x - ox) * R2D);
    out.ok = true;
    return out;
  }

  // --- journal de debug aimbot ---
  function dbgPath() {
    try {
      if (typeof globalThis.__VB_AUTO_PATH === "function") {
        var p = globalThis.__VB_AUTO_PATH();
        if (typeof p === "string" && p) return p.replace(/vb_automove\.txt$/, "vb_aimbot_debug.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_aimbot_debug.txt";
  }
  function dbgText(st) {
    var T = nowMs(), L = [], hh = new Date(T), two = function (x) { return (x < 10 ? "0" : "") + x; };
    L.push("Velocity Brawl v25 - journal Aimbot + X-Ray (1 maj/s) " + two(hh.getHours()) + ":" + two(hh.getMinutes()) + ":" + two(hh.getSeconds()));
    L.push("hook=" + (mem.hooked ? "installe" : "NON installe") + (mem.hookErr ? " (" + mem.hookErr + ")" : "") + " | appels=" + mem.hookCalls + " | remplacements=" + mem.applied +
      " | xray=" + (mem.xrOk ? "ok" : (mem.xrErr ? "erreur (" + mem.xrErr + ")" : "non initialise")));
    var r = mem.last;
    if (r) {
      L.push("balle: vitesse=" + r1(r.speed) + " px/s (" + r.speedSrc + ") | portee=" + Math.round(r.range) + " (" + r.rangeSrc + ")");
      if (r.ok) {
        L.push("cible: " + r.id + " pos=" + Math.round(r.ex) + "," + Math.round(r.ey) + " vitesse=" + r1(r.vx) + "," + r1(r.vy) + " px/s | distance=" + Math.round(r.dist));
        L.push("calcul: point vise=" + Math.round(r.x) + "," + Math.round(r.y) + " avance=" + Math.round(r.lead * 1000) + " ms | angle=" + r1(r.ang));
        L.push("applique: point=" + Math.round(r.x) + "," + Math.round(r.y) + " | angle=" + r1(r.ang));
      } else {
        L.push("tir: NON (" + r.reason + ")");
      }
    } else {
      L.push("tir: aucun calcul (pas encore en combat)");
    }
    var col = mem.col;
    if (col) {
      L.push("ennemis lus=" + col.enemies.length + " | sources=" + (col.enemySrc || "?"));
      for (var i = 0; i < col.enemies.length && i < 6; i++) {
        var e = col.enemies[i];
        L.push(" - " + (e.name || e.id) + " pos=" + Math.round(e.x) + "," + Math.round(e.y) + " vie=" + (e.hpFrac >= 0 ? Math.round(e.hpFrac * 100) + "%" : "?") + " d=" + Math.round(Math.hypot(e.x - (mem.last && mem.last.ox != null ? mem.last.ox : 0), e.y - (mem.last && mem.last.oy != null ? mem.last.oy : 0)) || e.dist || 0) + " | " + e.src + " | champs: " + e.fields);
      }
    }
    if (st) L.push("champs state: " + E.stateKeyNames(st, 50));
    if (mem.err) L.push("erreur: " + mem.err);
    return L.join("\n") + "\n";
  }
  function dbgWrite(st, force) {
    var T = nowMs();
    if (!force && mem.dbgT && T - mem.dbgT < 1000) return mem.dbgText;
    mem.dbgT = T;
    var txt = "";
    try { txt = dbgText(st); } catch (e) { txt = "journal: erreur " + String(e) + "\n"; }
    mem.dbgText = txt;
    try { globalThis.__VB_AIM_DEBUG = txt; } catch (_) {}
    try {
      var f = new File(dbgPath(), "w");
      f.write(txt);
      try { f.flush(); } catch (_) {}
      f.close();
    } catch (_) {}
    return txt;
  }

  // --- X-Ray : panneau texte a l'ecran (TextView overlay Android), ennemis lus en memoire ---
  function xrInit() {
    if (mem.xrTried) return;
    mem.xrTried = true;
    if (typeof Java === "undefined" || !Java.available) { mem.xrErr = "Java absent"; return; }
    try {
      Java.perform(function () {
        try {
          var ActivityThread = Java.use("android.app.ActivityThread");
          var app = ActivityThread.currentApplication();
          if (!app) { mem.xrErr = "pas d'application"; return; }
          var ctx = app.getApplicationContext();
          var Settings = Java.use("android.provider.Settings");
          if (!Settings.canDrawOverlays(ctx)) { mem.xrErr = "permission overlay refusee"; return; }
          Java.scheduleOnMainThread(function () {
            try {
              var TextView = Java.use("android.widget.TextView");
              var Color = Java.use("android.graphics.Color");
              var Typeface = Java.use("android.graphics.Typeface");
              var LayoutParams = Java.use("android.view.WindowManager$LayoutParams");
              var WindowManager = Java.use("android.view.WindowManager");
              var tv = TextView.$new(ctx);
              tv.setTextSize(11);
              tv.setTextColor(Color.parseColor("#FF66FF66"));
              tv.setBackgroundColor(Color.parseColor("#AA000000"));
              tv.setPadding(16, 8, 16, 8);
              tv.setTypeface(Typeface.MONOSPACE.value);
              tv.setText("X-RAY v25");
              var wm = Java.cast(ctx.getSystemService("window"), WindowManager);
              var lp = LayoutParams.$new(-2, -2, 2038, 536, -3);
              lp.gravity.value = 51;
              lp.x.value = 24; lp.y.value = 96;
              wm.addView(tv, lp);
              mem.xrTv = tv; mem.xrOk = true;
            } catch (e) { mem.xrErr = String(e).substr(0, 90); }
          });
        } catch (e) { mem.xrErr = String(e).substr(0, 90); }
      });
    } catch (e) { mem.xrErr = String(e).substr(0, 90); }
  }
  function xrUpdate(enemies, ownPos) {
    var T = nowMs();
    if (T - mem.xrT < 150) return;
    mem.xrT = T;
    var lines = ["X-RAY v25  ennemis=" + enemies.length];
    var arr = enemies.slice(0).sort(function (a, b) { return Math.hypot(a.x - ownPos[0], a.y - ownPos[1]) - Math.hypot(b.x - ownPos[0], b.y - ownPos[1]); });
    for (var i = 0; i < arr.length && i < 8; i++) {
      var e = arr[i];
      var hp = e.hpFrac >= 0 ? " " + Math.round(e.hpFrac * 100) + "%" : "";
      lines.push((e.name || e.id) + hp + "  " + Math.round(Math.hypot(e.x - ownPos[0], e.y - ownPos[1])) + " px");
    }
    if (!arr.length) lines.push("aucun");
    var txt = lines.join("\n");
    if (!mem.xrTv) { if (!mem.xrTried) xrInit(); return; }
    if (txt === mem.xrText) return;
    mem.xrText = txt;
    try {
      Java.scheduleOnMainThread(function () { try { mem.xrTv.setText(txt); } catch (_) {} });
    } catch (_) {}
  }

  // --- hook du canal de visee (meme fonction native que l'aimbot du mod) ---
  function getState() {
    try { if (typeof vr_405 !== "undefined" && vr_405 && vr_405._c2983) return vr_405._c2983; } catch (_) {}
    try { if (globalThis.__VB_LAST && globalThis.__VB_LAST.state) return globalThis.__VB_LAST.state; } catch (_) {}
    return null;
  }
  function install() {
    if (mem.hooked) return true;
    try {
      if (typeof Interceptor === "undefined" || typeof NativeAPI === "undefined" || typeof Offsets === "undefined") { mem.hookErr = "Interceptor/NativeAPI absents"; return false; }
      var target = NativeAPI._c255 && NativeAPI._c255._c1269 && NativeAPI._c255._c1269._c2876;
      if (!target) { mem.hookErr = "fonction de visee introuvable"; return false; }
      Interceptor.attach(target, {
        onEnter: function (args) {
          mem.hookCalls++;
          this.__vbAimOn = false;
          try {
            var st = getState();
            var own = st && st._c2892;
            if (st && st._c2920 && own && args[0] && !args[0].isNull() && args[0].equals(own)) this.__vbAimOn = true;
          } catch (_) {}
        },
        onLeave: function (retval) {
          try {
            if (!this.__vbAimOn) return;
            var st = getState();
            if (!st || !st._c2920 || !st._c2947) return;
            var pos = pt(st._c2947);
            if (!pos) return;
            var now = nowMs(), grid = st._c1012 || null;
            if (grid && mem.grid !== grid) { mem.grid = grid; mem.track = {}; mem.tgt = null; mem.shot = null; }
            xrInit();
            var shot = learnShot(st, pos[0], pos[1], now);
            var col = E.collectAll(st, null, pos, 40, { vision: 10 });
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
            dbgWrite(st, false);
          } catch (e) { mem.err = String(e).substr(0, 120); }
        }
      });
      mem.hooked = true;
      mem.hookErr = "";
      return true;
    } catch (e) { mem.hookErr = String(e).substr(0, 120); return false; }
  }

  var api = { CFG: CFG, mem: mem, predict: predict, los: los, ownRange: ownRange, learnShot: learnShot, track: track, choose: choose, solve: solve,
    dbgText: dbgText, dbgWrite: dbgWrite, install: install, reset: function () { mem.grid = null; mem.track = {}; mem.tgt = null; mem.tgtT = 0; mem.shot = null; mem.last = null; mem.col = null; mem.err = ""; },
    DBG: function (st) { return dbgWrite(st, true); } };
  globalThis.__VB_AIM = api;
  // demarrage : tente le hook, journal initial
  try { install(); } catch (_) {}
  try { dbgWrite(null, true); } catch (_) {}
  return api;
})();
