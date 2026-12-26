// Test logique v18 : extrait le code exact de build/libflint_v18.js et le teste avec des stubs.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');

// --- 1. extrait le runtime moteur (__VB_ENGINE, __VB_SET_ENG)
const a = src.indexOf('var __VB_ENGINE = "anode";');
const bMark = '// ===== Anode autododge engine bridge';
const b = src.indexOf(bMark);
if (a < 0 || b < 0 || b < a) throw new Error('runtime introuvable');
const runtimeCode = src.slice(a, b);

// --- 2. extrait le bloc ecran (les 3 lignes)
const sMark = '(function (vbC, vbX, vbH) {';
const s0 = src.indexOf(sMark);
const s1 = src.indexOf('})(l0, l4, l18);', s0);
if (s0 < 0 || s1 < 0) throw new Error('bloc ecran introuvable');
const screenCode = src.slice(s0, s1 + '})(l0, l4, l18);'.length);

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL: ' + msg); } }

function makeEnv(initialFile) {
  let fileContent = initialFile || '';
  const writes = [];
  globalThis.File = function (p, mode) {
    this._mode = mode;
    this.readText = () => fileContent;
    this.write = (s) => { fileContent = s; writes.push(s); };
    this.flush = () => {};
    this.close = () => {};
  };
  globalThis.Config = { configPath: '/tmp/save/configp.config' };
  delete globalThis.__VB_ENGINE;
  eval(runtimeCode);
  // stubs ecran
  const labels = [];
  const widgets = [];
  const l0 = { _c1075: false, _c1185: [] };
  const l4 = { _c1099: {} };
  const l18 = { _c1975: [] };
  let sound = 0;
  function vr_181(c, x, ctx, px, y, w, text, size) { // signature reelle: (container, ctx, x, y, w, text, size)
    labels.push({ x: px, y, w, text, size });
  }
  function _c1105(ctx, x, y, text, type, a5, a6, cb) {
    this.x = x; this.y = y; this.type = type; this.cb = cb;
    this.state = null; this.sets = [];
    this._c1094 = function (v) { this.state = v; this.sets.push(v); };
    this._c1090 = function () {};
  }
  const _c1107 = { _c1111: 'TOGGLE' };
  function vr_178(c, w) { return w; }
  function vr_188() { sound++; }
  // eval le bloc comme dans le jeu : vr_181(l0, l4, 28, ry, 144, texte, taille)
  const fn = new Function('l0', 'l4', 'l18', 'vr_181', 'vr_178', '_c1105', '_c1107', 'vr_188',
    screenCode.replace('vr_181(vbC, vbX, 28, ry, 144, row.name, row.ns)', 'vr_181(vbC, vbX, 28, ry, 144, row.name, row.ns)'));
  // vr_181 appelé avec (vbC, vbX, x, y, w, texte, taille) : on adapte le stub
  function vr_181b(c, ctx, x, y, w, text, size) {
    labels.push({ x, y, w, text, size });
    return {};
  }
  fn(l0, l4, l18, vr_181b, vr_178, _c1105, _c1107, vr_188);
  widgets.push(...l0._c1185);
  return {
    get engine() { return globalThis.__VB_ENGINE; },
    get file() { return fileContent; },
    get writes() { return writes; },
    get sound() { return sound; },
    labels, widgets, l0, l18, _c1107,
    click(i) {
      const w = widgets[i];
      if (!w || typeof w.cb !== 'function') throw new Error('widget ' + i + ' sans callback');
      w.state = w.state === 0 ? 1 : 0; // simule le widget qui se bascule seul avant le callback
      w.cb(w.state === 0);
    },
    refresh() { for (const f of l18._c1975) f(); }
  };
}

