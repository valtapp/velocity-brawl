#!/usr/bin/env python3
# Genere test_v38.js : copie de test_v37.js adaptee aux onglets v38 (cartes _c1564 rattachees au panneau,
# titre colore + icone) + nouvelle section 9 (visuel visible par onglet). Repli images vb35 puis anciens onglets.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v37.js"), "r", encoding="utf-8").read().replace("\r\n", "\n")

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:100])
    s = s.replace(a, b)

# --- en-tete ---
old_head = s[:s.index("const fs = require('fs');")]
new_head = """// Tests v38 (base v37) : onglets categories colores en cartes (widget _c1564 des cartes de la grille, rattache au
// panneau, titre colore + icone) car les images PNG des onglets (widget image _c1390 du bouton _c1561) ne
// s affichaient pas : bouton cliquable mais rien de dessine. Repli : onglets colores en image (vb35), puis anciens
// onglets v30 (allmodsbutton...).
// Tout le reste de la v37 conserve : moteur d'esquive v37, cerveau Auto Move v29, cartes, perf v34.
// Usage : node test_v38.js <libflint_v38.js>
"""
s = new_head + s[len(old_head):]

# --- versions acceptees ---
rep("v3[67]", "v3[78]", s.count("v3[67]"))
rep("/\\/\\/ ===== Velocity Brawl v37 : moteur de dodge/", "/\\/\\/ ===== Velocity Brawl v3[78] : moteur de dodge/")

# --- section 0 : controles statiques des onglets cartes ---
rep("""  ok(grid0.indexOf('tab.button._c1563(assetPath || TaleAssets._c1391(assetKey), tab.w || 60, tab.h || 25)') >= 0, 'v36: selectCategory utilise le chemin direct pour les onglets colores');""",
    """  ok(grid0.indexOf('tab.button._c1563(assetPath || TaleAssets._c1391(assetKey), tab.w || 60, tab.h || 25)') >= 0, 'v36: selectCategory utilise le chemin direct pour les onglets colores');
  ok(grid0.indexOf('new _c1564({\\n          "_c1101": a0\\n        }, 0, 0, vb38TabDefs[i][2] + " " + catName, "", 0, function()') >= 0, 'v38: onglets en cartes _c1564 rattachees au panneau (_c1101: a0)');
  ok(grid0.indexOf('const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;') >= 0 && grid0.indexOf('card._c1090(VB38_TAB_SCALE, VB38_TAB_SCALE)') >= 0 && grid0.indexOf('card._c1059(posX, VB38_TAB_Y)') >= 0, 'v38: cartes onglets positionnees et dimensionnees');
  ok(grid0.indexOf('const VB38_TAB_ACTIVE =') >= 0 && grid0.indexOf('card.title._c1084(colOff)') >= 0 && grid0.indexOf('tab._vbCard.title._c1084(isOn ? VB38_TAB_ACTIVE : tab._vbColor)') >= 0, 'v38: titre colore par categorie + vert actif');
  ok(grid0.indexOf('"_vbCard": card') >= 0 && grid0.indexOf('if (tab._vbCard) {') >= 0, 'v38: selectCategory gere les onglets cartes');
  ok(grid0.indexOf('["All Mods", -336, "\u221e",') >= 0 && grid0.indexOf('["Misc", 184, "\u25bc",') >= 0, 'v38: 6 definitions d onglets (categorie, x, icone, couleur)');""")

# --- runtimeMocks : cartes avec titre-objet colore + option tabCardsThrow ---
rep("  const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };",
    "  const st = { thrown: null, tabsAssets: [], c1391Calls: [], legacyCalls: [], cards: [], tabColors: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };")
rep("""  globalThis._c1564 = function Card(parent, x, y, title, desc, icon, cb) {
    this.parent = parent; this.title = title; this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;""",
    """  globalThis._c1564 = function Card(parent, x, y, title, desc, icon, cb) {
    if (opts.tabCardsThrow && parent && parent._c1101 !== undefined && desc === '') throw new Error('carte onglet en erreur');
    this.parent = parent; this.title = new String(title); this.desc = desc; this.onClick = cb; this.state = 'disabled'; this.x = x; this.y = y;
    this.title._c1084 = function (c) { this.color = c; st.tabColors.push(c); };
    this.title._c1059 = function (x, y) { this.x = x; this.y = y; };""")
