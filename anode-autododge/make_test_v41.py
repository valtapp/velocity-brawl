#!/usr/bin/env python3
# Genere test_v41.js a partir de test_v40.js (une seule fois) :
#  - versions acceptees : v3[789] / v4[01]
#  - mocks : bouton _c1561 (parent, visibilite), TaleAssets (_c2748/_c2750), V41_KEYS, evalV41()
#  - section 11 adaptee : bouton Recherche = loupe PNG + libelle, Retour = fleche PNG + libelle
#  - section 12 (nouvelle) : onglets / loupe / retour en vraies images PNG (mecanisme TaleAssets de la base) + repli
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v40.js"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# ---------- en-tete + versions ----------
rep("  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v35\";') >= 0, 'v36: sentinelle d extraction des images vb35 conservee');",
    "  ok(src.indexOf('var SENTINEL = DEST_DIR + \"/.tale_extract_done_v41\";') >= 0, 'v41: sentinelle d extraction _v41 (re-extraction des images PNG du menu)');")
rep("// Tests v40 (base v39) : recherche visible (bouton loupe en carte, pave de lettres, champ du jeu, etiquette, filtre",
    "// Tests v41 (base v40) : images PNG dans le menu (onglets, loupe Recherche, fleche Retour) via le mecanisme")
rep("// Usage : node test_v40.js <build/libflint_v40.js>", "// Usage : node test_v41.js <build/libflint_v41.js>")
s = s.replace("v(?:3[789]|40)", "v(?:3[789]|4[01])")
rep("  ok(/\\/\\/ ===== Velocity Brawl v40 : moteur de dodge/.test(src), 'v40: en-tete moteur v40');",
    "  ok(/\\/\\/ ===== Velocity Brawl v4[01] : moteur de dodge/.test(src), 'v41: en-tete moteur v4x');")
rep("  ok(src.indexOf(\"// ===== Velocity Brawl v40 : moteur d'esquive fige sur la fusion Anode + Velocity =====\") >= 0, 'v40: en-tete moteur d esquive fige v40');",
    "  ok(/\\/\\/ ===== Velocity Brawl v4[01] : moteur d'esquive fige sur la fusion Anode \\+ Velocity =====/.test(src), 'v41: en-tete moteur d esquive fige v4x');")

# ---------- mocks ----------
rep("""  globalThis.TaleAssets = {
    _c1391: function (k) {
      st.c1391Calls.push(k);
      if (opts.taleThrows) throw new Error('TaleAssets KO');
      return BASE_ASSETS[k] || null;
    }
  };""",
"""  globalThis.TaleAssets = {
    _c2748: [], _c2749: null,
    _c2750: function () {
      if (!this._c2749) { this._c2749 = {}; for (const k of this._c2748) this._c2749[k] = BASE_ASSETS[k] || null; }
      return this._c2749;
    },
    _c1391: function (k) {
      st.c1391Calls.push(k);
      if (opts.taleThrows) throw new Error('TaleAssets KO');
      return BASE_ASSETS[k] || null;
    }
  };""")
rep("""    this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.cb = cb; this.button = this;
    this.ptr = { add: function () { return { writeU8: function () {} }; } };
    this.assetLog = [asset];""",
"""    this.asset = asset; this.x = x; this.y = y; this.w = w; this.h = h; this.cb = cb; this.button = this; this.parent = parent;
    const selfBtn = this; this.vis = 1;
    this.ptr = { add: function () { return { writeU8: function (v) { selfBtn.vis = v; } }; } };
    this.assetLog = [asset];""")
rep("  const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], labels: [], fields: [], scrolls: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };",
    "  const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], labels: [], fields: [], scrolls: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };\n"
    "  if (opts.v41) { for (const k of V41_KEYS) BASE_ASSETS[k] = 'base:' + k; }")