function check(env, expectedKey, where) {
  const on = [];
  env.widgets.forEach((w, i) => { if (w.state === 0) on.push(i); });
  ok(env.widgets.length === 3, where + ' 3 widgets');
  ok(on.length === 1, where + ' exactement 1 interrupteur ON (trouve ' + on.length + ')');
  const keys = ['both', 'anode', 'velocity'];
  ok(on.length === 1 && keys[on[0]] === expectedKey, where + ' interrupteur ON = ' + expectedKey + ' (trouve ' + (on.length ? keys[on[0]] : '-') + ')');
  ok(env.engine === expectedKey, where + ' __VB_ENGINE = ' + expectedKey + ' (trouve ' + env.engine + ')');
  if (!(where.indexOf('ouverture(vide)') === 0 || where === 'depart' && env.file === '')) ok(env.file === expectedKey, where + ' vb_engine.txt = ' + expectedKey + ' (trouve ' + env.file + ')');
  // les etats sont bien des 0/1 (0 = ON, 1 = OFF)
  ok(env.widgets.every(w => w.state === 0 || w.state === 1), where + ' etats 0/1');
}

// --- A. etat a l'ouverture pour chaque fichier existant
for (const init of ['anode', 'velocity', 'both', '']) {
  const expected = ['anode', 'velocity', 'both'].includes(init) ? init : 'anode';
  const env = makeEnv(init);
  check(env, expected, 'ouverture(' + (init || 'vide') + ')');
}

// --- B. ordres de clics : index 0=both, 1=anode, 2=velocity
// scenarios valides
const orders = [
  [1, 2, 0, 0, 1, 1, 2, 0, 2, 1],
  [0, 1, 2, 2, 0, 1, 0, 1, 2, 1, 0],
  [2, 2, 2, 1, 0, 0, 2, 1, 1, 2, 0, 0]
];
const names = ['both', 'anode', 'velocity'];
for (const ord of orders) {
  const env = makeEnv('');
  check(env, 'anode', 'depart');
  for (const idx of ord) {
    env.click(idx);
    check(env, names[idx], 'clic ' + names[idx]);
  }
  // rafraichissement periodique de la page (_c1975) : ne doit rien changer
  env.refresh(); env.refresh();
  check(env, names[ord[ord.length - 1]], 'apres refresh page');
}

// --- C. pas de doublon de refresh si le bloc ecran est reconstruit sur la meme page
{
  const env = makeEnv('velocity');
  ok(env.file === 'velocity' && env.engine === 'velocity', 'C depart velocity');
  // re-execute le bloc ecran sur le meme l18 (comme un rebuild)
  const labels = [];
  function vr_181b(c, ctx, x, y, w, text, size) { labels.push({ x, y, w, text, size }); return {}; }
  function _c1105(ctx, x, y, text, type, a5, a6, cb) {
    this.x = x; this.y = y; this.type = type; this.cb = cb; this.state = null;
    this._c1094 = function (v) { this.state = v; };
    this._c1090 = function () {};
  }
  const nb = env.l0._c1185.length;
  const fn = new Function('l0', 'l4', 'l18', 'vr_181', 'vr_178', '_c1105', '_c1107', 'vr_188', screenCode);
  fn(env.l0, { _c1099: {} }, env.l18, vr_181b, (c, w) => w, _c1105, env._c1107, () => {});
  ok(env.l18._c1975.length === 1, 'pas de doublon refresh (_c1975=' + env.l18._c1975.length + ')');
  ok(env.l0._c1185.length === nb + 3, '3 nouveaux widgets apres rebuild');
}

// --- D. verif des coordonnees / textes
{
  const env = makeEnv('');
  const lab = env.labels;
  ok(lab.length === 6, '6 libelles (3 noms + 3 descriptions)');
  const names3 = lab.filter(l => [15, 20].includes(l.size)).map(l => l.text);
  ok(JSON.stringify(names3) === JSON.stringify(['Anode + Velocity', 'Anode', 'Velocity']), 'noms dans l ordre: ' + names3.join(', '));
  const descs = lab.filter(l => l.size === 16).map(l => Math.round(l.x));
  ok(descs.every(x => x === 350), 'descriptions a x=350');
  ok(env.widgets.map(w => w.x).join(',') === '191,191,191', 'interrupteurs x=191');
  ok(env.widgets.map(w => w.y).join(',') === '-93,61,215', 'interrupteurs y=-93,61,215');
  ok(env.widgets.every(w => w.type === 'TOGGLE'), 'type _c1107._c1111');
}

console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