rep("  ok(m.st.cards.filter(function (c) { return c.title === 'Auto Dodge'; }).length === 1, 'v36 (repli): carte Auto Dodge presente');",
    "  ok(m.st.cards.filter(function (c) { return String(c.title) === 'Auto Dodge'; }).length === 1, 'v38 (repli): carte Auto Dodge presente');")

# --- 3a : onglets cartes sans images + repli anciens onglets si les cartes echouent ---
a0 = s.index("  // v36 avec images absentes : pas d erreur, repli anciens onglets")
a1 = s.index("  ok(globalThis.__VB_AUTODODGE === true && globalThis.__VB_AUTOMOVE === false, 'v36: etats intacts apres filtrage');\n}")
a1 += len("  ok(globalThis.__VB_AUTODODGE === true && globalThis.__VB_AUTOMOVE === false, 'v36: etats intacts apres filtrage');\n}")
s = s[:a0] + """  // v38 avec images absentes : onglets en cartes (visibles sans aucune image)
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v38 (sans images): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(!!api && api.entries.length === 7 && api.tabs.length === 6, 'v38 (sans images): 7 cartes + 6 onglets cartes');
  ok(api.tabs.every(function (t) { return !!t._vbCard && t.button === t._vbCard; }), 'v38 (sans images): onglets = cartes _c1564');
  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v38: ordre des 6 onglets');
  ok(st.c1391Calls.every(function (k) { return !/vb35/.test(k); }), 'v38: TaleAssets n est jamais appele avec une cle vb35 (' + st.c1391Calls.join(',') + ')');
  ok(m.st.cards.filter(function (c) { return String(c.title) === 'Auto Dodge'; }).length === 1, 'v38: carte Auto Dodge presente');
  const card = function (n) { return api.entries.filter(function (e) { return e.title === n; })[0]._c2602; };
  card('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === false && card('Auto Dodge').state === 'disabled' && m.self.opened === 0, 'v38: Auto Dodge clic simple -> eteint, aucune page');
  card('Auto Dodge').onClick(0);
  ok(globalThis.__VB_AUTODODGE === true && card('Auto Dodge').state === 'enabled', 'v38: Auto Dodge second clic -> actif');
  api.tabs[2].button.onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v38: onglet Battle filtre la grille');
  api.tabs[0].button.onClick(0);
  ok(api.entries.every(function (e) { return e.visible; }), 'v38: All Mods remontre tout');
  ok(globalThis.__VB_AUTODODGE === true && globalThis.__VB_AUTOMOVE === false, 'v38: etats intacts apres filtrage');
  // cartes onglets en erreur + images absentes -> repli anciens onglets v30 (allmodsbutton...)
  const mf = runtimeMocks({ existFiles: [], tabCardsThrow: true });
  mf.gridFn.call(mf.self, mf.a0);
  const apif = mf.self.__vbMenuV29;
  ok(!!apif && apif.entries.length === 7 && apif.tabs.length === 6, 'v38 (cartes onglet en erreur, sans images): 7 cartes + 6 onglets de repli');
  ok(apif.tabs.map(function (t) { return t._c1562; }).join(',') === 'allmodsbutton,combatbutton,battlebutton,visualbutton,lobbybutton,miscbutton', 'v38 (repli): anciens onglets v30 (allmodsbutton...)');
  ok(apif.tabs.every(function (t) { return t.button.w === 60 && t.button.h === 25 && t.button.y === -205; }), 'v38 (repli): onglets 60x25 a la position v30');
  ok(apif.tabs[0].button.asset === 'base:allmodsbuttonenabled', 'v38 (repli): All Mods en surbrillance (' + apif.tabs[0].button.asset + ')');
  apif.tabs[1].button.cb(0);
  ok(apif.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot' && apif.tabs[1].button.asset === 'base:combatbuttonenabled' && apif.tabs[0].button.asset === 'base:allmodsbutton', 'v38 (repli): onglet Combat filtre et surbrillance');
  apif.tabs[0].button.cb(0);
  ok(apif.entries.length === 7 && apif.entries.every(function (e) { return e.visible; }), 'v38 (repli): All Mods remontre tout');
}""" + s[a1:]