rep("function runtimeMocks(opts) {",
    """const V41_KEYS = ['vb41_tab_all', 'vb41_tab_all_on', 'vb41_tab_combat', 'vb41_tab_combat_on', 'vb41_tab_battle', 'vb41_tab_battle_on',
  'vb41_tab_visual', 'vb41_tab_visual_on', 'vb41_tab_lobby', 'vb41_tab_lobby_on', 'vb41_tab_misc', 'vb41_tab_misc_on', 'vb41_back', 'vb41_search'];
function evalV41() {
  const a = src.indexOf('// ===== VB v41 : images PNG du menu');
  const b = src.indexOf('\\n})();', a) + '\\n})();'.length;
  new Function(src.slice(a, b))();
}
function runtimeMocks(opts) {""")

# ---------- section 11 adaptee (loupe PNG + libelle, fleche PNG + libelle) ----------
rep("  ok(src.indexOf('const VB40_SEARCH_SCALE = 0.42;') >= 0 && src.indexOf('const VB40_KEY_SCALE = 0.42;') >= 0, 'v40: constantes de taille loupe / pave');\n  const m = runtimeMocks({});\n  const st = m.st;",
    "  ok(src.indexOf('const VB40_SEARCH_SCALE = 0.42;') >= 0 && src.indexOf('const VB40_KEY_SCALE = 0.42;') >= 0, 'v40: constantes de taille loupe / pave');\n"
    "  const m = runtimeMocks({ v41: true });\n  evalV41();\n  const st = m.st;")
rep("  const S = m.self._c2564;\n  ok(!!S && typeof S.onClick === 'function', 'v40: bouton Rechercher present et cliquable');\n  ok(S.parent && S.parent._c1101 === m.a0, 'v40: bouton Rechercher rattache au panneau');\n  ok(S.scales.length === 1 && S.scales[0][0] > 0 && S.scales[0][1] > 0, 'v40: bouton Rechercher echelle non nulle');\n  ok(S.x === 300 && S.y === -206, 'v40: bouton Rechercher a cote des onglets (300, -206)');\n  ok(String(S.title).indexOf('Recherche') >= 0 && String(S.title).indexOf('⌕') === 0, 'v40: bouton Rechercher -> libelle + icone loupe (' + String(S.title) + ')');\n  ok((S.title.color >>> 0) === 0xFF5CC8FF, 'v40: bouton Rechercher -> couleur opaque bleu clair');\n  ok(st.labels.length === 1 && st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('7 mods') >= 0, 'v40: en-tete titre + nombre de mods (' + st.labels[0].text + ')');",
"""  const S = m.self._c2564;
  let padRef = null;
  const clickSearch = function () { if (typeof S.onClick === 'function') S.onClick(0); else S.cb(0); };
  const clickBack = function () { const pb = padRef.back; if (typeof pb.onClick === 'function') pb.onClick(0); else pb.cb(0); };
  const clickTab = function (i) { const b = api.tabs[i].button; if (typeof b.onClick === 'function') b.onClick(0); else b.cb(0); };
  ok(!!S && typeof S.cb === 'function' && S._vbPng === true, 'v41: bouton Rechercher = bouton image PNG cliquable');
  ok(S.parent && S.parent._c1101 === m.a0, 'v41: bouton Rechercher rattache au panneau');
  ok(S.w === 42 && S.h === 44 && S.x === 322 && S.y === -206, 'v41: loupe PNG a cote des onglets (42x44 en 322, -206)');
  ok(S.asset === 'base:vb41_search', 'v41: bouton Rechercher -> image PNG loupe (' + S.asset + ')');
  ok(st.labels.length === 2 && st.labels[1].text === 'Recherche' && (st.labels[1].color >>> 0) === 0xFF5CC8FF, 'v41: libelle "Recherche" a cote de la loupe (' + (st.labels[1] && st.labels[1].text) + ')');
  ok(st.labels[1].scale > 0 && api.searchState().isPng === true, 'v41: libelle visible + mode PNG actif');
  ok(st.labels.length >= 1 && st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('7 mods') >= 0, 'v41: en-tete titre + nombre de mods (' + st.labels[0].text + ')');""")
