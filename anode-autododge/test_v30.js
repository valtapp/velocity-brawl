// Tests v30 : interface du menu refaite (meme panneau, memes widgets, meme navigation).
// - grille du menu : cartes, onglets, recherche, categories, etat relu en direct (chaque image) et au retour ;
// - cartes Auto Move BRF / Auto Farm BRF branchees sur les vrais flags ;
// - page Auto Dodge : 5 lignes, etat (_c1094 0/1 + texte ACTIF / EN PAUSE) relu dans les vrais flags
//   a chaque image et a chaque ouverture ; clic = bascule reelle.
// Usage : node test_v30.js <libflint_v30.js>
const fs = require('fs');
let NOW = 1700000000000;
Date.now = () => NOW;
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure de l'APK JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v30 : moteur de dodge/.test(src), 'v30: en-tete moteur v29');
  ok(src.indexOf('Velocity Brawl v30 - journal Auto Move BRF') >= 0, 'v30: journal Auto Move v29');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v30: cerveau v28 conserve');
  ok(src.indexOf('// ===== VB v29 : relire l\'etat reel de chaque fonction') >= 0, 'v30: synchro des cartes en place');
  ok(src.indexOf('// ===== VB v30 : page Auto Dodge (5 lignes, etat relu dans les vrais flags a chaque image) =====') >= 0, 'v30: page Auto Dodge refaite');
  ok(src.indexOf('// v26 : ligne Auto Move BRF') < 0 && src.indexOf('// v26 : ligne Auto Farm BRF') < 0, 'v30: ancienne page v26 retiree');
  // cartes Velocity : presentes dans ModMenuItems, avec getter/setter sur les vrais flags
  const ci = src.indexOf('// ===== VB v29 : cartes Velocity Brawl');
  ok(ci > 0, 'v30: cartes Velocity ajoutees');
  const seg = src.slice(ci, ci + 1600);
  ok(seg.indexOf('name: "Auto Move BRF", category: "Combat"') >= 0, 'v30: carte Auto Move BRF (Combat)');
  ok(seg.indexOf('name: "Auto Farm BRF", category: "Combat"') >= 0, 'v30: carte Auto Farm BRF (Combat)');
  ok(seg.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0, 'v30: carte Auto Move -> flag __VB_AUTOMOVE');
  ok(seg.indexOf('__VB_FARM.toggle()') >= 0 && seg.indexOf('__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused') >= 0, 'v30: carte Auto Farm -> __VB_FARM (etat reel)');
  // categorie : la carte Auto Farm morte (base) est retiree
  ok(src.indexOf('_obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3095,') < 0, 'v30: carte Auto Farm morte retiree de la grille');
  ok(src.indexOf('_obj_3100.category = "Lobby";') >= 0 && src.indexOf('_obj_3103.category = "Battle";') >= 0 && src.indexOf('_obj_3108.category = "Battle";') >= 0 && src.indexOf('_obj_3117.category = "Battle";') >= 0, 'v30: items ranges par categorie');
  // v30 : veilleur global + interrupteurs forces sur le vrai etat
  ok(src.indexOf("// ===== VB v30 : veilleur d'interface") >= 0, 'v30: veilleur global en place');
  ok(src.indexOf('globalThis.__VB_UI_TICK = vbUiTick;') >= 0 && src.indexOf('FrameTicks.indexOf(vbUiTick) < 0') >= 0, 'v30: veilleur pousse dans FrameTicks (une fois)');
  {
    const wi = src.indexOf("// ===== VB v30 : veilleur d'interface");
    const wseg = src.slice(wi, wi + 900);
    ok(wseg.indexOf('vr_188()') >= 0 && wseg.indexOf('vr_210()') >= 0 && wseg.indexOf('__VB_AD_REFRESH') >= 0 && wseg.indexOf('ModMenuUI._c1339.__vbMenuV30') >= 0, 'v30: veilleur -> pages de reglage, pages brawler, Auto Dodge, cartes');
  }
  ok(src.indexOf('// v30 : toute ecriture') >= 0, 'v30: interrupteurs Auto Dodge forces sur le vrai etat');
  // les 5 lignes de l'ecran Auto Dodge
  const pi = src.indexOf('// ===== VB v30 : page Auto Dodge');
  const pe = src.indexOf('})(l0, l4, l18);', pi);
  const pageSeg = src.slice(pi, pe);
  ok(pi > 0 && pe > pi, 'v30: bloc page Auto Dodge delimite');
  for (const nm of ['"Anode + Velocity"', '"Anode"', '"Velocity"', '"Auto Move BRF"', '"Auto Farm BRF"']) {
    ok(pageSeg.indexOf(nm) >= 0, 'v30: ligne Auto Dodge ' + nm);
  }
}