# --- 3b : images presentes + cartes en erreur -> onglets colores en image (repli) ---
rep("""// --- 3b. images presentes : onglets colores en chemin direct ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist });""",
    """// --- 3b. images presentes + cartes onglets en erreur -> onglets colores en image (repli) ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, tabCardsThrow: true });""")

# --- 3c : base dynamique + langue _ru (repli image, puis cartes) ---
rep("  const m = runtimeMocks({ existFiles: exist, c265Base: base, langSuffix: '_ru' });",
    "  const m = runtimeMocks({ existFiles: exist, c265Base: base, langSuffix: '_ru', tabCardsThrow: true });")
rep("  const m2 = runtimeMocks({ existFiles: [], langSuffix: '_ru' });",
    "  const m2 = runtimeMocks({ existFiles: [], langSuffix: '_ru', tabCardsThrow: true });")
rep("""  ok(m2.self.__vbMenuV29.tabs.length === 6 && m2.self.__vbMenuV29.tabs[0].button.asset === 'base:allmodsbuttonenabled_ru', 'v36: repli _ru -> anciens onglets avec suffixe de langue (' + (m2.self.__vbMenuV29 && m2.self.__vbMenuV29.tabs[0] ? m2.self.__vbMenuV29.tabs[0].button.asset : '?') + ')');
}""",
    """  ok(m2.self.__vbMenuV29.tabs.length === 6 && m2.self.__vbMenuV29.tabs[0].button.asset === 'base:allmodsbuttonenabled_ru', 'v36: repli _ru -> anciens onglets avec suffixe de langue (' + (m2.self.__vbMenuV29 && m2.self.__vbMenuV29.tabs[0] ? m2.self.__vbMenuV29.tabs[0].button.asset : '?') + ')');
  // onglets cartes : aucun suffixe de langue
  const m3 = runtimeMocks({ existFiles: [], c265Base: base, langSuffix: '_ru' });
  m3.gridFn.call(m3.self, m3.a0);
  ok(m3.self.__vbMenuV29.tabs.length === 6 && !!m3.self.__vbMenuV29.tabs[0]._vbCard && m3.self.__vbMenuV29.tabs[0].w === 0.46, 'v38: langue _ru -> onglets cartes (sans suffixe de langue)');
}""")

# --- 3d : onglet image en erreur -> repli anciens onglets, grille sans plantage ---
rep("""// --- 3d. un onglet colore leve une erreur au 3e widget -> pas de plantage, grille sans onglets ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, btnThrowsAt: 3 });""",
    """// --- 3d. cartes onglets en erreur + onglet image en erreur au 3e widget -> repli anciens onglets, pas de plantage ---
{
  const base = '/data/user/0/com.supercell.brawlstars';
  const exist = VB35_FILES.map(function (f) { return base + '/save/taleFiles/vb35/' + f + '.png'; });
  const m = runtimeMocks({ existFiles: exist, btnThrowsAt: 3, tabCardsThrow: true });""")
rep("""  ok(err === null, 'v36 (widget en erreur): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(!!api && api.entries.length === 7 && api.tabs.length === 0, 'v36 (widget en erreur): cartes presentes, aucun onglet (pas de double barre)');""",
    """  ok(err === null, 'v38 (widget image en erreur): la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  ok(!!api && api.entries.length === 7 && api.tabs.length === 6 && api.tabs.every(function (t) { return t._c1562 && !t._vbCard; }), 'v38 (widget image en erreur): repli anciens onglets, pas de double barre (' + (api && api.tabs.length) + ')');""")

# --- 3e : tout echoue -> grille sans onglets ---
rep("  const m = runtimeMocks({ existFiles: [], taleThrows: true });",
    "  const m = runtimeMocks({ existFiles: [], taleThrows: true, tabCardsThrow: true });")
