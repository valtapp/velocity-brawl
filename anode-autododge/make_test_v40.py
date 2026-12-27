#!/usr/bin/env python3
# Genere test_v40.js a partir de test_v39.js (une seule fois) : memes tests v39 + section 11 (recherche visible v40).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v39.js"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# en-tete + versions acceptees
rep("// Tests v39 (base v38) : aimbot ameliore (work_aimbot/aim_v26.js) integre dans le moteur, tout le reste de la v38",
    "// Tests v40 (base v39) : recherche visible (bouton loupe en carte, pave de lettres, champ du jeu, etiquette, filtre")
rep("// Usage : node test_v39.js <libflint_v39.js>", "// Usage : node test_v40.js <build/libflint_v40.js>")
s = s.replace("v3[789]", "v(?:3[789]|40)")

# mocks : _c1082 (texte colore), visibilite enregistree sur cartes / champ / scroll
rep("tabColors: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };",
    "tabColors: [], labels: [], fields: [], scrolls: [], btnThrowsAt: opts.btnThrowsAt || 0, btnCount: 0 };")
rep("  globalThis._c1119 = function Scroll(w, h, n) { this.ptr = { add: function () { return { writeU8: function () {} }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; };",
    "  globalThis._c1119 = function Scroll(w, h, n) { const self = this; this.vis = 1; this.ptr = { add: function () { return { writeU8: function (v) { self.vis = v; } }; }, isNull: function () { return false; } }; this._c1453 = function () {}; this._c1059 = function (x, y) { this.x = x; this.y = y; }; this._c1121 = function () {}; st.scrolls.push(this); };")
rep("  globalThis._c1560 = function SearchBar(parent, x, y, ph, size, a, cb) { this.ptr = { add: function () { return { writeU8: function () {} }; } }; this._c1319 = function () {}; };",
    "  globalThis._c1560 = function SearchBar(parent, x, y, ph, size, a, cb) { const self = this; this.vis = 1; this.cb = cb; this.x = x; this.y = y; this.closed = 0; this.ptr = { add: function () { return { writeU8: function (v) { self.vis = v; } }; } }; this._c1319 = function () { self.closed++; }; st.fields.push(this); };\n"
    "  globalThis._c1082 = function Label(parent, x, y, text, scale) { this.parent = parent; this.x = x; this.y = y; this.text = text; this.scale = scale; this.color = 0xFFFFFFFF; this._c1084 = function (c) { this.color = c >>> 0; }; this._c1086 = function (t) { this.text = String(t); }; st.labels.push(this); };")
rep("    this.title._c1084 = function (c) { this.color = c; st.tabColors.push(c); };\n    this.title._c1059 = function (x, y) { this.x = x; this.y = y; };\n    this.id = ++cardSeq; this.scales = [];\n    this.ptr = { add: function () { return { writeU8: function () {} }; } };",
    "    this.title._c1084 = function (c) { this.color = c; st.tabColors.push(c); };\n    this.title._c1086 = function (t) { this.text = String(t); };\n    this.title._c1059 = function (x, y) { this.x = x; this.y = y; };\n    this.id = ++cardSeq; this.scales = [];\n    const selfCard = this; this.vis = 1;\n    this.ptr = { add: function () { return { writeU8: function (v) { selfCard.vis = v; } }; } };")

# section 10 : en-tetes v40
rep("  ok(/\\/\\/ ===== Velocity Brawl v39 : moteur de dodge/.test(src), 'v39: en-tete moteur v39');",
    "  ok(/\\/\\/ ===== Velocity Brawl v40 : moteur de dodge/.test(src), 'v40: en-tete moteur v40');")
rep("  ok(src.indexOf(\"// ===== Velocity Brawl v39 : moteur d'esquive fige sur la fusion Anode + Velocity =====\") >= 0, 'v39: en-tete moteur d esquive fige v39');",
    "  ok(src.indexOf(\"// ===== Velocity Brawl v40 : moteur d'esquive fige sur la fusion Anode + Velocity =====\") >= 0, 'v40: en-tete moteur d esquive fige v40');")