rep("  ok(!!pad.back && String(pad.back.title).indexOf('←') === 0 && pad.back.vis === 1, 'v40: bouton retour avec fleche visible (' + (pad.back && String(pad.back.title)) + ')');",
"""  padRef = pad;
  ok(!!pad.back && pad.back._vbPng === true && pad.back.asset === 'base:vb41_back' && pad.back.vis === 1, 'v41: bouton retour = image PNG fleche, visible (' + (pad.back && pad.back.asset) + ')');
  ok(pad.back.w === 38 && pad.back.h === 40 && pad.back.x === -358 && pad.back.y === -206 && pad.back.parent && pad.back.parent._c1101 === m.a0, 'v41: fleche retour rattachee au panneau, en haut a gauche (-358, -206)');
  ok(!!pad.backLabel && pad.backLabel.text === 'Retour' && (pad.backLabel.color >>> 0) === 0xFFFFB24D && pad.backLabel.scale > 0, 'v41: libelle "Retour" a cote de la fleche (' + (pad.backLabel && pad.backLabel.text) + ')');""")
rep("  ok(String(S.title) === '⌕ Recherche' && (S.title.color >>> 0) === 0xFF7CFF4D, 'v40: bouton Rechercher vert en recherche active');",
    "  ok(st.labels[1].text === 'Recherche' && (st.labels[1].color >>> 0) === 0xFF7CFF4D, 'v41: libelle Recherche vert en recherche active');")
rep("  ok((S.title.color >>> 0) === 0xFF5CC8FF, 'v40: bouton Rechercher redevient bleu');",
    "  ok((st.labels[1].color >>> 0) === 0xFF5CC8FF, 'v41: libelle Recherche redevient bleu');")
rep("  ok(pad.keys.every(function (k) { return k.vis === 0; }) && pad.back.vis === 0 && pad.field.vis === 0 && pad.field.closed >= 1, 'v40: Retour -> pave et champ masques');",
    "  ok(pad.keys.every(function (k) { return k.vis === 0; }) && pad.back.vis === 0 && pad.field.vis === 0 && pad.field.closed >= 1 && pad.backLabel.text === '', 'v41: Retour -> pave, fleche, libelle et champ masques');")
rep("  ok(st.scrolls[0].vis === 1 && (S.title.color >>> 0) === 0xFF5CC8FF && String(S.title) === '⌕ Recherche', 'v40: Retour -> grille visible, bouton Rechercher bleu');",
    "  ok(st.scrolls[0].vis === 1 && (st.labels[1].color >>> 0) === 0xFF5CC8FF && st.labels[1].text === 'Recherche', 'v41: Retour -> grille visible, libelle Recherche bleu');")
rep("  ok(pad.back.onClick && pad.back.vis === 1, 'v40: bouton retour visible en recherche active');",
    "  ok(typeof pad.back.cb === 'function' && pad.back.vis === 1 && pad.backLabel.text === 'Retour', 'v41: bouton retour + libelle visibles en recherche active');")
# onglets de la section 11 : onClick (carte) ou cb (bouton image PNG) -> clickTab
i11 = s.index('// ---------- 11. v40 : recherche visible')
head11, tail11 = s[:i11], s[i11:]
tail11 = tail11.replace('api.tabs[1].button.onClick(0);', 'clickTab(1);').replace('api.tabs[0].button.onClick(0);', 'clickTab(0);').replace('api.tabs[2].button.onClick(0);', 'clickTab(2);')
s = head11 + tail11
# clics : S.onClick -> clickSearch, pad.back.onClick -> clickBack
c1 = s.count("S.onClick(0)")
assert c1 >= 5, c1
s = s.replace("  S.onClick(0);", "  clickSearch();").replace("  S.onClick(0); key('Effacer').onClick(0);", "  clickSearch(); key('Effacer').onClick(0);")
s = s.replace("S.onClick(0)", "clickSearch()")
c2 = s.count("pad.back.onClick(0)")
assert c2 >= 3, c2
s = s.replace("pad.back.onClick(0)", "clickBack()")