// ---------- 1. page Auto Dodge : etat relu dans les vrais flags ----------
{
  const pageC = { _c1185: [], _c1075: false };
  const pageX = {};
  const pageH = { _c1975: [] };
  const texts = {};
  let nextId = 0;
  globalThis.vr_181 = function (c, x, x0, y, w, text, size) {
    const id = ++nextId;
    texts[id] = text;
    const fn = function (t) { texts[id] = t; };
    fn.id = id; fn.x = x0; fn.y = y; fn.w = w; fn.size = size;
    return fn;
  };
  globalThis.vr_178 = function (c, o) { return o; };
  globalThis._c1105 = function Sw(target, x, y, txt, col, a6, a7, cb) {
    this.x = x; this.y = y; this.state = -1; this.onClick = cb;
    this._c1094 = function (v) { this.state = v; };
    this._c1090 = function () {};
  };
  globalThis._c1107 = { _c1111: 123 };
  let rendered = 0;
  globalThis.vr_188 = function () { rendered++; };
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; } else { this.st.running = true; this.st.paused = false; } } };
  let eng = 'anode';
  globalThis.__VB_SET_ENG = function (k) { eng = k; globalThis.__VB_ENGINE = k; };
  globalThis.__VB_ENGINE = 'anode';
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; };

  const __p0 = src.indexOf('// ===== VB v30 : page Auto Dodge');
  const __p1 = src.indexOf('})(l0, l4, l18);', __p0) + '})(l0, l4, l18);'.length;
  const block = src.slice(__p0, __p1);
  const loadPage = function () {
    pageC._c1185 = []; pageH._c1975 = []; pageH.__vbRefresh = null; pageH.__vbRefreshOld = null;
    nextId = 0; for (const k in texts) delete texts[k];
    const l0 = pageC, l4 = pageX, l18 = pageH;
    new Function('l0', 'l4', 'l18', block)(l0, l4, l18);
    return pageC._c1185;
  };
  const switches = function () { return pageC._c1185; };
  const rowText = function (row) { return texts[2 * row + 2]; };

  let sw = loadPage();
  ok(sw.length === 5, 'page: 5 interrupteurs (3 moteurs + Auto Move BRF + Auto Farm BRF) (' + sw.length + ')');
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) >= 0 && pageH.__vbRefreshOld === pageH.__vbRefresh, 'page: rafraichissement pousse dans la liste de la page (1 seule entree)');
  ok(sw[1].state === 0 && sw[0].state === 1 && sw[2].state === 1, 'page: moteur Anode coche au depart (' + sw.map(function (s) { return s.state; }) + ')');
  ok(sw[3].state === 1 && sw[4].state === 1, 'page: Auto Move et Auto Farm eteints au depart');
  ok(/ACTIF/.test(rowText(1)) && !/ACTIF/.test(rowText(0)) && !/ACTIF/.test(rowText(3)), 'page: texte ACTIF sur la ligne du moteur actif seulement');
  // alignement : libelles a la meme x, interrupteurs a la meme x, lignes espacees de 112 px
  ok(sw[0].x === 202 && sw[4].x === 202 && sw[0].y < sw[1].y && sw[1].y - sw[0].y === 116 && sw[4].y - sw[3].y === 116, 'page: interrupteurs alignes (x=' + sw[0].x + ', pas 116)');
  // clic sur Auto Move BRF : flag reel bascule + etat visuel mis a jour tout de suite
  sw[3].onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && sw[3].state === 0 && /ACTIF/.test(rowText(3)), 'page: clic Auto Move -> flag ON, interrupteur ON, texte ACTIF');
  ok(rendered >= 1, 'page: rendu demande apres clic (vr_188)');
  // clic sur le moteur Velocity : radio unique, les autres s'eteignent
  sw[2].onClick(0);
  ok(globalThis.__VB_ENGINE === 'velocity' && sw[2].state === 0 && sw[1].state === 1 && sw[0].state === 1, 'page: clic Velocity -> seul Velocity reste coche');
  ok(/ACTIF/.test(rowText(2)) && !/ACTIF/.test(rowText(1)), 'page: texte ACTIF deplace sur Velocity');
  // Auto Farm : demarre, puis pause, puis arret
  sw[4].onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && sw[4].state === 0 && /ACTIF/.test(rowText(4)), 'page: clic Auto Farm -> demarre, interrupteur ON, texte ACTIF');
  globalThis.__VB_FARM.st.paused = true;
  pageH.__vbRefresh();
  ok(sw[4].state === 1 && /EN PAUSE/.test(rowText(4)), 'page: farm en pause -> interrupteur OFF, texte EN PAUSE (etat reel)');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  pageH.__vbRefresh();
  ok(sw[4].state === 1 && !/ACTIF|PAUSE/.test(rowText(4)), 'page: farm arrete -> interrupteur OFF, pas de texte d\'etat');
  // a chaque image : un changement de flag fait par le jeu (hors page) est redessine
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_ENGINE = 'both';
  pageH._c1975.forEach(function (f) { f(); });
  ok(sw[0].state === 0 && sw[2].state === 1 && sw[3].state === 1 && !/ACTIF/.test(rowText(3)), 'page: changement externe des flags -> interrupteurs redessines');
  // sortie puis retour : la page est recreee, l'etat reel est relu (Auto Move ON, Velocity, farm en cours)
  globalThis.__VB_AUTOMOVE = true;
  globalThis.__VB_FARM.st.running = true; globalThis.__VB_FARM.st.paused = false;
  globalThis.__VB_ENGINE = 'velocity';
  sw = loadPage();
  ok(sw.length === 5 && sw[2].state === 0 && sw[3].state === 0 && sw[4].state === 0 && sw[1].state === 1, 'page: retour -> etat reel relu (Velocity ON, Auto Move ON, Auto Farm ON) (' + sw.map(function (s) { return s.state; }) + ')');
  ok(/ACTIF/.test(rowText(2)) && /ACTIF/.test(rowText(3)) && /ACTIF/.test(rowText(4)), 'page: retour -> textes ACTIF sur les 3 lignes actives');
  // la page ne garde qu'un seul rappel de rafraichissement par ouverture
  pageH._c1975.push(function () {});
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) === 0, 'page: un seul rappel de la page dans la liste');
  globalThis.__T30 = { sw: sw, rowText: rowText };
}

