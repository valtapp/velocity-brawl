// Mesures avant/apres v51 -> v52 : lanceurs (Barley, Grom, Dynamike) et position figee.
// Usage : node mesure_v52.js <engine_v51.js|engine_v52.js>
const fs = require('fs');
let NOW = 1700000000000; Date.now = () => NOW;
globalThis.__FILES = {}; globalThis.File = class { constructor(p) {} readText() { return ''; } readBytes() { return ''; } write() {} flush() {} close() {} };
globalThis.Config = { configPath: 'C:/test/save/configp.config' }; globalThis.__VB_AUTOMOVE = false; globalThis.__VB_AUTODODGE = true;
new Function(fs.readFileSync(process.argv[2], 'utf8'))();
const T = globalThis.__VB_TEST, E = T.ENG, P = T.PLAN, V = T.VELOCITY;
const CFG = { vision: 10, alwaysDodge: true, maxAngle: 360 };
const OWN = [1500, 1500], RAD = 40, SPD = 800, STEP = SPD * E.TICK, D2R = Math.PI / 180;
function makeGrid(w, h) { const g = { __bounds: { w, h } }; for (let x = 0; x < w; x++) { g[x] = {}; for (let y = 0; y < h; y++) g[x][y] = { _c3033: false }; } return g; }
function proj(x, y, hd, speed, mr, o) { return Object.assign({ speed, maxRange: mr, owner: 'e1', _c3011: [x, y], _c2353: hd, _c2932: NOW, _c2047: 30, damage: 1000 }, o || {}); }
function mkState(p) { return Object.assign({ mode: 'generic', ownRange: 1800, ownHp: 4000, ownMaxHp: 4000, Projectiles: {}, Players: {}, _c1012: null, mapCenter: [1500, 1500] }, p || {}); }
function run(col, g, own) {
  const m = P.buildModel(col, RAD, own[0], own[1], STEP), flat = P.getFlat(g);
  const st = P.simulate(m, flat, own[0], own[1], RAD, 0.0001, 0, null);
  const stay = { hits: st.hits, dmg: Math.round(st.dmg) };
  const bd = P.bestDirs(col, g, own[0], own[1], RAD, STEP, 0, CFG, 32, null, undefined);
  const b = bd[0];
  const zs = col.zones.filter(z => z.kind !== 'enemy').map(z => z.kind + '@' + Math.round(z.x) + ',' + Math.round(z.y) + ' r' + Math.round(z.r) + ' t' + z.t0 + '-' + z.t1 + ' dps' + Math.round(z.dps));
  return { zones: zs.length, zoneList: zs, angle: +b.a.toFixed(1), hits: b.e.hits, dmg: Math.round(b.e.dmg), end: [Math.round(b.e.endX), Math.round(b.e.endY)], stay };
}
function barley() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Projectiles: { b: proj(800, 1500, 0, 1200, 850, { owner: 'barley', damage: 1000, _c3029: 160, _c3016: 3.0 }) } });
  return run(E.collectAll(st, null, OWN, RAD, CFG), g, OWN);
}
function grom() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Projectiles: { g: proj(800, 1500, 0, 1500, 850, { owner: 'grom', damage: 1000, _c2047: 26 }) } });
  return run(E.collectAll(st, null, OWN, RAD, CFG), g, OWN);
}
function dynamike() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, Projectiles: {
    d1: proj(900, 1500, 0, 1500, 720, { owner: 'dynamike', damage: 1000, _c2047: 28, _c3029: 140, _c3007: 400 }),
    d2: proj(900, 1700, 0, 1500, 900, { owner: 'dynamike', damage: 1000, _c2047: 28, _c3029: 140, _c3007: 400 })
  } });
  return run(E.collectAll(st, null, OWN, RAD, CFG), g, OWN);
}
function frozen() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const st = mkState({ _c1012: g, _c2984: 270, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'e1', damage: 900 }) } });
  const col = E.collectAll(st, null, OWN, RAD, CFG);
  const picks = [];
  for (let f = 0; f < 8; f++) { picks.push(T.DODGE(st, null, null, OWN, SPD, RAD, CFG)); NOW += 16; }
  const num = picks.filter(x => typeof x === 'number' && isFinite(x));
  // etat sans mouvement donne : vitesse 0 explicite
  const stV = mkState({ _c1012: g, _c2984: 270, ownVx: 0, ownVy: 0, Projectiles: { b: proj(2400, 1500, 180, 2000, 1500, { owner: 'e1', damage: 900 }) } });
  const rV = T.DODGE(stV, null, null, OWN, SPD, RAD, CFG);
  const m = P.buildModel(E.collectAll(st, null, OWN, RAD, CFG), RAD, 1500, 1500, STEP), flat = P.getFlat(g);
  const staySim = P.simulate(m, flat, 1500, 1500, RAD, 0.0001, 0, null);
  const stay = Math.round(staySim.dmg);
  let moveDmg = null;
  if (num.length) {
    const mv = P.simulate(m, flat, 1500, 1500, RAD, STEP, num[0] * D2R, null);
    moveDmg = { angle: +num[0].toFixed(1), dmg: Math.round(mv.dmg) };
  }
  return { picks_8_frames: picks.map(x => (typeof x === 'number' && isFinite(x)) ? +x.toFixed(1) : String(x)), numeriques: num.length + '/8', avec_vitesse_nulle: typeof rV === 'number' && isFinite(rV) ? +rV.toFixed(1) : String(rV), stay_dmg: stay, sortie: moveDmg };
}
function nani() {
  NOW = 1700000000000; const g = makeGrid(20, 20);
  const NX = 800, NY = 800, ys = [-120, 0, 120], Pj = {};
  for (let i = 0; i < 3; i++) {
    const sy = NY + ys[i];
    Pj['n' + i] = proj(NX, sy, Math.atan2(OWN[1] - sy, OWN[0] - NX) * 180 / Math.PI, 2000, 3000, { owner: 'nani', damage: 1600, _c2047: 30 });
  }
  const st = mkState({ _c1012: g, _c2984: 0, ownHp: 5400, ownMaxHp: 5400, Projectiles: Pj,
    Players: { na: { id: 'na', name: 'nani', x: NX, y: NY, hp: 5000, maxHp: 5000, team: 2, range: 2400 } } });
  const picks = [];
  NOW = 1700000000000;
  const col = E.collectAll(st, null, OWN, RAD, CFG);
  const cz = col.zones.filter(z => z.kind === 'converge');
  const z0 = cz[0] || null;
  let undef = 0;
  for (let k = 0; k < 12; k++) {
    NOW = 1700000000000 + k * 33;
    const r = T.DODGE(st, null, null, OWN, SPD, RAD, CFG);
    if (typeof r !== 'number' || !isFinite(r)) undef++; else picks.push(+r.toFixed(1));
  }
  NOW = 1700000000000;
  const col2 = E.collectAll(st, null, OWN, RAD, CFG);
  const r0 = picks.length ? picks[0] : 0;
  const axis = Math.atan2(OWN[1] - NY, OWN[0] - NX) * 180 / Math.PI;
  const colOrbs = { items: col2.items, zones: col2.zones.filter(z => z.kind !== 'converge' && z.kind !== 'enemy'), enemies: [], fans: col2.fans };
  const orbHits = picks.length ? (() => { const m = P.buildModel(colOrbs, RAD, OWN[0], OWN[1], STEP), flat = P.getFlat(g); return P.simulate(m, flat, OWN[0], OWN[1], RAD, STEP, r0 * D2R, null).hits; })() : null;
  const mv = picks.length ? (() => { const m = P.buildModel(col2, RAD, OWN[0], OWN[1], STEP), flat = P.getFlat(g); const s = P.simulate(m, flat, OWN[0], OWN[1], RAD, STEP, r0 * D2R, null); return { hits: s.hits, dmg: Math.round(s.dmg) }; })() : null;
  const mS = P.buildModel(col2, RAD, OWN[0], OWN[1], STEP), flatS = P.getFlat(g);
  const stS = P.simulate(mS, flatS, OWN[0], OWN[1], RAD, 0.0001, 0, null);
  const stay = { hits: stS.hits, dmg: Math.round(stS.dmg) };
  return {
    zones_converge: cz.length, main: z0 ? { x: Math.round(z0.x), y: Math.round(z0.y), r: Math.round(z0.r), t0: z0.t0, t1: z0.t1, dps: Math.round(z0.dps) } : null,
    picks_12: picks, undefined_sur_12: undef, angle: r0, cos_axe: +Math.cos((r0 - axis) * D2R).toFixed(2),
    orb_hits_sur_sortie: orbHits, sortie: mv, rester_immobile: stay
  };
}
console.log(JSON.stringify({ engine: process.argv[2].split(/[\\/]/).pop(), barley: barley(), grom: grom(), dynamike: dynamike(), fige: frozen(), nani: nani() }, null, 2));