# section 11 : recherche visible + en-tete + bouton retour
SEC = r"""
// ---------- 11. v40 : recherche visible (loupe, pave, champ du jeu, etiquette, filtre combine) + en-tete ----------
{
  ok(src.indexOf('self._c2564 = new _c1564(') >= 0 && src.indexOf('TaleAssets._c1391("searchicon")') < 0, 'v40: bouton loupe = carte _c1564 (plus de PNG searchicon)');
  ok(src.indexOf('const VB40_SEARCH_SCALE = 0.42;') >= 0 && src.indexOf('const VB40_KEY_SCALE = 0.42;') >= 0, 'v40: constantes de taille loupe / pave');
  const m = runtimeMocks({});
  const st = m.st;
  let err = null;
  try { m.gridFn.call(m.self, m.a0); } catch (e) { err = e; }
  ok(err === null, 'v40: la grille s ouvre sans erreur (' + (err && err.message) + ')');
  const api = m.self.__vbMenuV29;
  const S = m.self._c2564;
  ok(!!S && typeof S.onClick === 'function', 'v40: bouton Rechercher present et cliquable');
  ok(S.parent && S.parent._c1101 === m.a0, 'v40: bouton Rechercher rattache au panneau');
  ok(S.scales.length === 1 && S.scales[0][0] > 0 && S.scales[0][1] > 0, 'v40: bouton Rechercher echelle non nulle');
  ok(S.x === 300 && S.y === -206, 'v40: bouton Rechercher a cote des onglets (300, -206)');
  ok(String(S.title).indexOf('Recherche') >= 0 && String(S.title).indexOf('⌕') === 0, 'v40: bouton Rechercher -> libelle + icone loupe (' + String(S.title) + ')');
  ok((S.title.color >>> 0) === 0xFF5CC8FF, 'v40: bouton Rechercher -> couleur opaque bleu clair');
  ok(st.labels.length === 1 && st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('7 mods') >= 0, 'v40: en-tete titre + nombre de mods (' + st.labels[0].text + ')');
  ok(st.labels[0].scale > 0 && (st.labels[0].color >>> 0) === 0xFFFFE14D, 'v40: en-tete visible (echelle > 0, couleur or)');
  ok(st.scrolls.length === 1 && st.scrolls[0].vis === 1, 'v40: grille visible au depart');
  // --- ouvrir la recherche : pave + champ + onglets masques + grille masquee
  S.onClick(0);
  let s = api.searchState();
  ok(s.mode === 'edit' && !!s.pad, 'v40: clic Rechercher -> pave de saisie ouvert');
  const pad = s.pad;
  ok(pad.keys.length === 29, 'v40: pave -> 26 lettres + Retour arriere + Effacer + OK (' + pad.keys.length + ')');
  const key = function (t) { return pad.keys.filter(function (k) { return String(k.title) === t; })[0]; };
  ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').every(function (L) { return !!key(L); }), 'v40: pave -> 26 touches A-Z');
  ok(!!key('⌫') && !!key('Effacer') && !!key('OK'), 'v40: pave -> touches ⌫, Effacer, OK');
  ok(pad.keys.every(function (k) { return k.scales.length === 1 && k.scales[0][0] > 0 && k.parent && k.parent._c1101 === m.a0; }), 'v40: touches rattachees au panneau, echelle non nulle');
  ok(pad.keys.every(function (k) { return k.vis === 1; }), 'v40: touches visibles quand le pave est ouvert');
  ok(!!pad.back && String(pad.back.title).indexOf('←') === 0 && pad.back.vis === 1, 'v40: bouton retour avec fleche visible (' + (pad.back && String(pad.back.title)) + ')');
  ok(!!pad.field && pad.field.vis === 1 && typeof pad.field.cb === 'function', 'v40: champ de saisie du jeu affiche (vraie saisie clavier)');
  ok(pad.label && pad.label.text.indexOf('...') >= 0 && pad.label.scale > 0, 'v40: etiquette de recherche affichee a vide (' + (pad.label && pad.label.text) + ')');
  ok(api.tabs.every(function (t) { return t.button.vis === 0; }), 'v40: onglets masques pendant la saisie');
  ok(st.scrolls[0].vis === 0, 'v40: grille masquee pendant la saisie (le pave prend la place)');
  ok(st.labels[0].text === '', 'v40: en-tete masque pendant la saisie (place au pave)');
  // --- taper A I M avec le pave
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0);
  s = api.searchState();
  ok(s.query === 'AIM', 'v40: lettres tapees -> texte cherche = AIM (' + s.query + ')');
  ok(pad.label.text.indexOf('AIM') >= 0 && pad.label.text.indexOf('1 mod') >= 0, 'v40: etiquette -> texte cherche visible + 1 mod (' + pad.label.text + ')');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: filtre en direct -> Aim Bot seul');
  // --- OK : applique la recherche
  key('OK').onClick(0);
  s = api.searchState();
  ok(s.mode === 'active' && pad.keys.every(function (k) { return k.vis === 0; }) && pad.field.vis === 0, 'v40: OK -> pave referme, filtre applique');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: grille filtree -> Aim Bot');
  ok(st.scrolls[0].vis === 1 && api.tabs.every(function (t) { return t.button.vis === 0; }), 'v40: grille remontree, onglets masques en recherche active');
  ok(String(S.title) === '⌕ Recherche' && (S.title.color >>> 0) === 0xFF7CFF4D, 'v40: bouton Rechercher vert en recherche active');
  ok(pad.label.text.indexOf('AIM') >= 0 && pad.label.text.indexOf('1 mod') >= 0 && pad.label.vis !== 0, 'v40: etiquette en recherche active (' + pad.label.text + ')');
  ok(st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('1 mod') >= 0, 'v40: en-tete -> 1 mod affiche (' + st.labels[0].text + ')');
  // --- re-clic Rechercher : rouvre le pave avec la requete ; Retour arriere ; Effacer
  S.onClick(0);
  ok(api.searchState().mode === 'edit' && api.searchState().query === 'AIM', 'v40: re-clic Rechercher en mode actif -> pave rouvert avec la requete');
  key('⌫').onClick(0);
  ok(api.searchState().query === 'AI', 'v40: Retour arriere -> AI (' + api.searchState().query + ')');
  ok(api.entries.every(function (e) { return !e.visible || e.title === 'Aim Bot'; }), 'v40: "AI" -> Aim Bot toujours seul');
  key('Effacer').onClick(0);
  ok(api.searchState().query === '' && pad.label.text.indexOf('...') >= 0, 'v40: Effacer -> texte cherche vide');
  ok(api.entries.every(function (e) { return e.visible; }), 'v40: texte vide -> toute la categorie visible');
  // --- OK avec texte vide -> quitte la recherche
  key('OK').onClick(0);
  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && pad.keys.every(function (k) { return k.vis === 0; }), 'v40: OK a vide -> retour a la grille + onglets');
  ok(st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('7 mods') >= 0, 'v40: en-tete -> 7 mods (' + st.labels[0].text + ')');
  ok((S.title.color >>> 0) === 0xFF5CC8FF, 'v40: bouton Rechercher redevient bleu');
  // --- combinaison categorie + recherche : onglet Combat puis "AIM"
  api.tabs[1].button.onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: onglet Combat -> X-Ray, Aim Bot');
  S.onClick(0);
  key('A').onClick(0); key('I').onClick(0); key('M').onClick(0);
  ok(pad.label.text.indexOf('1 mod') >= 0, 'v40: Combat + AIM -> compteur 1 mod pendant la saisie (' + pad.label.text + ')');
  key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Aim Bot', 'v40: Combat + "AIM" -> Aim Bot seul');
  ok(api.searchState().headerText.indexOf('1 mod') >= 0, 'v40: en-tete -> 1 mod avec Combat + AIM');
  // --- Effacer pendant la recherche combinée : garde la categorie Combat
  S.onClick(0); key('Effacer').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: Effacer garde la categorie Combat -> X-Ray, Aim Bot');
  // --- Bouton retour (fleche) : quitte la recherche, remet onglets + grille, garde la categorie
  key('M').onClick(0);
  pad.back.onClick(0);
  ok(api.searchState().mode === 'off' && api.searchState().query === '' && api.tabs.every(function (t) { return t.button.vis === 1; }), 'v40: Retour -> recherche fermee, onglets visibles');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'X-Ray,Aim Bot', 'v40: Retour -> categorie Combat conservee');
  ok(pad.keys.every(function (k) { return k.vis === 0; }) && pad.back.vis === 0 && pad.field.vis === 0 && pad.field.closed >= 1, 'v40: Retour -> pave et champ masques');
  ok(st.scrolls[0].vis === 1 && (S.title.color >>> 0) === 0xFF5CC8FF && String(S.title) === '⌕ Recherche', 'v40: Retour -> grille visible, bouton Rechercher bleu');
  ok(st.labels[0].text.indexOf('Velocity Brawl') >= 0 && st.labels[0].text.indexOf('2 mods') >= 0, 'v40: Retour -> en-tete 2 mods (categorie Combat conservee) (' + st.labels[0].text + ')');
  api.tabs[0].button.onClick(0);
  // --- recherche multi-mods : "AUTO" -> Auto Dodge, Auto Move
  S.onClick(0);
  key('A').onClick(0); key('U').onClick(0); key('T').onClick(0); key('O').onClick(0); key('OK').onClick(0);
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v40: "AUTO" -> Auto Dodge, Auto Move');
  ok(api.searchState().labelText.indexOf('2 mods') >= 0 && api.searchState().headerText.indexOf('2 mods') >= 0, 'v40: etiquette et en-tete -> 2 mods (' + api.searchState().labelText + ')');
  ok(pad.back.onClick && pad.back.vis === 1, 'v40: bouton retour visible en recherche active');
  pad.back.onClick(0);
  // --- vraie saisie clavier (champ du jeu) : filtre en direct
  S.onClick(0);
  pad.field.cb('font');
  ok(api.searchState().query === 'font' && api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Font', 'v40: saisie clavier du jeu -> filtre Font');
  ok(pad.label.text.indexOf('font') >= 0, 'v40: texte saisi au clavier affiche dans l etiquette (' + pad.label.text + ')');
  pad.field.cb('');
  ok(api.entries.every(function (e) { return e.visible; }) && api.searchState().mode === 'edit', 'v40: champ vide -> toute la liste, pave toujours ouvert');
  pad.field.cb('dodge');
  key('OK').onClick(0);
  ok(api.searchState().mode === 'active' && api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge', 'v40: saisie clavier "dodge" + OK -> Auto Dodge');
  ok(pad.field.vis === 0, 'v40: champ du jeu masque en recherche active');
  pad.back.onClick(0);
  // --- API applySearch : combine aussi avec la categorie active
  api.tabs[2].button.onClick(0);
  api.applySearch('dodge');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge', 'v40: applySearch + categorie Battle -> Auto Dodge');
  api.applySearch('');
  ok(api.entries.filter(function (e) { return e.visible; }).map(function (e) { return e.title; }).join(',') === 'Auto Dodge,Auto Move', 'v40: applySearch vide -> categorie Battle seule');
  api.tabs[0].button.onClick(0);
  ok(api.entries.every(function (e) { return e.visible; }) && st.labels[0].text.indexOf('7 mods') >= 0, 'v40: All Mods -> tout visible + en-tete 7 mods');
  // --- recherche inconnue : 0 mod, pas d erreur
  S.onClick(0);
  key('Z').onClick(0); key('Z').onClick(0); key('OK').onClick(0);
  ok(api.searchState().mode === 'active' && api.entries.every(function (e) { return !e.visible; }) && pad.label.text.indexOf('0 mod') >= 0, 'v40: recherche sans resultat -> 0 mod (' + pad.label.text + ')');
  pad.back.onClick(0);
  ok(api.entries.every(function (e) { return e.visible; }), 'v40: Retour -> tout revient');
  // --- aucune reference interdite
  ok(src.indexOf('__VB_FARM') < 0 && src.indexOf('vb_farm') < 0, 'v40: aucune reference Auto Farm');
}
"""
anchor = "\nconsole.log('pass=' + pass + ' fail=' + fail);"
assert s.count(anchor) == 1
s = s.replace(anchor, SEC + anchor)
open(os.path.join(HERE, "test_v40.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v40.js", len(s), "chars")
