// ---------- 15. v52 : Auto Dodge v52 (lanceurs, esquive sans mouvement, Nani) + Auto Move v4 ----------
{
  // structure du bundle v52
  ok(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/.test(src), 'v52: en-tete moteur v52');
  ok((src.match(/var __VB_BRAIN = \(function \(\) \{/g) || []).length === 1 && (src.match(/globalThis\.__VB_BRAIN = __VB_BRAIN;/g) || []).length === 1, 'v52: un seul cerveau Auto Move (__VB_BRAIN)');
  for (const mk of ['var THROWERS = {', 'function throwerOf(', 'function isThrowerName(', 'function ownStill(', 'throwBlastMul', 'throwPersistMul', 'gromArmMul', 'gromArmR', 'stationarySpeed', 'hitReact', 'hasVolley']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Dodge v52 -> ' + mk);
  }
  for (const mk of ['convergeCloseMul', 'fanMarginDeg', 'fanW', '__vbETrack', 'approachW', 'noApproach']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Dodge v51 conserve -> ' + mk);
  }
  for (const mk of ['safeMargin: 150', 'rangeEdge: 0.92', 'var edge = opts.rangeEdge * orng;', 'var safe = er + opts.safeMargin + caution;', 'var cap = opts.rangeEdge * orng;', 'v4 : distance de securite = hors de la portee ennemie']) {
    ok(src.indexOf(mk) >= 0, 'v52: Auto Move v4 -> ' + mk);
  }
  const bA = src.indexOf('var __VB_BRAIN = (function () {'), bB = src.indexOf('globalThis.__VB_BRAIN = __VB_BRAIN;', bA);
  const v4blk = src.slice(bA, bB);
  ok(v4blk.indexOf('floorW = ownCls === "tank" ? 0.35 * orng : 0.55 * orng;') < 0 && v4blk.indexOf("// l'ennemi porte plus loin : il faut fermer jusqu'a notre distance efficace") < 0 && v4blk.indexOf('safeMargin: 150') >= 0, 'v52: ancienne fermeture a 55-66 % retiree du cerveau v4 (repli v29 inchange)');
  ok(src.indexOf('tale_extract_done_v52') >= 0 && src.indexOf('VB52_TAB_W = 54, VB52_TAB_H = 20') >= 0 && src.indexOf('vb52:init') >= 0, 'v52: menu v51 (menu v50) conserve (marqueurs v52, onglets 54x20)');

  // comportement Auto Move v4 sur le moteur du bundle
  globalThis.__FILES = {}; globalThis.__READS = {};
  globalThis.File = class {
    constructor(p) { this.p = p; }
    readText() { return globalThis.__READS[this.p] || globalThis.__FILES[this.p] || ''; }
    readBytes() { return this.readText(); }
    write(t) { globalThis.__FILES[this.p] = String(t); }
    flush() {} close() {}
  };
  globalThis.Config = { configPath: 'C:/test/save/configp.config', _c223: false };
  globalThis.__VB_ENGINE = 'velocity';
  const m = src.match(/\/\/ ===== Velocity Brawl v52 : moteur de dodge/);
  ok(!!m, 'v52: bloc moteur trouve');
  new Function(src.slice(m.index) + '\n//# sourceURL=engine_v52.js')();
  const BR = globalThis.__VB_BRAIN;
  const OWN = [1500, 1500], SPD = 800, RAD = 40, CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
  const g = { __bounds: { w: 24, h: 24 } };
  for (let x = 0; x < 24; x++) { g[x] = {}; for (let y = 0; y < 24; y++) g[x][y] = { _c3033: false }; }
  function mkB(props) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, _c1012: g }, props || {}); }
  function runB(ownName, ownRange, enemies) {
    BR.reset(); BR.lessons.reset(); globalThis.__FILES['C:/test/save/vb_automove_lessons.json'] = ''; NOW += 1000;
    const p = BR.plan(mkB({ ownName: ownName, ownRange: ownRange }), { enemies: enemies }, OWN, SPD, RAD, CFG);
    return { want: Math.round(p.dbgT.want), kind: p.decision && p.decision.kind };
  }
  let r = runB('shelly', 1500, [{ id: 'e', name: 'piper', x: 2400, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1380 && r.kind !== 'stay', 'v52 v4: Shelly 1500 vs Piper 2900 a 900 px -> distance 1380 + recul (' + r.want + ', ' + r.kind + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'piper', x: 2700, y: 1500, hpFrac: 0.8, hp: 3000 }]);
  ok(r.want === 1656, 'v52 v4: Colt 1800 vs Piper a 1200 px -> 1656 (' + r.want + ')');
  r = runB('colt', 1800, [{ id: 'e', name: 'frank', x: 2100, y: 1500, hpFrac: 1, hp: 7000 }]);
  ok(r.want === 1530, 'v52 v4: Colt 1800 vs Frank tank a 600 px -> 1530 inchange (' + r.want + ')');
  r = runB('colt', 2400, [{ id: 'p', name: 'piper', x: 3500, y: 1500, hpFrac: 0.8, hp: 3000 }, { id: 'f', name: 'frank', x: 1500, y: 700, hpFrac: 1, hp: 7000 }, { id: 's', name: 'shelly', x: 300, y: 1500, hpFrac: 0.9, hp: 3600 }]);
  ok(r.want === 2208, 'v52 v4: multi-ennemis avec sniper -> 2208 (' + r.want + ')');
}
