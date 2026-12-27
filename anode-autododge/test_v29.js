// Tests v29 (adaptes a l'interface v31) : grille du menu refaite + page Auto Dodge.
// - grille : 9 onglets images, cartes image + icone, clic = bascule reelle + carte verte,
//   etat relu en direct et au retour, sous-pages, recherche ;
// - page Auto Dodge : 3 choix de moteur, etat ACTIF / DESACTIVE relu dans les vrais flags,
//   clic = radio reelle, sortie puis retour = etat relu.
// (Le detail complet de l'interface v31 est dans test_v31.js.)
// Usage : node test_v29.js <libflint_v31.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure ----------
{
  ok(/\/\/ ===== Velocity Brawl v(29|3[01]) : moteur de dodge/.test(src), 'v29: en-tete moteur v29/v30/v31');
  ok(/Velocity Brawl v(29|3[01]) - journal Auto Move BRF/.test(src), 'v29: journal Auto Move v29+');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v29: cerveau v28 conserve');
  ok(src.indexOf("// ===== VB v29 : relire l'etat reel de chaque fonction") >= 0, 'v29: synchro des cartes en place');
  ok(/\/\/ ===== VB v(29|3[01]) : pages? Auto Dodge/.test(src), 'v29: page Auto Dodge refaite');
  ok(src.indexOf('// v26 : ligne Auto Move BRF') < 0 && src.indexOf('// v26 : ligne Auto Farm BRF') < 0, 'v29: ancienne page v26 retiree');
  // cartes Velocity : presentes dans ModMenuItems, avec getter/setter sur les vrais flags
  const ci = src.indexOf('// ===== VB v29 : cartes Velocity Brawl');
  ok(ci > 0, 'v29: cartes Velocity ajoutees');
  const seg = src.slice(ci, ci + 1600);
  ok(seg.indexOf('name: "Auto Move BRF", category: "Move"') >= 0, 'v29: carte Auto Move BRF (Move)');
  ok(seg.indexOf('name: "Auto Farm BRF", category: "Farm"') >= 0, 'v29: carte Auto Farm BRF (Farm)');
  ok(seg.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v29: carte Auto Move -> flag __VB_AUTOMOVE');
  ok(seg.indexOf('__VB_FARM.toggle()') >= 0 && seg.indexOf('__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused') >= 0, 'v29: carte Auto Farm -> __VB_FARM (etat reel)');
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3095,') < 0, 'v29: carte Auto Farm morte retiree de la grille');
  ok(src.indexOf('_obj_3100.category = "Farm";') >= 0 && src.indexOf('_obj_3103.category = "Battle";') >= 0 && src.indexOf('_obj_3108.category = "Battle";') >= 0 && src.indexOf('_obj_3117.category = "Battle";') >= 0, 'v29: items ranges par categorie');
  // page Auto Dodge : les 3 moteurs sont dans le bloc de page
  const pi = src.search(/\/\/ ===== VB v(29|3[01]) : pages? Auto Dodge/);
  const pe = src.indexOf('})(l0, l4, l18);', pi);
  const pageSeg = src.slice(pi, pe);
  ok(pi > 0 && pe > pi, 'v29: bloc page Auto Dodge delimite');
  for (const nm of ['Anode + Velocity', 'Anode', 'Velocity', 'ri_move', 'ri_farm']) {
    ok(pageSeg.indexOf(nm) >= 0, 'v29: page Auto Dodge contient ' + nm);
  }
}

// ---------- 1. page Auto Dodge : etat relu dans les vrais flags ----------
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
  const p0 = src.search(/\/\/ ===== VB v(29|3[01]) : pages? Auto Dodge/);
  const p1 = src.indexOf('})(l0, l4, l18);', p0) + '})(l0, l4, l18);'.length;
  const block = src.slice(p0, p1);
  const loadPage = function (kind) {
    pageC._c1185 = []; pageH._c1975 = []; pageH.__vbRefresh = null; pageH.__vbRefreshOld = null;
    colored.length = 0;
    globalThis.__VB_V31_KIND = kind || null;
    new Function('l0', 'l4', 'l18', block)(pageC, pageX, pageH);
    return pageC._c1185;
  };
  let sw = loadPage(null);
  ok(sw.length === 3, 'page: 3 interrupteurs (les 3 moteurs) (' + sw.length + ')');
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) >= 0 && pageH.__vbRefreshOld === pageH.__vbRefresh, 'page: rafraichissement pousse dans la liste de la page (1 seule entree)');
  ok(sw[1].state === 0 && sw[0].state === 1 && sw[2].state === 1, 'page: moteur Anode coche au depart (' + sw.map(function (s) { return s.state; }).join(',') + ')');
  ok(colored[1].text === 'ACTIF' && colored[0].text === 'DESACTIVE' && colored[2].text === 'DESACTIVE', 'page: statut ACTIF sur la ligne du moteur actif seulement');
  ok(sw[0].x === 276 && sw[2].x === sw[0].x && sw[1].y - sw[0].y === 108, 'page: interrupteurs alignes (x=' + sw[0].x + ', pas ' + (sw[1].y - sw[0].y) + ')');
  sw[2].onClick(0);
  ok(globalThis.__VB_ENGINE === 'velocity' && sw[2].state === 0 && sw[1].state === 1 && sw[0].state === 1, 'page: clic Velocity -> seul Velocity reste coche');
  ok(colored[2].text === 'ACTIF' && colored[0].text === 'DESACTIVE', 'page: statut ACTIF deplace sur Velocity');
  ok(rendered >= 1, 'page: rendu demande apres clic (vr_188)');
  globalThis.__VB_ENGINE = 'both';
  pageH._c1975.forEach(function (f) { f(); });
  ok(sw[0].state === 0 && sw[1].state === 1 && sw[2].state === 1 && colored[0].text === 'ACTIF', 'page: changement externe des flags -> interrupteurs redessines');
  // sortie puis retour : etat reel relu
  globalThis.__VB_ENGINE = 'velocity';
  sw = loadPage(null);
  ok(sw.length === 3 && sw[2].state === 0 && sw[0].state === 1 && sw[1].state === 1, 'page: retour -> etat reel relu (Velocity ON)');
  ok(colored[2].text === 'ACTIF' && colored[0].text === 'DESACTIVE', 'page: retour -> statut ACTIF sur Velocity');
  pageH._c1975.push(function () {});
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) === 0, 'page: un seul rappel de la page dans la liste');
  globalThis.__VB_V31_KIND = null;
}

