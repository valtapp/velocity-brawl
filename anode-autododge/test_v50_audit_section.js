// ---------- 13. v50 : corrections de l'audit v49 (ennemi NaN, maxRange 1e12, los infini, code mort, lecons) ----------
{
  // mocks minimaux (comme audit_v49) : le moteur est recharge pour un etat propre.
  const hrs = () => Number(process.hrtime.bigint()) / 1e6;
  globalThis.__FILES = globalThis.__FILES || {};
  globalThis.__READS = globalThis.__READS || {};
  globalThis.File = class {
    constructor(p, m) { this.p = p; this.t = ''; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { this.t = String(t) + this.t; }
    flush() {}
    close() { globalThis.__FILES[this.p] = this.t; }
    exists() { return false; }
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__VB_ENGINE = 'both';
  const m = src.match(/\/\/ ===== Velocity Brawl v(?:3[789]|4[0-9]|5[0-9]) : moteur de dodge/);
  ok(!!m, 'v50: bloc moteur trouve pour la section audit');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v50.js')();
  const T = globalThis.__VB_TEST, BRAIN = globalThis.__VB_BRAIN;
  const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const g = { __bounds: { w: 24, h: 24 } };
  for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
  const mkState = (extra) => Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, _c2892: 'own', ownTeam: 1, ownName: 'colt', _c1012: g, Projectiles: {} }, extra || {});
  const fin = (v) => typeof v === 'number' && isFinite(v);
  const planFin = (p) => !!(p && fin(p.ang) && p.goal && fin(p.goal[0]) && fin(p.goal[1]) && p.navGoal && fin(p.navGoal[0]) && fin(p.navGoal[1]) && (!p.decision || fin(p.decision.cost)));

  // 13a. ennemi avec position imbriquee NaN : v3 filtre (plan fini) et Auto Move seul bouge encore
  {
    BRAIN.reset();
    globalThis.__VB_AUTODODGE = false; globalThis.__VB_AUTOMOVE = true;
    globalThis.__VB_BRAIN_FALLBACK = 0;
    const st = mkState({ Players: {
      p0: { id: 'e', name: 'colt', position: { x: NaN, y: 1500 }, hp: 3000, maxHp: 4000, team: 2, range: 1200 },
      p1: { id: 'e2', name: 'frank', pos: { x: Infinity, y: -Infinity }, hp: 3000, maxHp: 4000, team: 2, range: 700 },
      p2: { id: 'e3', name: 'piper', x: 2200, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 2900 }
    } });
    const a = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(a), 'v50 audit: ennemi position NaN -> Auto Move rend une direction finie (' + a + ')');
    const mv = globalThis.__VB_LAST && globalThis.__VB_LAST.move;
    ok(planFin(mv) && globalThis.__VB_BRAIN_FALLBACK === 0, 'v50 audit: plan v3 fini (ang/goal/navGoal/cost) sans repli, ennemi NaN ignore');
    // appel direct au cerveau avec col contenant un ennemi NaN
    BRAIN.reset();
    const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'nan', name: 'colt', x: NaN, y: 1500, hpFrac: 0.8, hp: 3000, range: 1200, visible: true },
      { id: 'inf', name: 'piper', x: Infinity, y: 1500, hpFrac: 1, hp: 4000, range: 2900, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
    ok(planFin(p), 'v50 audit: BRAIN.plan avec ennemis NaN/Infinity -> sortie finie');
    // position joueur NaN : sortie finie aussi
    BRAIN.reset();
    const p2 = BRAIN.plan(mkState({}), { enemies: [], items: [], zones: [] }, [NaN, NaN], 800, 40, CFG);
    ok(planFin(p2), 'v50 audit: position joueur NaN -> sortie finie');
  }

  // 13b. projectile a maxRange enorme (1e12) : reponse rapide, direction finie (pas de gel wallDist)
  {
    BRAIN.reset();
    globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = true;
    const st = mkState({ Projectiles: { b0: { speed: 1500, maxRange: 1e12, owner: 9, _c3011: [1600, 1500], _c2353: 0, _c2932: Date.now() - 10, _c2047: 1e12, damage: 900 } } });
    const t0 = hrs();
    const a = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    const dt = hrs() - t0;
    ok(fin(a) && dt < 1000, 'v50 audit: projectile maxRange 1e12 -> direction finie en ' + dt.toFixed(1) + ' ms (< 1000)');
  }

  // 13c. cible tres lointaine / infinie : BRAIN.plan rapide et fini (pas de gel losFree)
  {
    for (const y of [1e12, Infinity, -Infinity]) {
      BRAIN.reset();
      const t0 = hrs();
      const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'e', name: 'colt', x: 1500, y: y, hpFrac: 0.8, hp: 3000, range: 1200, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
      const dt = hrs() - t0;
      ok(planFin(p) && dt < 1000, 'v50 audit: plan avec ennemi a y=' + y + ' fini en ' + dt.toFixed(1) + ' ms');
    }
    BRAIN.reset();
    const t1 = hrs();
    const p = BRAIN.plan(mkState({}), { enemies: [{ id: 'e', name: 'colt', x: 1500 + 1e12, y: 1500 + 1e12, hpFrac: 0.8, hp: 3000, range: 1200, visible: true }], items: [], zones: [] }, [1500, 1500], 800, 40, CFG);
    ok(planFin(p) && (hrs() - t1) < 1000, 'v50 audit: plan avec ennemi a (1e12, 1e12) fini sans gel');
  }

  // 13d. mini-fuzz : 120 plans avec ennemis/tirs/zones extremes -> aucune exception, sorties finies
  {
    let seed = 0xC0FFEE;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let bad = 0, thr = 0;
    for (let f = 0; f < 120; f++) {
      const en = [];
      for (let i = 0; i < 6; i++) {
        const wr = rnd();
        en.push({ id: 'e' + i, name: ['colt', 'piper', 'frank', 'constructor', ''][i % 5], x: wr < 0.15 ? NaN : (wr < 0.25 ? Infinity : rnd() * 3000), y: wr < 0.15 ? 1500 : (wr < 0.25 ? -1e12 : rnd() * 3000), hpFrac: rnd(), hp: rnd() * 4000, range: rnd() * 3000, visible: true });
      }
      const items = [];
      for (let i = 0; i < 5; i++) items.push({ x: rnd() < 0.2 ? NaN : rnd() * 3000, y: rnd() * 3000, vx: (rnd() * 2 - 1) * 1500, vy: (rnd() * 2 - 1) * 1500, ttl: 1 + rnd() * 10, pre: 0, baseRad: 30 });
      const zones = [{ x: rnd() * 3000, y: rnd() * 3000, r: rnd() * 300, t0: 0, t1: 10 }];
      try {
        const p = BRAIN.plan(mkState({}), { enemies: en, items: items, zones: zones }, [rnd() < 0.05 ? NaN : 1500, 1500], 800, 40, CFG);
        if (!planFin(p)) bad++;
      } catch (e) { thr++; }
    }
    ok(thr === 0 && bad === 0, 'v50 audit: mini-fuzz 120 plans extremes -> 0 exception, 0 sortie non finie (' + thr + ', ' + bad + ')');
  }

  // 13e. __VB_LAST_ERR renseigne quand le plan v3 est nul ou invalide (pas seulement en exception)
  {
    BRAIN.reset();
    globalThis.__VB_AUTOMOVE = true; globalThis.__VB_AUTODODGE = false;
    const mkSt = () => mkState({ Players: { p0: { id: 'e', name: 'frank', x: 2100, y: 1500, hp: 3000, maxHp: 4000, team: 2, range: 700 } } });
    const st = mkSt();
    const saved = BRAIN.plan;
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    BRAIN.plan = function () { return { ang: NaN, goal: [NaN, NaN], navGoal: [NaN, NaN], decision: { cost: NaN } }; };
    const aBad = T.DODGE(st, null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(aBad) && /plan v3 invalide/.test(String(globalThis.__VB_LAST_ERR)) && /navGoal/.test(String(globalThis.__VB_LAST_ERR)), 'v50 audit: plan v3 invalide -> __VB_LAST_ERR renseigne (' + String(globalThis.__VB_LAST_ERR).substr(0, 80) + ')');
    globalThis.__VB_BRAIN_FALLBACK = 0; delete globalThis.__VB_LAST_ERR;
    BRAIN.plan = function () { return null; };
    const aNull = T.DODGE(mkSt(), null, null, [1500, 1500], 800, 40, CFG);
    ok(fin(aNull) && /plan v3 nul/.test(String(globalThis.__VB_LAST_ERR)) && globalThis.__VB_BRAIN_FALLBACK === 1, 'v50 audit: plan v3 nul -> __VB_LAST_ERR renseigne + repli v29');
    BRAIN.plan = saved; if (BRAIN.reset) BRAIN.reset();
  }

  // 13f. structure v50 : bornes, assainissement, code mort retire, lecons partagees
  ok(src.indexOf('while (d < maxDist && it++ < 256)') >= 0 && src.indexOf('while (d < maxDist && it++ < 1500)') >= 0 && src.indexOf('maxRange aberrant (1e12) plafonne') >= 0, 'v50 audit: wallDist/rayWallHit bornes + rem plafonne');
  const losBound = (src.match(/if \(!isFinite\(n\) \|\| n > 512\) n = 512;/g) || []).length;
  ok(losBound === 3, 'v50 audit: lignes de vue bornees (2 cerveaux + aimbot) (' + losBound + ' copies)');
  ok((src.match(/if \(!isFinite\(d\)\) return false; \/\/ v50 audit : NaN \/ Infinity = pas de ligne de vue fiable/g) || []).length === 3, 'v50 audit: losFree (v3, v29) et los aimbot refusent NaN/Infinity (3 copies)');
  ok(src.indexOf('var __VELOCITY = (function () {') >= 0 && (src.match(/var __VELOCITY = \(function \(\) \{/g) || []).length === 1 && src.indexOf('function __VELOCITY_PICK(state, cfgHolder, scanMod, ownPos, ownSpd, ownRad, cfg) {') < 0, 'v50 audit: definition morte de __VELOCITY / __VELOCITY_PICK retiree');
  ok(src.indexOf('_simTicks') < 0 && src.indexOf('lastMapSig') < 0 && src.indexOf('holdMs') < 0 && src.indexOf('itemCount') < 0 && src.indexOf('zoneCount') < 0 && src.indexOf('orbitDir') < 0, 'v50 audit: variables mortes retirees (_simTicks, lastMapSig, holdMs, itemCount, zoneCount, orbitDir)');
  ok(src.indexOf('let lbl41') < 0 && src.indexOf('label: lbl41') < 0, 'v50 audit: code mort lbl41 retire du menu genere');
  const sh = (src.match(/__VB_LESSONS_SHARED/g) || []).length;
  ok(sh >= 3, 'v50 audit: cache de lecons partage entre v3 et v29 (' + sh + ' references)');
  ok(src.indexOf('function __vbBadPlanMsg(m)') >= 0 && src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0, 'v50 audit: motif de plan invalide + repli v29 conserves');
  ok(src.indexOf('if (!__vbMoveOk(move)) move = v29Fallback();') >= 0 && src.indexOf('if (typeof r !== "number" || !isFinite(r)) r = __vbMoveOk(move) ? move.ang : undefined;') >= 0, 'v50: __VB_DODGE rend toujours une direction finie ou undefined');
  globalThis.__VB_AUTODODGE = true;
}