// ---------- 1b. v30 : un widget compile qui se reinitialise est force sur le vrai flag ----------
{
  ok(typeof globalThis.__VB_AD_REFRESH === 'function', 'v30: page Auto Dodge expose son rafraichissement global');
  const T30 = globalThis.__T30; const sw = T30.sw; const rowText = T30.rowText;
  ok(sw[2].state === 0 && sw[3].state === 0 && sw[4].state === 0, 'v30: etat de depart (Velocity, Auto Move, Auto Farm actifs)');
  sw[2]._c1094(1); sw[3]._c1094(1); sw[4]._c1094(1);
  ok(sw[2].state === 0 && sw[3].state === 0 && sw[4].state === 0, 'v30: ecriture d etat etrangere (off) ignoree -> interrupteurs restent sur le vrai etat');
  sw[1]._c1094(0); sw[0]._c1094(0);
  ok(sw[1].state === 1 && sw[0].state === 1, 'v30: ecriture d etat etrangere (on) ignoree sur les lignes inactives');
  globalThis.__VB_ENGINE = 'both'; globalThis.__VB_AUTOMOVE = false; globalThis.__VB_FARM.st.running = true; globalThis.__VB_FARM.st.paused = true;
  globalThis.__VB_AD_REFRESH();
  ok(sw[0].state === 0 && sw[2].state === 1 && sw[3].state === 1 && sw[4].state === 1, 'v30: ancien moteur -> Anode + Velocity, Auto Move OFF, farm en pause');
  ok(/EN PAUSE/.test(rowText(4)) && !/ACTIF/.test(rowText(2)), 'v30: textes relus (EN PAUSE sur farm, pas d ACTIF sur Velocity)');
  globalThis.__VB_ENGINE = 'velocity'; globalThis.__VB_AUTOMOVE = true; globalThis.__VB_FARM.st.running = true; globalThis.__VB_FARM.st.paused = false;
  globalThis.__VB_AD_REFRESH();
}