// ---------- 2. grille du menu : etat des cartes relu en direct + au retour ----------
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
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Aim', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Move BRF', category: 'Move', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Auto Farm BRF', category: 'Farm', plus: false, description: 'farm auto', _c1201: function () { return !!(globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); }, _c1131: function () { globalThis.__VB_FARM.toggle(); } },
    { name: 'Font Changer', category: 'Visual', plus: false, description: 'police', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Set FPS', category: 'Settings', plus: false, description: 'fps', _c1201: function () { return false; }, _c1131: function () {} }
  ];
  globalThis.ModMenuItems = items;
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
  gridFn.call(self, a0);
  const api = self.__vbMenuV31;
  const V = globalThis.__VB_V31;
  ok(!!api && api.entries.length === 6, 'grille: 6 cartes creees');
  ok(api.tabs.length === 9 && api.tabs[0]._c1081 === 'All Mods', 'grille: 9 onglets de categorie, meme panneau');
  ok(api.tabs.every(function (t) { return t.button.asset.indexOf('/vb31/tab_') >= 0; }), 'grille: onglets en image v31');
  const runTicks = function () { for (let r = 0; r < 10; r++) { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) ts[i](); if (ts.length <= 1) break; } };
  runTicks();
  ok(api.entries.every(function (e) { return !!e._c2602; }), 'grille: toutes les cartes sont materialisees');
  ok(api.gridSync === FrameTicks[FrameTicks.length - 1] && FrameTicks.length === 1, 'grille: un seul tick de synchro par frame apres le chargement');
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(cardOf('X-Ray').asset === V.img('card_combat_off') && cardOf('Auto Move BRF').asset === V.img('card_move_off'), 'grille: cartes eteintes au depart');
  cardOf('X-Ray').onClick(0);
  ok(globalThis.__X === true && cardOf('X-Ray').asset === V.img('card_combat_on'), 'grille: clic X-Ray -> actif, carte verte');
  cardOf('Aim Bot').onClick(0);
  ok(globalThis.__AIM === true && cardOf('Aim Bot').asset === V.img('card_aim_on'), 'grille: clic Aim Bot -> actif');
  cardOf('Auto Move BRF').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move BRF').asset === V.img('card_move_on'), 'grille: clic Auto Move BRF -> flag ON, carte active');
  cardOf('Auto Farm BRF').onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && cardOf('Auto Farm BRF').asset === V.img('card_farm_on'), 'grille: clic Auto Farm BRF -> farm demarre, carte active');
  self._c2566 = ['X-Ray'];
  globalThis.__AIM = false;
  api.gridSync();
  ok(cardOf('Aim Bot').asset === V.img('card_aim_on'), 'grille: pendant qu\'une page est ouverte, les cartes ne sont pas touchees');
  self._c2566 = null;
  api.gridSync();
  ok(cardOf('Aim Bot').asset === V.img('card_aim_off'), 'grille: retour au menu -> Aim Bot eteint redessine');
  globalThis.__VB_AUTOMOVE = true; globalThis.__X = true;
  api.gridSync();
  ok(cardOf('Auto Move BRF').asset === V.img('card_move_on') && cardOf('X-Ray').asset === V.img('card_combat_on') && cardOf('Auto Farm BRF').asset === V.img('card_farm_on'), 'grille: a chaque image, l\'etat reel des flags est redessine');
  globalThis.__VB_FARM.st.paused = true;
  api.gridSync();
  ok(cardOf('Auto Farm BRF').asset === V.img('card_farm_off'), 'grille: farm en pause -> carte eteinte');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  api.selectCategory('Visual', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 1 && api.entries[0].visible === false, 'grille: onglet Visual -> 1 carte visible');
  ok(api.tabs[7]._c1081 === 'Visual' && api.tabs[7].button.asset === V.img('tab_visual_on'), 'grille: onglet actif en surbrillance');
  api.selectCategory('Move', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move BRF', 'grille: onglet Move -> Auto Move BRF seul');
  api.selectCategory('Farm', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Farm BRF', 'grille: onglet Farm -> Auto Farm BRF');
  api.selectCategory('Combat', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 1, 'grille: onglet Combat -> 1 carte');
  api.selectCategory('All Mods', false, false);
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move BRF,Auto Farm BRF', 'grille: recherche "auto" -> les 2 cartes BRF');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 6, 'grille: retour a Tous -> 6 cartes');
  // sortie puis retour : nouvelle grille, etat relu
  globalThis.__X = true; globalThis.__AIM = true; globalThis.__VB_AUTOMOVE = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  runTicks();
  const api2 = self.__vbMenuV31;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('X-Ray').asset === V.img('card_combat_on') && c2('Aim Bot').asset === V.img('card_aim_on') && c2('Auto Move BRF').asset === V.img('card_move_on') && c2('Font Changer').asset === V.img('card_visual_off'), 'grille: reouverture -> etat reel relu pour chaque carte');
  gridFn.call(self, a0);
  ok(FrameTicks.length === 3, 'grille: tick de synchro ajoute a chaque ouverture (' + FrameTicks.length + ')');
  runTicks();
  ok(FrameTicks.length === 1, 'grille: ancien tick retire quand la grille change (' + FrameTicks.length + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