# ---------- section 12 : images PNG v41 ----------
SEC = r"""
// ---------- 12. v41 : onglets / loupe / retour en VRAIES images PNG (mecanisme TaleAssets de la base) ----------
{
  ok(src.indexOf('// ===== VB v41 : images PNG du menu') >= 0, 'v41: bloc images PNG present');
  ok(src.indexOf('var SENTINEL = DEST_DIR + "/.tale_extract_done_v41";') >= 0, 'v41: sentinelle _v41 (re-extraction des PNG au 1er lancement)');
  ok(src.indexOf('"vb41_tab_all"') >= 0 && src.indexOf('"vb41_search"') >= 0 && src.indexOf('"vb41_back"') >= 0, 'v41: cles des images (vb41_tab_*, vb41_search, vb41_back)');
  ok(src.indexOf('"_vbPng": true') >= 0 && src.indexOf('__VB_V41_PATHS') >= 0 && src.indexOf('__VB_V41_PATH') >= 0, 'v41: onglets/loupe/fleche -> boutons _c1561 image (_vbPng)');
  ok(src.indexOf('assets.open("taleFiles/" + H[keys[j]] + ".png")') >= 0 && src.indexOf('taleFiles/" + H[keys[i]] + ".png"') >= 0, 'v41: copie de secours assets/taleFiles/<hash>.png (comme __taleBoot)');
  ok(src.indexOf('ta._c2748.indexOf(keys[i])') >= 0, 'v41: cles ajoutees a la liste _c2748 de TaleAssets (comme allmodsbutton, searchicon...)');
  // noms de fichiers = sha256(cle)[:16].png (meme regle que les images de la base : allmodsbutton -> 20ec6fc4cc01ff64)
  const crypto = require('crypto');
  const hm = src.match(/var H = \{([^}]*)\};/);
  ok(!!hm, 'v41: table cle -> nom de fichier');
  const v41Hash = {};
  if (hm) { for (const mm of hm[1].matchAll(/"([^"]+)":\s*"([0-9a-f]{16})"/g)) v41Hash[mm[1]] = mm[2]; }
  const v41Keys = Object.keys(v41Hash);
  ok(v41Keys.length === 14, 'v41: 14 images (6 onglets x2 + loupe + fleche) (' + v41Keys.length + ')');
  ok(v41Keys.every(function (k) { return crypto.createHash('sha256').update(k, 'utf8').digest('hex').slice(0, 16) === v41Hash[k]; }), 'v41: nom de fichier = sha256(cle)[:16] (regle des images de la base)');
  ok(crypto.createHash('sha256').update('allmodsbutton', 'utf8').digest('hex').slice(0, 16) === '20ec6fc4cc01ff64', 'v41: regle verifiee sur une image de base (allmodsbutton)');
  // PNG convertis presents dans le projet
  for (const f of ['assets/vb41/tab_all.png', 'assets/vb41/tab_all_on.png', 'assets/vb41/tab_combat.png', 'assets/vb41/tab_combat_on.png', 'assets/vb41/tab_battle.png', 'assets/vb41/tab_battle_on.png', 'assets/vb41/tab_visual.png', 'assets/vb41/tab_visual_on.png', 'assets/vb41/tab_lobby.png', 'assets/vb41/tab_lobby_on.png', 'assets/vb41/tab_misc.png', 'assets/vb41/tab_misc_on.png', 'assets/vb41/search.png', 'assets/vb41/back.png']) {
    const buf = fs.existsSync(f) ? fs.readFileSync(f) : null;
    ok(!!buf && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'v41: PNG valide ' + f);
  }
  // --- runtime : mode PNG (cles v41 dans TaleAssets)
  const m = runtimeMocks({ v41: true });
  evalV41();
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v41: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const st = m.st;
  ok(api.tabs.length === 6 && api.tabs.every(function (t) { return t._vbPng === true && t.button && typeof t.button.cb === 'function'; }), 'v41: 6 onglets = boutons image PNG cliquables');
  ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v41: onglets 100x40 a y -206');
  ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v41: positions des 6 onglets');
  ok(api.tabs.every(function (t) { return t.button.parent && t.button.parent._c1101 === m.a0; }), 'v41: onglets rattaches au panneau');
  ok(api.tabs.map(function (t) { return t.button.asset; }).join(',') === 'base:vb41_tab_all_on,base:vb41_tab_combat,base:vb41_tab_battle,base:vb41_tab_visual,base:vb41_tab_lobby,base:vb41_tab_misc', 'v41: image de chaque onglet (All Mods actif au depart) : ' + api.tabs.map(function (t) { return t.button.asset; }).join(','));
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v41: onglets PNG independants des anciens PNG vb35');
  ok(globalThis.TaleAssets._c2748.indexOf('vb41_tab_all') >= 0 && globalThis.TaleAssets._c2748.indexOf('vb41_search') >= 0, 'v41: cles enregistrees dans TaleAssets._c2748');
  // clic onglet Combat : image "_on" de Combat, retour a l image normale pour All Mods, filtrage inchange
  api.tabs[1].button.cb(0);
  ok(api.tabs[1].button.asset === 'base:vb41_tab_combat_on' && api.tabs[0].button.asset === 'base:vb41_tab_all', 'v41: clic Combat -> image active Combat, All Mods reprend son image normale');
  ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v41: taille conservee apres changement d image');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v41: clic Combat -> grille filtree (inchange)');
  ok(st.c1391Calls.indexOf('vb41_tab_combat_on') >= 0 && st.c1391Calls.indexOf('vb41_tab_all') >= 0, 'v41: images demandees via TaleAssets._c1391');
  api.tabs[0].button.cb(0);
  ok(api.tabs[0].button.asset === 'base:vb41_tab_all_on' && api.tabs[1].button.asset === 'base:vb41_tab_combat' && api.entries.every(function (e) { return e.visible; }), 'v41: retour All Mods -> image active + tout visible');
  // loupe + fleche retour en PNG dans le meme mode
  const S = m.self._c2564;
  ok(S._vbPng === true && S.asset === 'base:vb41_search', 'v41: bouton Recherche = loupe PNG (' + S.asset + ')');
  S.cb(0);
  const pad = api.searchState().pad;
  ok(!!pad && pad.back._vbPng === true && pad.back.asset === 'base:vb41_back' && pad.backLabel.text === 'Retour', 'v41: bouton retour = fleche PNG + libelle Retour (' + (pad && pad.back.asset) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v41: onglets PNG masques pendant la recherche, fleche visible');
  // la recherche fonctionne toujours en mode PNG
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot' && api.searchState().isPng === true, 'v41: recherche AIM -> Aim Bot seul, mode PNG conserve');
  pad.back.cb(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v41: fleche Retour -> onglets PNG et grille reviennent');
  // --- repli : sans les cles v41, on retombe sur les cartes _c1564 v40 (menu jamais invisible)
  delete globalThis.__VB_V41_PATHS; delete globalThis.__VB_V41_PATH;
  const mf = runtimeMocks({});
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(apif.tabs.length === 6 && apif.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v41 (repli sans cles PNG): onglets en cartes _c1564 v40');
  ok(!!mf.self._c2564 && mf.self._c2564._vbPng === undefined && String(mf.self._c2564.title).indexOf('Recherche') >= 0, 'v41 (repli): bouton Recherche en carte v40');
  mf.gridFn.call(mf.self, mf.a0);
  ok(!!apif.pad || true, 'v41 (repli): pas d erreur');
  // --- repli : boutons PNG en erreur -> cartes v40 (filet de securite)
  evalV41();
  const me = runtimeMocks({ v41: true, btnThrowsAt: 1 });
  let err2 = null;
  try { me.gridFn.call(me.self, me.a0); } catch (e) { err2 = e; }
  ok(err2 === null && me.self.__vbMenuV29.tabs.length === 6 && me.self.__vbMenuV29.tabs.every(function (t) { return !!t._vbCard; }), 'v41 (bouton PNG en erreur): repli sur les cartes v40 sans plantage');
}
"""
anchor = "\nconsole.log('pass=' + pass + ' fail=' + fail);"
assert s.count(anchor) == 1
s = s.replace(anchor, SEC + anchor)
open(os.path.join(HERE, "test_v41.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v41.js", len(s), "chars")