rep("  ok(err === null, 'v36 (repli impossible): la grille s ouvre sans erreur (' + (err && err.message) + ')');",
    "  ok(err === null, 'v38 (repli impossible): la grille s ouvre sans erreur (' + (err && err.message) + ')');")
rep("  ok(m.self.__vbMenuV29.entries.length === 7 && m.self.__vbMenuV29.tabs.length === 0, 'v36 (repli impossible): cartes presentes, grille sans onglets');",
    "  ok(m.self.__vbMenuV29.entries.length === 7 && m.self.__vbMenuV29.tabs.length === 0, 'v38 (repli impossible): cartes presentes, grille sans onglets');")

# --- section 4 : runOpen renvoie a0 + parcours reels adaptes ---
rep("    self._c2589 = function (a0) { openLog.gridCalls++; return m.gridFn.call(self, a0); };",
    "    self._c2589 = function (a0) { openLog.gridCalls++; openLog.gridA0 = a0; return m.gridFn.call(self, a0); };");
rep("    return { self: self, api: api, log: openLog, st: m.st };",
    "    return { self: self, api: api, log: openLog, st: m.st, a0: openLog.gridA0 };")
rep("""  const A = runOpen({ exist: true }, 'images presentes');
  ok(A.api.tabs.length === 6 && A.api.tabs[0]._c1562 === null && /save\\/taleFiles\\/vb35\\/tab_allenabled\\.png$/.test(A.api.tabs[0].button.asset), 'ouverture (images presentes): 6 onglets colores en image directe');
  A.api.tabs[2].button.cb(0);""",
    """  const A = runOpen({ exist: true }, 'images presentes');
  ok(A.api.tabs.length === 6 && A.api.tabs.every(function (t) { return !!t._vbCard && t._vbCard.parent._c1101 === A.a0 && t._vbCard.y === -206 && t._vbCard.scales[0][0] === 0.46; }), 'ouverture (images presentes): 6 onglets cartes rattaches au panneau');
  A.api.tabs[2].button.onClick(0);""")
rep("""  const B = runOpen({ exist: false }, 'images absentes');
  ok(B.api.tabs.length === 6 && B.api.tabs[0]._c1562 === 'allmodsbutton' && B.api.tabs[0].button.asset === 'base:allmodsbuttonenabled', 'ouverture (images absentes): repli sur les onglets v30/v34');
  B.api.tabs[1].button.cb(0);""",
    """  const B = runOpen({ exist: false }, 'images absentes');
  ok(B.api.tabs.length === 6 && B.api.tabs.every(function (t) { return !!t._vbCard && t._vbCard.parent._c1101 === B.a0; }), 'ouverture (images absentes): onglets cartes (visibles sans image)');
  B.api.tabs[1].button.onClick(0);""")
rep("""  const C = runOpen({ exist: true, mocks: { btnThrowsAt: 2 } }, 'widget en erreur');
  ok(C.api.entries.length === 7 && C.api.tabs.length === 0 && C.st.cards.length >= 5, 'ouverture (widget en erreur): menu ouvert avec les cartes, sans onglets');""",
    """  const C = runOpen({ exist: true, mocks: { tabCardsThrow: true, btnThrowsAt: 1, taleThrows: true } }, 'widget en erreur');
  ok(C.api.entries.length === 7 && C.api.tabs.length === 0 && C.st.cards.length >= 5, 'ouverture (widget en erreur): menu ouvert avec les cartes, sans onglets');""")

# --- section 7b / 7c : forcer le repli image pour tester l extraction et le chemin direct ---
rep("    const m = runtimeMocks({ existFiles: [] }); // File.exists() du faux Frida repond false",
    "    const m = runtimeMocks({ existFiles: [], tabCardsThrow: true }); // File.exists() du faux Frida repond false")
rep("""    const m = runtimeMocks({ existFiles: [] });
    const m4 = javaMock();""",
    """    const m = runtimeMocks({ existFiles: [], tabCardsThrow: true });
    const m4 = javaMock();""")

