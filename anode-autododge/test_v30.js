// Tests v30 (adaptes a l'interface v31) : etat du menu relu dans les vrais flags en permanence.
// - veilleur global __VB_UI_TICK (FrameTicks) : pages de reglage, pages brawler, page ouverte, cartes ;
// - une ecriture d'etat venue du code compile sur un interrupteur est remplacee par l'etat reel ;
// - pages v31 (Auto Dodge / Auto Move BRF / Auto Farm BRF) : ACTIF / EN PAUSE / DESACTIVE relus
//   a chaque image et a chaque ouverture ; fermeture puis reouverture = etat reel.
// (Le detail complet de l'interface v31 est dans test_v31.js.)
// Usage : node test_v30.js <libflint_v31.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure ----------
{
  ok(/\/\/ ===== Velocity Brawl v(30|3[01]) : moteur de dodge/.test(src), 'v30: en-tete moteur v30/v31');
  ok(src.indexOf('Velocity Brawl v31 - journal Auto Move BRF') >= 0 || /Velocity Brawl v30 - journal Auto Move BRF/.test(src), 'v30: journal Auto Move v30+');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v30: cerveau v28 conserve');
  ok(src.indexOf("// ===== VB v29 : relire l'etat reel de chaque fonction") >= 0, 'v30: synchro des cartes en place');
  ok(/\/\/ ===== VB v(30|3[01]) : pages? Auto Dodge/.test(src), 'v30: page Auto Dodge refaite');
  ok(src.indexOf('// v26 : ligne Auto Move BRF') < 0 && src.indexOf('// v26 : ligne Auto Farm BRF') < 0, 'v30: ancienne page v26 retiree');
  const ci = src.indexOf('// ===== VB v29 : cartes Velocity Brawl');
  ok(ci > 0, 'v30: cartes Velocity ajoutees');
  const seg = src.slice(ci, ci + 1600);
  ok(seg.indexOf('name: "Auto Move BRF", category: "Move"') >= 0, 'v30: carte Auto Move BRF (Move)');
  ok(seg.indexOf('name: "Auto Farm BRF", category: "Farm"') >= 0, 'v30: carte Auto Farm BRF (Farm)');
  ok(seg.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3095,') < 0, 'v30: carte Auto Farm morte retiree de la grille');
  ok(src.indexOf('_obj_3100.category = "Farm";') >= 0 && src.indexOf('_obj_3103.category = "Battle";') >= 0 && src.indexOf('_obj_3108.category = "Battle";') >= 0 && src.indexOf('_obj_3117.category = "Battle";') >= 0, 'v30: items ranges par categorie');
  ok(src.indexOf("// ===== VB v30 : veilleur d'interface") >= 0, 'v30: veilleur global en place');
  ok(src.indexOf('globalThis.__VB_UI_TICK = vbUiTick;') >= 0 && src.indexOf('FrameTicks.indexOf(vbUiTick) < 0') >= 0, 'v30: veilleur pousse dans FrameTicks (une fois)');
  const wi = src.indexOf("// ===== VB v30 : veilleur d'interface");
  const wseg = src.slice(wi, wi + 900);
  ok(wseg.indexOf('vr_188()') >= 0 && wseg.indexOf('vr_210()') >= 0 && wseg.indexOf('__VB_AD_REFRESH') >= 0 && wseg.indexOf('ModMenuUI._c1339.__vbMenuV30') >= 0, 'v30: veilleur -> pages de reglage, pages brawler, page ouverte, cartes');
  const pi = src.search(/\/\/ ===== VB v(30|3[01]) : pages? Auto Dodge/);
  const pe = src.indexOf('})(l0, l4, l18);', pi);
  const pageSeg = src.slice(pi, pe);
  ok(pi > 0 && pe > pi, 'v30: bloc page delimite');
  ok(pageSeg.indexOf('// v30/v31 : toute ecriture') >= 0 && pageSeg.indexOf('w._c1094 = function') >= 0, 'v30: interrupteurs de page forces sur le vrai etat');
  ok(pageSeg.indexOf('globalThis.__VB_AD_REFRESH = vbRefresh;') >= 0, 'v30: rafraichissement de page expose au veilleur');
}

// ---------- 1. une ecriture etrangere est ignoree ; l'etat suit le vrai flag a chaque image ----------
{
  globalThis.__VB_V31 = { img: function (n) { return 'img:' + n; }, wrap: function (s) { return s; } };
  const pageC = { _c1185: [], _c1075: false };
  const pageX = {};
  const pageH = { _c1975: [] };
  const texts = {};
  const colored = [];
  globalThis.vr_181 = function (c, x, x0, y, w, text, size) { texts[x0 + ':' + y] = text; return function (t) { texts[x0 + ':' + y] = t; }; };
  globalThis.vr_178 = function (c, o) { return o; };
  globalThis._c1082 = function Tx(parent, x, y, txt, scale) {
    this.x = x; this.y = y; this.text = txt; this.color = 0xFFFFFFFF;
    this._c1086 = function (t) { this.text = t; };
    this._c1084 = function (c) { this.color = c; };
    this._c1083 = function () {}; this._c1085 = function () {};
    colored.push(this);
  };
  globalThis._c1561 = function IB(parent, asset, x, y, w, h, cb) { this.asset = asset; };
  globalThis._c1105 = function Sw(target, x, y, txt, col, a6, a7, cb) { this.x = x; this.y = y; this.state = -1; this.onClick = cb; this._c1094 = function (v) { this.state = v; }; this._c1090 = function () {}; };
  globalThis._c1107 = { _c1111: 123 };
  let rendered = 0;
  globalThis.vr_188 = function () { rendered++; };
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; this.st.paused = false; } else { this.st.running = true; this.st.paused = false; } } };
  globalThis.__VB_ENGINE = 'anode';
  globalThis.__VB_SET_ENG = function (k) { globalThis.__VB_ENGINE = k; };
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; };
  const p0 = src.search(/\/\/ ===== VB v(30|3[01]) : pages? Auto Dodge/);
  const p1 = src.indexOf('})(l0, l4, l18);', p0) + '})(l0, l4, l18);'.length;
  const block = src.slice(p0, p1);
  const loadPage = function (kind) {
    pageC._c1185 = []; pageH._c1975 = []; pageH.__vbRefresh = null; pageH.__vbRefreshOld = null;
    colored.length = 0;
    globalThis.__VB_V31_KIND = kind || null;
    new Function('l0', 'l4', 'l18', block)(pageC, pageX, pageH);
    return pageC._c1185;
  };
  // Auto Dodge : ecriture etrangere ignoree
  let sw = loadPage(null);
  ok(sw.length === 3, 'page dodge: 3 moteurs');
  sw[2]._c1094(0); sw[1]._c1094(0); sw[0]._c1094(1);
  ok(sw[1].state === 0 && sw[0].state === 1 && sw[2].state === 1 && colored[1].text === 'ACTIF' && colored[0].text === 'DESACTIVE', 'v30: ecriture d etat etrangere ignoree -> interrupteurs restent sur le vrai etat');
  ok(typeof globalThis.__VB_AD_REFRESH === 'function', 'v30: page expose son rafraichissement global');
  globalThis.__VB_ENGINE = 'velocity';
  globalThis.__VB_AD_REFRESH();
  ok(sw[2].state === 0 && sw[1].state === 1 && sw[0].state === 1 && colored[2].text === 'ACTIF' && colored[1].text === 'DESACTIVE', 'v30: moteur Velocity -> coche Velocity seul');
  // Auto Move BRF : ecriture etrangere ignoree + relu
  globalThis.__VB_AUTOMOVE = true;
  sw = loadPage('move');
  ok(sw.length === 1 && sw[0].state === 0 && colored[0].text === 'ACTIF', 'v30: page Auto Move -> ON relu a l ouverture');
  sw[0]._c1094(1);
  ok(sw[0].state === 0 && colored[0].text === 'ACTIF', 'v30: ecriture etrangere (off) ignoree sur Auto Move');
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'v30: Auto Move eteint ailleurs -> interrupteur OFF, DESACTIVE');
  // Auto Farm BRF : EN PAUSE puis ACTIF
  globalThis.__VB_FARM.st.running = true; globalThis.__VB_FARM.st.paused = true;
  sw = loadPage('farm');
  ok(sw.length === 1 && sw[0].state === 1 && colored[0].text === 'EN PAUSE' && colored[0].color === 0xFFFFB300, 'v30: farm en pause -> interrupteur OFF, statut EN PAUSE orange');
  globalThis.__VB_FARM.st.paused = false;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 0 && colored[0].text === 'ACTIF' && colored[0].color === 0xFF5CE65C, 'v30: farm relance -> interrupteur ON, statut ACTIF vert');
  // fermeture complete puis reouverture : etat relu
  globalThis.__VB_FARM.st.running = false;
  sw = loadPage('farm');
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'v30: reouverture -> etat reel relu (farm arrete)');
  globalThis.__VB_V31_KIND = null;
}

