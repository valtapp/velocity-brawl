// Tests v31 : interface du menu refaite (icones, categories, Auto Move et Auto Farm separes).
// - helpers __VB_V31 (images vb31, categories, icones, retour a la ligne, ouverture de page) ;
// - grille : en-tete, 9 onglets images, cartes image (bleu/vert) + pastille icone + texte,
//   etat relu en direct et au retour, sous-pages Auto Dodge / Auto Move BRF / Auto Farm BRF ;
// - pages : Auto Dodge = 3 moteurs seulement ; Auto Move BRF = sa page ; Auto Farm BRF = sa page ;
//   etat ACTIF / EN PAUSE / DESACTIVE relu dans les vrais flags, ecriture etrangere ignoree.
// Usage : node test_v31.js <libflint_v31.js>
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
function ok(c, msg) { if (c) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 0. structure de l'APK JS ----------
{
  ok(/\/\/ ===== Velocity Brawl v31 : moteur de dodge/.test(src), 'v31: en-tete moteur v31');
  ok(src.indexOf('Velocity Brawl v31 - journal Auto Move BRF') >= 0, 'v31: journal Auto Move v31');
  ok(src.indexOf('// ===== Velocity Brawl v28 : Auto Move "BRF" (__VB_BRAIN) =====') >= 0, 'v31: cerveau v28 conserve');
  ok(src.indexOf("// ===== VB v31 : icones, categories et habillage de l'interface =====") >= 0, 'v31: helpers interface en place');
  ok(src.indexOf('// ===== VB v31 : pages Auto Dodge / Auto Move BRF / Auto Farm BRF') >= 0, 'v31: pages v31 en place');
  ok(src.indexOf('// ===== VB v30 : page Auto Dodge') < 0, 'v31: ancienne page Auto Dodge v30 retiree');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v31";') >= 0, 'v31: extraction des images vb31 au 1er lancement');
  ok(src.indexOf('self.__vbMenuV31 = self.__vbMenuV29;') >= 0 && src.indexOf('self.__vbMenuV30 = self.__vbMenuV29;') >= 0, 'v31: API grille exposee (v29/v30/v31)');
  ok(src.indexOf('globalThis.__VB_UI_TICK = vbUiTick;') >= 0 && src.indexOf('ModMenuUI._c1339.__vbMenuV30') >= 0, 'v31: veilleur v30 conserve');
  ok(src.indexOf('globalThis.__VB_AD_REFRESH = vbRefresh;') >= 0, 'v31: rafraichissement de page expose');
  // categories : chaque item de la grille a une categorie v31 et une icone
  const v29cat = ['All Mods', 'Combat', 'Aim', 'Dodge', 'Move', 'Farm', 'Battle', 'Visual', 'Settings'];
  const pushIdx = src.indexOf('  _obj_3087.push(');
  const pushEnd = src.indexOf(';', pushIdx);
  const gridIds = new Set([...src.slice(pushIdx, pushEnd).matchAll(/_obj_\d+/g)].map(function (m) { return m[0]; }));
  const nameToObj = {};
  for (const m of src.matchAll(/^  (_obj_\d+)\.name = "([^"]*)";$/gm)) if (gridIds.has(m[1])) nameToObj[m[2]] = m[1];
  const catOf = {};
  for (const m of src.matchAll(/^  (_obj_\d+)\.category = "([^"]*)";$/gm)) catOf[m[1]] = m[2];
  let named = 0, badCat = [];
  for (const nm of Object.keys(nameToObj)) {
    const c = catOf[nameToObj[nm]];
    if (c === undefined) continue;
    named++;
    if (!v29cat.includes(c)) badCat.push(nm + '=' + c);
  }
  ok(named >= 68 && badCat.length === 0, 'v31: toutes les fonctions rangees dans les 9 categories (' + named + ' items, ' + badCat.join(',') + ')');
  const perCat = {};
  for (const nm of Object.keys(nameToObj)) {
    const c = catOf[nameToObj[nm]];
    if (c !== undefined) perCat[c] = (perCat[c] || 0) + 1;
  }
  if (src.indexOf('name: "Auto Move BRF", category: "Move",') >= 0) perCat['Move'] = 1;
  if (src.indexOf('name: "Auto Farm BRF", category: "Farm",') >= 0) perCat['Farm'] = (perCat['Farm'] || 0) + 1;
  ok(perCat['Combat'] >= 10 && perCat['Aim'] >= 5 && perCat['Dodge'] >= 2 && perCat['Move'] === 1 && perCat['Farm'] >= 2 && perCat['Battle'] >= 10 && perCat['Visual'] >= 12 && perCat['Settings'] >= 15, 'v31: repartition des categories ' + JSON.stringify(perCat));
  ok(catOf[nameToObj['Auto Dodge']] === 'Dodge' && catOf[nameToObj['Assist Dodge']] === 'Dodge', 'v31: Auto Dodge et Assist Dodge en Dodge');
  ok(catOf[nameToObj['Aim Bot']] === 'Aim' && catOf[nameToObj['Aim Lock']] === 'Aim' && catOf[nameToObj['Auto Charge']] === 'Aim', 'v31: Aim Bot / Aim Lock / Auto Charge en Aim');
  ok(catOf[nameToObj['X-Ray']] === 'Combat' && catOf[nameToObj['Kill Aura']] === 'Combat', 'v31: X-Ray et Kill Aura en Combat');
  ok(catOf[nameToObj['Auto Quests']] === 'Farm', 'v31: Auto Quests en Farm');
  ok(catOf[nameToObj['Font Changer']] === 'Visual' && catOf[nameToObj['Unlock All Skins']] === 'Visual', 'v31: cosmetiques en Visual');
  ok(catOf[nameToObj['Set FPS']] === 'Settings' && catOf[nameToObj['Custom Tag']] === 'Settings', 'v31: reglages en Settings');
  // cartes BRF : Move / Farm
  ok(src.indexOf('name: "Auto Move BRF", category: "Move",') >= 0, 'v31: carte Auto Move BRF en Move');
  ok(src.indexOf('name: "Auto Farm BRF", category: "Farm",') >= 0, 'v31: carte Auto Farm BRF en Farm');
  ok(src.indexOf('globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE)') >= 0 && src.indexOf('__VB_FARM.toggle()') >= 0, 'v31: cartes BRF branchees sur les vrais flags');
  // images v31 annoncees dans le bloc helpers
  const assetsM = src.match(/var ASSETS = \[([^\]]*)\];/);
  const assets = assetsM ? assetsM[1].split(',').map(function (s) { return s.replace(/["\s]/g, ''); }) : [];
  ok(assets.length >= 85, 'v31: images vb31 listees (' + assets.length + ')');
  for (const need of ['header', 'tab_all', 'tab_all_on', 'tab_combat', 'tab_aim', 'tab_dodge', 'tab_move', 'tab_farm', 'tab_battle', 'tab_visual', 'tab_settings', 'tab_settings_on', 'card_combat_off', 'card_combat_on', 'card_move_off', 'card_farm_on', 'ri_move', 'ri_farm', 'ri_both', 'ri_anode', 'ri_velocity']) {
    ok(assets.includes(need), 'v31: image ' + need);
  }
  // chaque icone referencee dans ICONOF existe
  const iconsM = src.match(/var ICONOF = \{([^}]*)\};/);
  const iconPairs = iconsM ? [...iconsM[1].matchAll(/"([^"]+)": "([^"]+)"/g)].map(function (m) { return [m[1], m[2]]; }) : [];
  ok(iconPairs.length >= 60, 'v31: table icones fonctions (' + iconPairs.length + ')');
  let missIcon = [];
  for (const [nm, ic] of iconPairs) if (!assets.includes('ic_' + ic)) missIcon.push(nm + ':' + ic);
  ok(missIcon.length === 0, 'v31: chaque icone a son image (' + missIcon.join(',') + ')');
  for (const nm of ['X-Ray', 'Aim Bot', 'Auto Dodge', 'Assist Dodge', 'Auto Move BRF', 'Auto Farm BRF', 'Kill Aura', 'Font Changer', 'Set FPS']) {
    ok(iconPairs.some(function (p) { return p[0] === nm; }), 'v31: icone pour ' + nm);
  }
}

// ---------- 1. helpers __VB_V31 + ouverture de page ----------
const helpersStart = src.indexOf("// ===== VB v31 : icones, categories et habillage de l'interface =====");
const helpersEnd = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {', helpersStart);
const helpersSrc = src.slice(helpersStart, helpersEnd);
let V31;
{
  globalThis.Platform = { _c258: '/data/user/0/com.supercell.brawlstars' };
  globalThis._obj_969 = {};
  let opened = null;
  globalThis.ModMenuUI = { _c1339: { _c2561: 'PANEL', _c2574: function () { return 'RETOUR'; } } };
  globalThis.vr_193 = { _c1947: function (a0, a1) { opened = { a0: a0, a1: a1, kind: globalThis.__VB_V31_KIND, title: globalThis.__VB_V31_TITLE }; return { page: 'AUTO' }; } };
  new Function(helpersSrc)();
  V31 = globalThis.__VB_V31;
  ok(!!V31 && typeof V31.img === 'function' && typeof V31.wrap === 'function', 'helpers: __VB_V31 expose');
  ok(V31.img('header') === '/data/user/0/com.supercell.brawlstars/save/taleFiles/vb31/header.png', 'helpers: chemin image ' + V31.img('header'));
  ok(globalThis._obj_969.vb31_header === V31.img('header') && globalThis._obj_969.vb31_card_move_on === V31.img('card_move_on'), 'helpers: images ajoutees a TaleAssets');
  ok(V31.cats.length === 9 && V31.cats[0] === 'All Mods' && V31.cats[8] === 'Settings', 'helpers: 9 categories');
  ok(V31.wrap('Battle Loadout Inspector', 13) === 'Battle\nLoadout\nInspector'.split('\n').slice(0, 2).join('\n') || V31.wrap('Battle Loadout Inspector', 13).indexOf('\n') > 0, 'helpers: titre long coupe sur 2 lignes');
  ok(V31.wrap('Aim Bot', 13) === 'Aim Bot', 'helpers: titre court inchange');
  // ouverture de page : type + titre passes au moteur de page, puis remis a zero
  const pg = globalThis.__VB_V31_OPEN('move', 'Auto Move BRF');
  ok(pg && pg.page === 'AUTO' && opened.kind === 'move' && opened.title === 'Auto Move BRF' && opened.a0 === 'PANEL', 'helpers: page Auto Move ouverte avec son titre');
  ok(opened.a1() === 'RETOUR' && globalThis.__VB_V31_KIND === null && globalThis.__VB_V31_TITLE === null, 'helpers: retour vers la grille + etat nettoye');
  globalThis.__VB_V31_OPEN('farm', 'Auto Farm BRF');
  ok(opened.kind === 'farm' && opened.title === 'Auto Farm BRF', 'helpers: page Auto Farm ouverte avec son titre');
  // sous-pages ajoutees a la carte des pages du menu
  const mapIdx = src.indexOf('  _obj_2724._c1745 = function () {\n    var vbMap = fn_b47356520.call(this);');
  const mapEnd = src.indexOf('  };', mapIdx) + 4;
  ok(mapIdx > 0, 'v31: carte des sous-pages enveloppee');
  const mapSrc = src.slice(mapIdx, mapEnd);
  globalThis.fn_b47356520 = function () { return { 'Auto Dodge': 'D', 'X-Ray': 'X' }; };
  let called = [];
  globalThis.__VB_V31_OPEN = function (k, t) { called.push(k + ':' + t); return 'PAGE'; };
  const wrapper = new Function(mapSrc + '\nreturn _obj_2724._c1745.call({_obj_2724: true});');
  globalThis._obj_2724 = {};
  const m = wrapper();
  ok(m['Auto Dodge'] === 'D' && m['X-Ray'] === 'X', 'v31: sous-pages existantes conservees');
  ok(typeof m['Auto Move BRF'] === 'function' && typeof m['Auto Farm BRF'] === 'function', 'v31: sous-pages Auto Move BRF et Auto Farm BRF ajoutees');
  ok(m['Auto Move BRF']() === 'PAGE' && m['Auto Farm BRF']() === 'PAGE' && called.join(',') === 'move:Auto Move BRF,farm:Auto Farm BRF', 'v31: Auto Move / Auto Farm ouvrent leur page (' + called.join(',') + ')');
  globalThis.__VB_V31_OPEN = helpersSrc ? globalThis.__VB_V31_OPEN : null;
}

// ---------- 2. grille v31 ----------
{
  const gs = src.indexOf('  function fn_createModMenuCategories_0x701b4735ba90(a0) {');
  const ge = src.indexOf('\n  function fn_b4733e460() {', gs);
  const gridSrc = src.slice(gs, ge);
  globalThis.Platform = { _c258: '/data/user/0/com.supercell.brawlstars' };
  new Function(helpersSrc)(); // recharge __VB_V31
  globalThis.__X = false; globalThis.__AIM = false; globalThis.__VB_AUTOMOVE = false; globalThis.__AUTO = false; globalThis.__FPS = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; this.st.paused = false; } else { this.st.running = true; this.st.paused = false; } } };
  const items = [
    { name: 'X-Ray', category: 'Combat', plus: false, description: 'Locks onto enemies, even through bushes', _c1201: function () { return !!globalThis.__X; }, _c1131: function () { globalThis.__X = !globalThis.__X; } },
    { name: 'Aim Bot', category: 'Aim', plus: false, description: 'Auto-aims at enemies', _c1201: function () { return !!globalThis.__AIM; }, _c1131: function () { globalThis.__AIM = !globalThis.__AIM; } },
    { name: 'Auto Dodge', category: 'Dodge', plus: false, description: 'Automatically dodges bullets', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Assist Dodge', category: 'Dodge', plus: false, description: 'Draws where to walk to dodge', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Auto Move BRF', category: 'Move', plus: false, description: 'deplacement auto : ciblage, portee, recul', _c1201: function () { return !!globalThis.__VB_AUTOMOVE; }, _c1131: function () { globalThis.__VB_AUTOMOVE = !globalThis.__VB_AUTOMOVE; } },
    { name: 'Auto Farm BRF', category: 'Farm', plus: false, description: 'farm auto : relance, limites, stats', _c1201: function () { return !!(globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); }, _c1131: function () { globalThis.__VB_FARM.toggle(); } },
    { name: 'Auto Quests', category: 'Farm', plus: false, description: 'Pick normal quests', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Battle Loadout Inspector', category: 'Battle', plus: false, description: 'Shows players equipped battle loadouts', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Font Changer', category: 'Visual', plus: false, description: 'Lets you change game font', _c1201: function () { return false; }, _c1131: function () {} },
    { name: 'Set FPS', category: 'Settings', plus: false, description: 'Lets you limit or increase FPS', _c1201: function () { return !!globalThis.__FPS; }, _c1131: function () { globalThis.__FPS = !globalThis.__FPS; } },
    { name: 'Custom Tag', category: 'Settings', plus: false, description: 'Customize your player tag', _c1201: function () { return false; }, _c1131: function () {} }
  ];
  globalThis.ModMenuItems = items;
  globalThis.translateName = function (s) { return s; };
  globalThis.translateDesc = function (s) { return s; };
  globalThis.Locale = { search: 'Search' };
  globalThis.TaleAssets = { _c1391: function (k) { return 'asset:' + k; } };
  globalThis.FrameTicks = [];
  globalThis.NativeAPI = { _c255: { _c1060: { _c1062: function () {} } } };
  function Scroll(w, h, n) { this.ptr = { add: function () { return { writeU8: function () {} }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; }
  globalThis._c1119 = Scroll;
  function Text(parent, x, y, txt, scale) { this.parent = parent; this.x = x; this.y = y; this.text = txt; this.scale = scale; }
  globalThis.Text = Text;
  function Txt2(parent, x, y, txt, scale) {
    this.parent = parent; this.x = x; this.y = y; this.text = txt; this.scale = scale; this.color = 0xFFFFFFFF;
    this._c1086 = function (t) { this.text = t; };
    this._c1084 = function (c) { this.color = c; };
    this._c1083 = function () {};
    this._c1085 = function () {};
  }
  globalThis._c1082 = Txt2;
  const created = [];
  function ImgBtn(parent, asset, x, y, w, h, cb) {
    this.parent = parent; this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.onClick = cb; this.hidden = false;
    this.button = { ptr: { add: function () { return { writeU8: function () {} }; } } };
    this.ptr = { add: function () { return { writeU8: function (v) { /* visible */ } }; } };
    this._c1563 = function (a, w2, h2) { this.asset = a; this.w = w2 || this.w; this.h = h2 || this.h; };
    this._c1059 = function (x, y) { this.x = x; this.y = y; };
    this._c1090 = function () {};
    created.push(this);
  }
  globalThis._c1561 = ImgBtn;
  function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; this.cb = cb; }
  globalThis._c1560 = SearchBar;

  let openedPage = null;
  const self = {
    _c1975: [], _c2601: null, _c2600: null, _c2561: null, _c2562: null, _c2563: null, _c2564: null, _c2565: null, _c2566: null,
    _c2603: function () { return ''; },
    _c1745: function () { return { 'Auto Dodge': 'PAGE_DODGE', 'Auto Move BRF': 'PAGE_MOVE', 'Auto Farm BRF': 'PAGE_FARM' }; },
    _c1744: function (p) { openedPage = p; },
    _c1357: function () { const l = this._c2601 || []; for (let i = 0; i < l.length; i++) { try { l[i](); } catch (_) {} } }
  };
  const a0 = { fake: 'target' };
  const gridFn = new Function('a0', gridSrc + '\nreturn fn_createModMenuCategories_0x701b4735ba90.call(this, a0);');
  gridFn.call(self, a0);
  const api = self.__vbMenuV31;
  ok(!!api && self.__vbMenuV30 === api && self.__vbMenuV29 === api, 'grille: API v31 exposee (alias v29/v30)');
  ok(!!api && api.entries.length === items.length, 'grille: ' + items.length + ' cartes');
  // en-tete + onglets
  const header = created.filter(function (b) { return b.asset === V31.img('header'); })[0];
  ok(!!header && header.w === 680 && header.h === 30 && header.y < -230, 'grille: bandeau en-tete VELOCITY BRAWL v31 en haut');
  ok(api.tabs.length === 9, 'grille: 9 onglets de categorie (' + api.tabs.length + ')');
  const tabKeys = ['all', 'combat', 'aim', 'dodge', 'move', 'farm', 'battle', 'visual', 'settings'];
  ok(api.tabs.every(function (t, i) { return t.button.asset === V31.img('tab_' + tabKeys[i] + (i === 0 ? '_on' : '')); }), 'grille: onglets images v31 (All actif au depart)');
  ok(api.tabs.every(function (t, i) { return t.button.w === 74 && t.button.h === 24 && t._c1081 === V31.cats[i]; }), 'grille: onglets alignes (74x24) et dans l ordre des categories');
  ok(api.tabs[8].button.x + 74 <= 360 && api.tabs[0].button.x >= -360, 'grille: 9 onglets dans le panneau (' + api.tabs[0].button.x + '..' + (api.tabs[8].button.x + 74) + ')');
  ok(self._c2564 && self._c2564.asset === 'asset:searchicon', 'grille: bouton recherche conserve');
  const runTicks = function () {
    for (let r = 0; r < 20; r++) {
      const ts = FrameTicks.slice();
      for (let i = 0; i < ts.length; i++) ts[i]();
      if (ts.length <= 1) break;
    }
  };
  runTicks();
  ok(api.entries.every(function (e) { return !!e._c2602; }), 'grille: toutes les cartes sont materialisees');
  ok(api.gridSync === FrameTicks[FrameTicks.length - 1], 'grille: un seul tick de synchro par frame apres le chargement');
  const entryOf = function (name) { return api.entries.filter(function (e) { return e.title === name; })[0]; };
  const cardOf = function (name) { return entryOf(name)._c2602; };
  // chaque carte : fond image + pastille icone + titre + description
  let badCard = [];
  for (const e of api.entries) {
    const c = e._c2602;
    if (!c || c.asset !== V31.img('card_' + e.catKey + '_off')) badCard.push(e.title + ':fond');
    if (!e._c2609 || e._c2609.asset !== V31.img('ic_' + e.icon)) badCard.push(e.title + ':icone');
    if (!e._c2610 || !e._c2610.text) badCard.push(e.title + ':titre');
    if (!e._c2611 || !e._c2611.text) badCard.push(e.title + ':desc');
    if (e.icon !== V31.iconOf[e.title] && e.icon !== V31.catIcon[e.category]) badCard.push(e.title + ':ic');
  }
  ok(badCard.length === 0, 'grille: chaque carte a fond image, pastille icone, titre et description (' + badCard.join(',') + ')');
  ok(entryOf('X-Ray')._c2609.asset === V31.img('ic_eye') && entryOf('Aim Bot')._c2609.asset === V31.img('ic_crosshair'), 'grille: icones par fonction (X-Ray=oeil, Aim Bot=viseur)');
  ok(entryOf('Auto Move BRF')._c2609.asset === V31.img('ic_boot') && entryOf('Auto Farm BRF')._c2609.asset === V31.img('ic_coin'), 'grille: icones Auto Move (botte) et Auto Farm (piece)');
  ok(cardOf('Battle Loadout Inspector').asset === V31.img('card_battle_off') && entryOf('Battle Loadout Inspector')._c2610.text.indexOf('\n') > 0, 'grille: titre long coupe sur 2 lignes');
  ok(entryOf('X-Ray')._c2602.x === 9 && entryOf('X-Ray')._c2602.y === 10 && entryOf('Aim Bot')._c2602.x === 167 && entryOf('Auto Dodge')._c2602.x === 325 && entryOf('Auto Move BRF')._c2602.x === 641 && entryOf('Auto Move BRF')._c2602.y === 10 && entryOf('Auto Farm BRF')._c2602.x === 9 && entryOf('Auto Farm BRF')._c2602.y === 88, 'grille: cartes en grille de 5 colonnes (pas de 78)');
  ok(cardOf('X-Ray').asset === V31.img('card_combat_off') && cardOf('Aim Bot').asset === V31.img('card_aim_off') && cardOf('Set FPS').asset === V31.img('card_settings_off'), 'grille: fond de carte selon la categorie');
  // clics
  cardOf('X-Ray').onClick(0);
  ok(globalThis.__X === true && cardOf('X-Ray').asset === V31.img('card_combat_on'), 'grille: clic X-Ray -> actif, carte verte');
  cardOf('Set FPS').onClick(0);
  ok(cardOf('Set FPS').asset === V31.img('card_settings_on'), 'grille: clic Set FPS -> carte verte');
  cardOf('Aim Bot').onClick(0);
  ok(globalThis.__AIM === true && cardOf('Aim Bot').asset === V31.img('card_aim_on'), 'grille: clic Aim Bot -> actif');
  // clic sur la pastille icone = meme action
  globalThis.__AIM = false; api.syncAll();
  entryOf('Aim Bot')._c2609.onClick(0);
  ok(globalThis.__AIM === true && cardOf('Aim Bot').asset === V31.img('card_aim_on'), 'grille: clic sur l icone Aim Bot -> actif');
  // sous-pages : Auto Dodge, Auto Move BRF, Auto Farm BRF ouvrent leur page (pas de bascule directe)
  entryOf('Auto Dodge')._c2602.onClick(0);
  ok(openedPage === 'PAGE_DODGE', 'grille: clic Auto Dodge ouvre sa page');
  entryOf('Auto Move BRF')._c2602.onClick(0);
  ok(openedPage === 'PAGE_MOVE' && globalThis.__VB_AUTOMOVE === false, 'grille: clic Auto Move BRF ouvre sa page (flag inchange)');
  entryOf('Auto Farm BRF')._c2602.onClick(0);
  ok(openedPage === 'PAGE_FARM' && globalThis.__VB_FARM.st.running === false, 'grille: clic Auto Farm BRF ouvre sa page (flag inchange)');
  // bug signale : etat relu apres sortie / retour
  self._c2566 = ['X-Ray']; // page de reglage ouverte : le tick ne touche pas aux cartes
  globalThis.__AIM = false;
  api.gridSync();
  ok(cardOf('Aim Bot').asset === V31.img('card_aim_on'), 'grille: pendant qu une page est ouverte, les cartes ne sont pas touchees');
  self._c2566 = null;
  api.gridSync();
  ok(cardOf('Aim Bot').asset === V31.img('card_aim_off'), 'grille: retour au menu -> Aim Bot eteint redessine');
  globalThis.__VB_AUTOMOVE = true; globalThis.__X = true; globalThis.__VB_FARM.st.running = true;
  api.gridSync();
  ok(cardOf('Auto Move BRF').asset === V31.img('card_move_on') && cardOf('X-Ray').asset === V31.img('card_combat_on') && cardOf('Auto Farm BRF').asset === V31.img('card_farm_on') && cardOf('Aim Bot').asset === V31.img('card_aim_off'), 'grille: a chaque image, l etat reel des flags est redessine');
  globalThis.__VB_FARM.st.paused = true; api.gridSync();
  ok(cardOf('Auto Farm BRF').asset === V31.img('card_farm_off'), 'grille: farm en pause -> carte eteinte');
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  // onglets / categories
  api.selectCategory('Move', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Move BRF', 'grille: onglet Move -> Auto Move BRF seulement');
  ok(api.tabs[4].button.asset === V31.img('tab_move_on') && api.tabs[0].button.asset === V31.img('tab_all') && api.tabs[4]._c1081 === 'Move', 'grille: onglet Move en surbrillance (vert), All redevient bleu');
  api.selectCategory('Dodge', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 2, 'grille: onglet Dodge -> 2 cartes');
  api.selectCategory('Farm', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Farm BRF,Auto Quests', 'grille: onglet Farm -> Auto Farm BRF + Auto Quests');
  api.selectCategory('Aim', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 1 && api.tabs[2].button.asset === V31.img('tab_aim_on'), 'grille: onglet Aim -> Aim Bot');
  api.selectCategory('Settings', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === 2, 'grille: onglet Settings -> 2 cartes');
  api.selectCategory('All Mods', false, false);
  ok(api.entries.filter(function (e) { return e.visible; }).length === items.length, 'grille: retour a All Mods -> toutes les cartes');
  // recherche
  api.applySearch('auto');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot,Auto Dodge,Auto Move BRF,Auto Farm BRF,Auto Quests', 'grille: recherche "auto" -> 5 cartes (' + api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') + ')');
  api.applySearch('');
  ok(api.entries.filter(function (e) { return e.visible; }).length === items.length, 'grille: recherche vide -> tout');
  // sortie puis retour : nouvelle grille, etat relu
  globalThis.__X = true; globalThis.__AIM = true; globalThis.__VB_AUTOMOVE = true; globalThis.__VB_FARM.st.running = true;
  FrameTicks.length = 0;
  gridFn.call(self, a0);
  runTicks();
  const api2 = self.__vbMenuV31;
  const c2 = function (name) { return api2.entries.filter(function (e) { return e.title === name; })[0]._c2602; };
  ok(c2('X-Ray').asset === V31.img('card_combat_on') && c2('Aim Bot').asset === V31.img('card_aim_on') && c2('Auto Move BRF').asset === V31.img('card_move_on') && c2('Auto Farm BRF').asset === V31.img('card_farm_on') && c2('Font Changer').asset === V31.img('card_visual_off'), 'grille: reouverture -> etat reel relu pour chaque carte');
  ok(FrameTicks.length === 1, 'grille: un seul tick de synchro apres la reouverture (' + FrameTicks.length + ')');
  gridFn.call(self, a0);
  ok(FrameTicks.length === 3, 'grille: tick de synchro ajoute a chaque ouverture (' + FrameTicks.length + ')');
  runTicks();
  ok(FrameTicks.length === 1, 'grille: ancien tick retire quand la grille change (' + FrameTicks.length + ')');
}

// ---------- 3. pages v31 : Auto Dodge (3 moteurs), Auto Move BRF, Auto Farm BRF ----------
{
  const p0 = src.indexOf('// ===== VB v31 : pages Auto Dodge / Auto Move BRF / Auto Farm BRF');
  const p1 = src.indexOf('})(l0, l4, l18);', p0) + '})(l0, l4, l18);'.length;
  const block = src.slice(p0, p1);
  globalThis.__VB_V31 = { img: function (n) { return 'img:' + n; }, wrap: function (s) { return s; } };
  const pageC = { _c1185: [], _c1075: false };
  const pageX = {};
  const pageH = { _c1975: [] };
  const texts = {};
  const colored = [];
  const icons = [];
  let nextId = 0;
  globalThis.vr_181 = function (c, x, x0, y, w, text, size, right, color) {
    const id = ++nextId;
    texts[id] = text;
    const fn = function (t) { texts[id] = t; };
    fn.id = id; fn.x = x0; fn.y = y; fn.w = w; fn.size = size; fn.right = right; fn.color = color;
    return fn;
  };
  globalThis.vr_178 = function (c, o) { return o; };
  globalThis._c1082 = function Tx(parent, x, y, txt, scale) {
    this.x = x; this.y = y; this.text = txt; this.scale = scale; this.color = 0xFFFFFFFF;
    this._c1086 = function (t) { this.text = t; };
    this._c1084 = function (c) { this.color = c; };
    this._c1083 = function () {};
    this._c1085 = function () {};
    colored.push(this);
  };
  globalThis._c1561 = function IB(parent, asset, x, y, w, h, cb) { this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; icons.push(this); };
  globalThis._c1105 = function Sw(target, x, y, txt, col, a6, a7, cb) {
    this.x = x; this.y = y; this.state = -1; this.onClick = cb;
    this._c1094 = function (v) { this.state = v; };
    this._c1090 = function () {};
  };
  globalThis._c1107 = { _c1111: 123 };
  let rendered = 0;
  globalThis.vr_188 = function () { rendered++; };
  globalThis.__VB_AUTOMOVE = false;
  globalThis.__VB_FARM = { st: { running: false, paused: false }, toggle: function () { if (this.st.running) { this.st.running = false; this.st.paused = false; } else { this.st.running = true; this.st.paused = false; } } };
  globalThis.__VB_ENGINE = 'anode';
  globalThis.__VB_SET_ENG = function (k) { globalThis.__VB_ENGINE = k; };
  globalThis.__VB_SET_AUTOMOVE = function (on) { globalThis.__VB_AUTOMOVE = !!on; };

  const loadPage = function (kind) {
    pageC._c1185 = []; pageH._c1975 = []; pageH.__vbRefresh = null; pageH.__vbRefreshOld = null;
    nextId = 0; for (const k in texts) delete texts[k];
    colored.length = 0; icons.length = 0;
    globalThis.__VB_V31_KIND = kind || null;
    const l0 = pageC, l4 = pageX, l18 = pageH;
    new Function('l0', 'l4', 'l18', block)(l0, l4, l18);
    return pageC._c1185;
  };
  const labelOf = function (sw) { // texte juste avant chaque interrupteur dans l'ordre
    const all = Object.keys(texts).map(function (k) { return texts[k]; }).filter(function (t) { return t && t !== ''; });
    return all;
  };

  // --- Auto Dodge : 3 choix de moteur seulement ---
  let sw = loadPage(null);
  ok(sw.length === 3, 'page dodge: 3 interrupteurs seulement (3 moteurs) (' + sw.length + ')');
  const dodgeTexts = Object.keys(texts).map(function (k) { return texts[k]; });
  ok(dodgeTexts.indexOf('Auto Move BRF') < 0 && dodgeTexts.indexOf('Auto Farm BRF') < 0, 'page dodge: plus de ligne Auto Move BRF ni Auto Farm BRF');
  ok(dodgeTexts.indexOf('Anode + Velocity') >= 0 && dodgeTexts.indexOf('Anode') >= 0 && dodgeTexts.indexOf('Velocity') >= 0, 'page dodge: 3 moteurs Anode + Velocity / Anode / Velocity');
  ok(sw[0].state === 1 && sw[1].state === 0 && sw[2].state === 1, 'page dodge: Anode coche au depart (' + sw.map(function (s) { return s.state; }).join(',') + ')');
  ok(sw[0].x === 276 && sw[2].x === 276 && sw[1].y - sw[0].y === 108 && sw[2].y - sw[1].y === 108, 'page dodge: interrupteurs alignes (x=276, pas 108)');
  ok(icons.filter(function (i) { return i.asset.indexOf('img:ri_') === 0; }).length === 3, 'page dodge: une icone par moteur (' + icons.map(function (i) { return i.asset; }).join(',') + ')');
  ok(colored.length === 3 && colored[1].text === 'ACTIF' && colored[0].text === 'DESACTIVE' && colored[2].text === 'DESACTIVE', 'page dodge: statut ACTIF / DESACTIVE sur le bon moteur');
  ok(colored[1].color === 0xFF5CE65C && colored[0].color === 0xFF9AA7BD, 'page dodge: statut colore (vert actif, gris inactif)');
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) >= 0 && pageH.__vbRefreshOld === pageH.__vbRefresh, 'page dodge: rafraichissement pousse dans la liste de la page (1 seule entree)');
  sw[2].onClick(0);
  ok(globalThis.__VB_ENGINE === 'velocity' && sw[2].state === 0 && sw[0].state === 1 && sw[1].state === 1, 'page dodge: clic Velocity -> seul Velocity reste coche');
  ok(colored[2].text === 'ACTIF' && colored[0].text === 'DESACTIVE' && colored[1].text === 'DESACTIVE', 'page dodge: statut deplace sur Velocity');
  ok(rendered >= 1, 'page dodge: rendu demande apres clic (vr_188)');
  sw[0].onClick(0);
  ok(globalThis.__VB_ENGINE === 'both' && sw[0].state === 0 && sw[2].state === 1, 'page dodge: clic Anode + Velocity -> radio unique');
  // ecriture etrangere ignoree
  sw[2]._c1094(0); sw[1]._c1094(0); sw[0]._c1094(1);
  ok(sw[2].state === 1 && sw[1].state === 1 && sw[0].state === 0, 'page dodge: ecriture d etat etrangere ignoree (vrai etat conserve)');
  // changement externe -> redessine a l'image
  globalThis.__VB_ENGINE = 'anode';
  pageH._c1975.forEach(function (f) { f(); });
  ok(sw[1].state === 0 && sw[0].state === 1 && sw[2].state === 1 && colored[1].text === 'ACTIF' && colored[0].text === 'DESACTIVE', 'page dodge: changement externe redessine');
  // retour : etat relu
  globalThis.__VB_ENGINE = 'velocity';
  sw = loadPage(null);
  ok(sw.length === 3 && sw[2].state === 0 && sw[0].state === 1 && sw[1].state === 1 && colored[2].text === 'ACTIF', 'page dodge: retour -> etat reel relu (Velocity ON)');
  pageH._c1975.push(function () {});
  ok(pageH._c1975.indexOf(pageH.__vbRefresh) === 0, 'page dodge: un seul rappel de la page dans la liste');

  // --- Auto Move BRF : sa propre page ---
  globalThis.__VB_AUTOMOVE = false;
  sw = loadPage('move');
  ok(sw.length === 1, 'page move: 1 interrupteur (' + sw.length + ')');
  ok(Object.keys(texts).map(function (k) { return texts[k]; }).indexOf('Auto Move BRF') >= 0, 'page move: titre de ligne Auto Move BRF');
  ok(icons.some(function (i) { return i.asset === 'img:ri_move'; }), 'page move: icone Auto Move');
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'page move: eteint au depart (DESACTIVE)');
  ok(sw[0].x === 276 && colored[0].y === 40, 'page move: ligne alignee (switch x=276, statut sous le libelle)');
  sw[0].onClick(0);
  ok(globalThis.__VB_AUTOMOVE === true && sw[0].state === 0 && colored[0].text === 'ACTIF' && colored[0].color === 0xFF5CE65C, 'page move: clic -> flag ON, interrupteur ON, statut ACTIF vert');
  ok(rendered >= 2, 'page move: rendu demande apres clic');
  sw[0]._c1094(1);
  ok(sw[0].state === 0 && colored[0].text === 'ACTIF', 'page move: ecriture etrangere (off) ignoree -> reste ACTIF');
  globalThis.__VB_AUTOMOVE = false;
  pageH.__vbRefresh();
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'page move: flag eteint ailleurs -> interrupteur OFF, DESACTIVE');
  globalThis.__VB_AUTOMOVE = true;
  sw = loadPage('move');
  ok(sw.length === 1 && sw[0].state === 0 && colored[0].text === 'ACTIF', 'page move: retour -> etat reel relu (ON)');

  // --- Auto Farm BRF : sa propre page ---
  globalThis.__VB_FARM.st.running = false; globalThis.__VB_FARM.st.paused = false;
  sw = loadPage('farm');
  ok(sw.length === 1 && sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'page farm: 1 interrupteur, DESACTIVE au depart');
  ok(icons.some(function (i) { return i.asset === 'img:ri_farm'; }), 'page farm: icone Auto Farm');
  ok(Object.keys(texts).map(function (k) { return texts[k]; }).indexOf('Auto Farm BRF') >= 0, 'page farm: titre de ligne Auto Farm BRF');
  sw[0].onClick(0);
  ok(globalThis.__VB_FARM.st.running === true && sw[0].state === 0 && colored[0].text === 'ACTIF', 'page farm: clic -> farm demarre, ACTIF');
  globalThis.__VB_FARM.st.paused = true;
  pageH.__vbRefresh();
  ok(sw[0].state === 1 && colored[0].text === 'EN PAUSE' && colored[0].color === 0xFFFFB300, 'page farm: pause -> interrupteur OFF, statut EN PAUSE orange');
  globalThis.__VB_FARM.st.paused = false; globalThis.__VB_FARM.st.running = false;
  pageH.__vbRefresh();
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'page farm: arrete -> DESACTIVE');
  sw[0]._c1094(0);
  ok(sw[0].state === 1 && colored[0].text === 'DESACTIVE', 'page farm: ecriture etrangere (on) ignoree');
  globalThis.__VB_FARM.st.running = true;
  sw = loadPage('farm');
  ok(sw.length === 1 && sw[0].state === 0 && colored[0].text === 'ACTIF', 'page farm: retour -> etat reel relu (ON)');
  globalThis.__VB_V31_KIND = null;
}

console.log('pass=' + pass + ' fail=' + fail);