// ---------- 2. grille du menu : etat des cartes relu en direct + au retour ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);

  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) this.st.running = false; else { this.st.running = true; this.st.paused = false; } } };
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'voit les ennemis', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Combat', plus: false, description: 'vise', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Move BRF', category: 'Combat', plus: false, description: 'deplacement auto', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Auto Farm BRF', category: 'Combat', plus: false, description: 'farm auto', _c1201: function () { return !!(globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); }, _c1131: function () { globalThis.__VB_FARM.toggle(); } },
    { name: 'Font', category: 'Visual', plus: false, description: 'police', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Theme', category: 'Visual', plus: false, description: 'theme', _c1201: function () { return false; }, _c1131: function () {} }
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
  function Text(parent, x, y, txt, size) { this.x = x; }
  globalThis.Text = Text;
  function Btn(parent, asset, x, y, w, h, cb) {
    this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.cb = cb; this.button = this;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this._c1563 = function (a) { this.asset = a; };
  }
  globalThis._c1561 = Btn;
  function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; }
  globalThis._c1560 = SearchBar;
  let cardSeq = 0;
  function Card(parent, x, y, title, desc, icon, cb) {
    this.parent = parent; this.title = title; this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;
    this.id = ++cardSeq;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this._c1090 = function () {};
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1581 = function () { this.state = 'enabled'; };
    this._c1576 = function () { this.state = 'disabled'; };
    this._c1585 = function (s) { this.state = s; };
  }
  globalThis._c1564 = Card;

  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return ''; },
    _c1745: function () { return {}; },
    _c1744: function () {},
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  gridFn.call(self, a0);
  const api = self.__vbMenuV29;
  ok(!!api && api.entries.length === 6, 'grille: 6 cartes creees (' + (api ? api.entries.length : '?') + ')');
  ok(api.tabs.length === 6 && api.tabs[0]._c1081 === 'All Mods', 'grille: 6 onglets de categorie, meme panneau');
  ok(self.__vbMenuV30 === api, 'grille: alias v30 expose au veilleur');
  ok(api.tabs.every(function (t) { return t.button.asset.indexOf('asset:') === 0; }), 'grille: onglets en image comme avant');
  const runTicks = function () { const ts = FrameTicks.slice(); for (let i = 0; i < ts.length; i++) { ts[i](); } };
  runTicks();
  ok(api.entries.every(function (e) { return !!e._c2602; }), 'grille: toutes les cartes sont materialisees');
  ok(api.gridSync === FrameTicks[FrameTicks.length - 1] && FrameTicks.length === 1, 'grille: un seul tick de synchro par frame apres le chargement');
  const cardOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(cardOf('X-Ray').state === 'disabled' && cardOf('Auto Move BRF').state === 'disabled', 'grille: cartes eteintes au depart');
  // clic sur une carte : la fonction s'active et la carte passe en actif tout de suite
  cardOf('X-Ray').onClick(0);
  ok(globalThis.__X === true && cardOf('X-Ray').state === 'enabled', 'grille: clic X-Ray -> actif, carte verte');
  cardOf('Aim Bot').onClick(0);
  ok(globalThis.__AIM === true && cardOf('Aim Bot').state === 'enabled', 'grille: clic Aim Bot -> actif');
  cardOf('Auto Move BRF').onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && cardOf('Auto Move BRF').state === 'enabled', 'grille: clic Auto Move BRF -> flag ON, carte active');
  cardOf('Auto Farm BRF').onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && cardOf('Auto Farm BRF').state === 'enabled', 'grille: clic Auto Farm BRF -> farm demarre, carte active');
  // bug signale : une fonction activee dans une page de reglage doit reste visible ON au retour
  self._c2566 = ['X-Ray']; // page de reglage ouverte : le tick ne touche pas aux cartes
  globalThis.__AIM = false; // la page de reglage eteint Aim Bot
  api.gridSync();
  ok(cardOf('Aim Bot').state === 'enabled', 'grille: pendant qu\'une page est ouverte, les cartes ne sont pas touchees');
  self._c2566 = null; // retour au menu
  api.gridSync();
  ok(cardOf('Aim Bot').state === 'disabled', 'grille: retour au menu -> Aim Bot eteint redessine');
  globalThis.__VB_AUTOMOVE = true; globalThis.__X = true; // etats reels changes ailleurs
  api.gridSync();
  ok(cardOf('Auto Move BRF').state === 'enabled' && cardOf('X-Ray').state === 'enabled' && cardOf('Auto Farm BRF').state === 'enabled', 'grille: a chaque image, l\'etat reel des flags est redessine');
  globalThis.__VB_FARM.st.paused = true;
  api.gridSync();
  ok(cardOf('Auto Farm BRF').state === 'disabled', 'grille: farm en pause -> carte eteinte');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  // categories et recherche
  api.selectCategory('Visual', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 2 && api.entries[0].visible === false, 'grille: onglet Visual -> 2 cartes visibles');
  ok(api.tabs[3]._c1081 === 'Visual' && api.tabs[3].button.asset.indexOf('enabled') >= 0, 'grille: onglet actif en surbrillance');
  api.selectCategory('Combat', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 4, 'grille: onglet Combat -> 4 cartes visibles');
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move BRF,Auto Farm BRF', 'grille: recherche "auto" -> les 2 cartes BRF');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 6, 'grille: retour a Tous -> 6 cartes');
  // sortie puis retour : nouvelle grille, etat relu
  globalThis.__X = true; globalThis.__AIM = true; globalThis.__VB_AUTOMOVE = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  const api2 = self.__vbMenuV29;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('X-Ray').state === 'enabled' && c2('Aim Bot').state === 'enabled' && c2('Auto Move BRF').state === 'enabled' && c2('Font').state === 'disabled', 'grille: reouverture -> etat reel relu pour chaque carte');
  // tick orphelin retire quand la grille est remplacee
  runTicks();
  gridFn.call(self, a0);
  ok(FrameTicks.length === 3, 'grille: tick de synchro ajoute a chaque ouverture (' + FrameTicks.length + ')');
  runTicks();
  ok(FrameTicks.length === 1, 'grille: ancien tick retire quand la grille change (' + FrameTicks.length + ')');
}

console.log('pass=' + pass + ' fail=' + fail);