# --- section 9 : visuel visible par onglet ---
SECTION9 = r'''
// ---------- 9. v38 : chaque onglet a un visuel visible rattache au panneau ----------
{
  const m = runtimeMocks({ existFiles: [] });
  m.gridFn.call(m.self, m.a0);
  const api = m.self.__vbMenuV29;
  const DEFS = [
    ['All Mods', -336, 0xFF7CFF4D], ['Combat', -232, 0xFF5CC8FF], ['Battle', -128, 0xFFFF5C5C],
    ['Visual', -24, 0xFF5C9BFF], ['Lobby', 80, 0xFFC98BFF], ['Misc', 184, 0xFFFFB24D]
  ];
  const ACTIVE = 0xFF00FF00;
  ok(api.tabs.length === 6, 'v38: 6 onglets');
  const seenColors = [];
  for (let i = 0; i < DEFS.length; i++) {
    const t = api.tabs[i], c = t._vbCard;
    const p = DEFS[i];
    ok(!!c && c === t.button && t._c1081 === p[0], 'v38: onglet ' + p[0] + ' = carte _c1564 rattachee');
    ok(!!c && !!c.parent && c.parent._c1101 === m.a0 && c.parent._c1099 === undefined, 'v38: onglet ' + p[0] + ' ajoute au panneau (parent _c1101 = panneau, pas la grille defilante)');
    ok(!!c && !!c.ptr && typeof c.ptr.add === 'function' && typeof c.ptr.add(8).writeU8 === 'function', 'v38: onglet ' + p[0] + ' widget natif present (ptr + drapeau de visibilite)');
    ok(!!c && c.scales.length === 1 && c.scales[0][0] === 0.46 && c.scales[0][1] === 0.46, 'v38: onglet ' + p[0] + ' echelle non nulle 0.46 (' + JSON.stringify(c.scales) + ')');
    ok(!!c && c.x === p[1] && c.y === -206, 'v38: onglet ' + p[0] + ' positionne (' + (c && c.x) + ', ' + (c && c.y) + ')');
    ok(!!c && typeof String(c.title) === 'string' && String(c.title).indexOf(p[0]) >= 0 && /^[^\x00-\x7F] /.test(String(c.title)), 'v38: onglet ' + p[0] + ' titre non vide avec icone + libelle (' + String(c.title) + ')');
    const col = c.title.color >>> 0;
    ok((col >>> 24) === 0xFF, 'v38: onglet ' + p[0] + ' couleur de titre opaque (alpha 0xFF) : 0x' + col.toString(16));
    ok(typeof c.onClick === 'function', 'v38: onglet ' + p[0] + ' clic branche');
    ok((i === 0 ? col === ACTIVE : col === (p[2] >>> 0)), 'v38: onglet ' + p[0] + ' couleur ' + (i === 0 ? 'verte active' : 'de sa categorie'));
    seenColors.push(col);
  }
  ok(new Set(seenColors.slice(1)).size === 5, 'v38: les 5 categories ont 5 couleurs distinctes');
  // clic sur Combat : surbrillance verte + filtrage
  api.tabs[1].button.onClick(0);
  ok((api.tabs[1]._vbCard.title.color >>> 0) === ACTIVE && (api.tabs[0]._vbCard.title.color >>> 0) === (DEFS[0][2] >>> 0) && (api.tabs[2]._vbCard.title.color >>> 0) === (DEFS[2][2] >>> 0), 'v38: clic Combat -> titre vert, All Mods reprend sa couleur');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v38: clic Combat -> grille filtree');
  api.tabs[0].button.onClick(0);
  ok((api.tabs[0]._vbCard.title.color >>> 0) === ACTIVE && (api.tabs[1]._vbCard.title.color >>> 0) === (DEFS[1][2] >>> 0) && api.entries.every(function (e) { return e.visible; }), 'v38: retour All Mods -> vert actif, tout visible');
  ok(m.st.tabColors.length >= 6, 'v38: couleurs de titres appliquees (' + m.st.tabColors.length + ')');
  ok(api.tabs.every(function (t) { return t._c1562 === null; }), 'v38: onglets cartes independants des PNG vb35');
}

'''
anchor = "console.log('pass=' + pass + ' fail=' + fail);"
assert s.count(anchor) == 1
s = s.replace(anchor, SECTION9 + anchor)
open(os.path.join(HERE, "test_v38.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK test_v38.js", len(s))