// ---------- 2. veilleur + grille : etat relu apres fermeture / reouverture du menu ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);
  globalThis.Platform = { _c258: '/data/user/0/com.supercell.brawlstars' };
  globalThis._obj_969 = {};
  const hs = src.indexOf("// ===== VB v31 : icones, categories et habillage de l'interface =====");
  new Function(src.slice(hs, gs))();
  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; this.st.paused = false; } else { this.st.running = true; this.st.paused = false; } } };
  globalThis.ModMenuItems = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Aim', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Move BRF', category: 'Move', plus: false, description: 'move', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Auto Farm BRF', category: 'Farm', plus: false, description: 'farm', _c1201: function () { return !!(globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); }, _c1131: function () { globalThis.__VB_FARM.toggle(); } }
  ];
  globalThis.translateName = function (s) { return s; };
  globalThis.translateDesc = function (s) { return s; };
  globalThis.Locale = { search: 'Rechercher' };
  globalThis.TaleAssets = { _c1391: function (k) { return 'asset:' + k; } };
  globalThis.FrameTicks = [];
  globalThis.NativeAPI = { _c255: { _c1060: { _c1062: function () {} } } };
  function Scroll(w, h, n) { this.ptr = { add: function () { return { writeU8: function () {} }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; }
  globalThis._c1119 = Scroll;
  globalThis.Text = function Text(parent, x, y, txt, scale) { this.x = x; this.y = y; this.text = txt; this.scale = scale; };
  globalThis._c1082 = globalThis.Text;
  globalThis._c1561 = function Btn(parent, asset, x, y, w, h, cb) {
    this.parent = parent; this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.onClick = cb;
    this.button = { ptr: { add: function () { return { writeU8: function () {} }; } } };
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this._c1563 = function (a, w2, h2) { this.asset = a; this.w = w2 || this.w; this.h = h2 || this.h; };
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1090 = function () {};
  };
  globalThis._c1560 = function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; };
  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return ''; }, _c1745: function () { return {}; }, _c1744: function () {},
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  const V = globalThis.__VB_V31;
  const runTicks = function () { for (let r = 0; r < 10; r++) { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) ts[i](); if (ts.length <= 1) break; } };
  gridFn.call(self, a0);
  runTicks();
  const api = self.__vbMenuV31;
  ok(self.__vbMenuV30 === api, 'grille: alias v30 expose au veilleur');
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  // fermer puis rouvrir le menu : etat reel relu
  self._c2561 = null;
  runTicks();
  globalThis.__X = true; globalThis.__AIM = true; globalThis.__VB_AUTOMOVE = true; globalThis.__VB_FARM.st.running = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  runTicks();
  const api2 = self.__vbMenuV31;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('X-Ray').asset === V.img('card_combat_on') && c2('Aim Bot').asset === V.img('card_aim_on') && c2('Auto Move BRF').asset === V.img('card_move_on') && c2('Auto Farm BRF').asset === V.img('card_farm_on'), 'v30: fermeture puis reouverture -> cartes sur le vrai etat');
  // une page ouverte ne touche pas aux cartes ; retour = etat reel
  self._c2566 = ['X-Ray'];
  globalThis.__AIM = false;
  api2.gridSync();
  ok(c2('Aim Bot').asset === V.img('card_aim_on'), 'v30: cartes non touchees pendant qu une page est ouverte');
  self._c2566 = null;
  api2.gridSync();
  ok(c2('Aim Bot').asset === V.img('card_aim_off'), 'v30: retour au menu -> etat reel redessine');
  globalThis.__VB_FARM.st.paused = true;
  api2.gridSync();
  ok(c2('Auto Farm BRF').asset === V.img('card_farm_off'), 'v30: pause du farm -> carte eteinte');
  globalThis.__VB_FARM.st.paused = false; globalThis.__VB_FARM.st.running = false;
}

console.log('pass=' + pass + ' fail=' + fail);
