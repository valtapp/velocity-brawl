#!/usr/bin/env python3
# Genere test_v46.js a partir de test_v45.js (une seule fois) :
#  - versions acceptees : v4[0-6]
#  - mock Label : ajoute ptr / vis (les libelles d onglets sont masques avec les onglets pendant la recherche)
#  - section 11/12 : tailles et positions v46 (onglets 46x18 a y -208, x = -360..140, libelle texte sous chaque
#    onglet, loupe 17x18 a (348, -206), libelle Recherche .34 a (278, -206), fleche 17x18 a (-390, -206),
#    libelle Retour .34 a (-344, -206), en-tete a y -170), ligne de diagnostic a l ecran retiree
#    (helper __VB_V46_DIAGSTR conserve et teste).
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v45.js"), "r", encoding="utf-8").read()


def rep(a, b, n=1):
    global s
    if s.count(a) != n:
        a = a.replace("V45", "V46").replace("v45", "v46").replace("VB45", "VB46")
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:110])
    s = s.replace(a, b)


# ---------- en-tete + versions ----------
rep("// Tests v45 (base v45) : les PNG de Valt remplacent les images de BASE (allmodsbutton / ... / searchicon /\n// backbutton) : Java absent du moteur JS -> PNG integres en base64 dans le script et ecrits par FsUtil\n// (sans Java) dans save/taleFiles avant les onglets, ligne de diagnostic a l'ecran (VB45 ...), repli cartes v40",
    "// Tests v46 (base v45) : PNG de Valt en base64 ecrits par FsUtil (sans Java) + retouche visuelle v46 : onglets\n// 46x18 espaces de 100 (x = -360..140, y = -208) pour tenir cote a cote, libelle texte sous chaque onglet,\n// loupe 17x18 + libelle Recherche .34, fleche retour 17x18 + libelle Retour .34, en-tete y -170, plus de ligne\n// de diagnostic a l ecran, repli cartes v40")
s = s.replace("4[0-5]", "4[0-6]")
s = s.replace("// Usage : node test_v45.js <build/libflint_v45.js>", "// Usage : node test_v46.js <build/libflint_v46.js>")

# ---------- renommage v45 -> v46 ----------
s = s.replace("V45_", "V46_").replace("evalV45", "evalV46")
s = s.replace("VB45", "VB46").replace("v45", "v46").replace("vb45", "vb46")

# ---------- mock Label : ptr / vis ----------
rep("  globalThis._c1082 = function Label(parent, x, y, text, scale) { this.parent = parent; this.x = x; this.y = y; this.text = text; this.scale = scale; this.color = 0xFFFFFFFF; this._c1084 = function (c) { this.color = c >>> 0; }; this._c1086 = function (t) { this.text = String(t); }; st.labels.push(this); };",
    "  globalThis._c1082 = function Label(parent, x, y, text, scale) { this.parent = parent; this.x = x; this.y = y; this.text = text; this.scale = scale; this.color = 0xFFFFFFFF; this.vis = 1; const selfL = this; this.ptr = { add: function () { return { writeU8: function (v) { selfL.vis = v; } }; } }; this._c1084 = function (c) { this.color = c >>> 0; }; this._c1086 = function (t) { this.text = String(t); }; st.labels.push(this); };")

# ---------- en-tete / libelle Recherche : nouveaux index (6 libelles d onglets avant) ----------
s = s.replace("st.labels.filter(function (l) { return l.y === -170; })[0]", "@@HDR@@")
s = s.replace("st.labels[0]", "st.labels.filter(function (l) { return l.y === -170; })[0]")
s = s.replace("st.labels[1]", "st.labels.filter(function (l) { return l.x === 278 && l.y === -206; })[0]")
rep("ok(st.labels.length === 3 && ", "ok(st.labels.filter(function (l) { return l.scale === 0.26; }).length === 6 && ")

# ---------- section 11 : loupe / fleche / libelles v46 ----------
rep("ok(S.w === 42 && S.h === 44 && S.x === 322 && S.y === -206, 'v41: loupe PNG a cote des onglets (42x44 en 322, -206)');",
    "ok(S.w === 17 && S.h === 18 && S.x === 348 && S.y === -206, 'v46: loupe PNG 17x18 a (348, -206)');")
rep("ok(st.labels.filter(function (l) { return l.x === 278 && l.y === -206; })[0].scale > 0 && api.searchState().isPng === true, 'v41: libelle visible + mode PNG actif');",
    "ok(st.labels.filter(function (l) { return l.x === 278 && l.y === -206; })[0].scale === 0.34 && api.searchState().isPng === true, 'v46: libelle Recherche .34 a (278, -206) + mode PNG actif');")
rep("ok(pad.back.w === 38 && pad.back.h === 40 && pad.back.x === -358 && pad.back.y === -206 && pad.back.parent && pad.back.parent._c1101 === m.a0, 'v41: fleche retour rattachee au panneau, en haut a gauche (-358, -206)');",
    "ok(pad.back.w === 17 && pad.back.h === 18 && pad.back.x === -390 && pad.back.y === -206 && pad.back.parent && pad.back.parent._c1101 === m.a0, 'v46: fleche retour 17x18 rattachee au panneau, en haut a gauche (-390, -206)');")
rep("ok(!!pad.backLabel && pad.backLabel.text === 'Retour' && (pad.backLabel.color >>> 0) === 0xFFFFB24D && pad.backLabel.scale > 0, 'v41: libelle \"Retour\" a cote de la fleche (' + (pad.backLabel && pad.backLabel.text) + ')');",
    "ok(!!pad.backLabel && pad.backLabel.text === 'Retour' && (pad.backLabel.color >>> 0) === 0xFFFFB24D && pad.backLabel.scale === 0.34 && pad.backLabel.x === -344 && pad.backLabel.y === -206, 'v46: libelle \"Retour\" .34 a (-344, -206) a cote de la fleche (' + (pad.backLabel && pad.backLabel.text) + ')');")

# ---------- section 12 : marqueurs source v46 (remplacement par ligne) ----------
lst = s.split('\n')
hit = [i for i, l in enumerate(lst) if 'vbDiagLabel = new _c1082' in l]
assert len(hit) == 1, len(hit)
lst[hit[0]] = "  ok(src.indexOf('vbDiagLabel') < 0 && src.indexOf('__VB_V46_DIAGSTR') >= 0, 'v46: ligne de diagnostic a l ecran retiree (helper __VB_V46_DIAGSTR conserve)');"
s = '\n'.join(lst)

# ---------- section 12 : runtime v46 ----------
rep("ok(api.tabs.every(function (t) { return t.button.w === 100 && t.button.h === 40 && t.button.y === -206; }), 'v45: onglets 100x40 a y -206');",
    "ok(api.tabs.every(function (t) { return t.button.w === 46 && t.button.h === 18 && t.button.y === -208; }), 'v46: onglets 46x18 a y -208');")
rep("ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-336,-232,-128,-24,80,184', 'v45: positions des 6 onglets');",
    "ok(api.tabs.map(function (t) { return t.button.x; }).join(',') === '-360,-260,-160,-60,40,140', 'v46: positions des 6 onglets (espaces de 100)');")
rep("ok(api.tabs[1].button.w === 100 && api.tabs[1].button.h === 40, 'v45: taille conservee apres changement d image');",
    "ok(api.tabs[1].button.w === 46 && api.tabs[1].button.h === 18, 'v46: taille conservee apres changement d image');")
rep("  const dl = st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dl && dl.scale > 0 && dl.y === -166, 'v45: ligne de diagnostic a l ecran sous l en-tete (' + (dl && dl.text) + ')');\n  ok(!!dl && String(dl.text).indexOf('VB46 Fs1 Fl1 W14/14 S16974 K1 Jundef ') === 0 && String(dl.text).indexOf(' E:') < 0 && String(dl.text).slice(-12) === 'cc01ff64.png', 'v45: diagnostic = 14/14 ecrits, taille 16974 relue, chemin bon (K1), Java absent (undef) (' + (dl && dl.text) + ')');",
    "  ok(st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; }).length === 0, 'v46: plus de ligne de diagnostic a l ecran');\n  const dstr = typeof globalThis.__VB_V46_DIAGSTR === 'function' ? String(globalThis.__VB_V46_DIAGSTR()) : '';\n  ok(dstr.indexOf('VB46 Fs1 Fl1 W14/14 S16974 K1 Jundef ') === 0 && dstr.indexOf(' E:') < 0 && dstr.slice(-12) === 'cc01ff64.png', 'v46: diagnostic (rappel) = 14/14 ecrits, taille 16974 relue, chemin bon (K1), Java absent (undef) (' + dstr + ')');\n  // --- v46 : libelles des onglets sous les images, couleurs actif/inactif, en-tete deplace\n  ok(api.tabs.every(function (t) { return !!t.label && t.label.text === t._c1081 && t.label.scale === 0.26 && t.label.y === -186 && t.label.x === t.button.x && t.label.parent && t.label.parent._c1101 === m.a0; }), 'v46: chaque onglet a un libelle texte sous l image (meme x, y -186, echelle .26, rattache au panneau)');\n  ok(api.tabs.every(function (t, i) { return (t.label.color >>> 0) === (i === 0 ? 0xFF7CFF4D : 0xFFE8EEFF); }), 'v46: libelle vert pour l onglet actif (All Mods), clair pour les autres');\n  ok(api.tabs.map(function (t) { return t.label.text; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v46: les 6 libelles texte sont complets');\n  const hdr0 = st.labels.filter(function (l) { return l.y === -170; })[0];\n  ok(!!hdr0 && hdr0.scale === 0.55, 'v46: en-tete a y -170 (place pour les libelles sous les onglets)');")
rep("ok(api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V46_HASH.combatbuttonenabled + '.png' && api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V46_HASH.allmodsbutton + '.png', 'v45: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');",
    "ok(api.tabs[1].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V46_HASH.combatbuttonenabled + '.png' && api.tabs[0].button.asset === '/data/user/0/com.supercell.brawlstars/save/taleFiles/' + V46_HASH.allmodsbutton + '.png', 'v45: clic Combat -> image active combatbuttonenabled, All Mods reprend allmodsbutton');\n  ok((api.tabs[1].label.color >>> 0) === 0xFF7CFF4D && (api.tabs[0].label.color >>> 0) === 0xFFE8EEFF, 'v46: clic Combat -> libelle Combat vert, All Mods redevient clair');")
rep("  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v45: onglets PNG masques pendant la recherche, fleche visible');",
    "  ok(api.tabs.every(function (t) { return t.button.vis === 0; }) && pad.back.vis === 1, 'v45: onglets PNG masques pendant la recherche, fleche visible');\n  ok(api.tabs.every(function (t) { return t.label && t.label.vis === 0; }), 'v46: libelles des onglets masques pendant la recherche');\n  ok(pad.back.w === 17 && pad.back.h === 18 && pad.back.x === -390 && pad.backLabel.x === -344 && pad.backLabel.scale === 0.34, 'v46: fleche retour 17x18 + libelle Retour .34 a (-344, -206)');")
rep("  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v45: fleche Retour -> onglets PNG et grille reviennent');",
    "  ok(api.searchState().mode === 'off' && api.tabs.every(function (t) { return t.button.vis === 1; }) && api.entries.every(function (e) { return e.visible; }), 'v45: fleche Retour -> onglets PNG et grille reviennent');\n  ok(api.tabs.every(function (t) { return t.label && t.label.vis === 1; }), 'v46: libelles des onglets redeviennent visibles apres Retour');")

# ---------- diagnostic Java : via le helper __VB_V46_DIAGSTR (plus de label a l ecran) ----------
rep("  const dlj = mj.st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dlj && String(dlj.text).indexOf(' Joff ') > 0, 'v45: Java present mais disponibles=false -> diagnostic Joff (' + (dlj && dlj.text) + ')');",
    "  const dlj = String(globalThis.__VB_V46_DIAGSTR());\n  ok(dlj.indexOf(' Joff ') > 0, 'v46: Java present mais disponibles=false -> diagnostic Joff (' + dlj + ')');")
rep("  const dlj2 = mj2.st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dlj2 && String(dlj2.text).indexOf(' Jerr:pas de pont Java') > 0, 'v45: erreur Java.use -> diagnostic Jerr avec le message exact (' + (dlj2 && dlj2.text) + ')');",
    "  const dlj2 = String(globalThis.__VB_V46_DIAGSTR());\n  ok(dlj2.indexOf(' Jerr:pas de pont Java') > 0, 'v46: erreur Java.use -> diagnostic Jerr avec le message exact (' + dlj2 + ')');")
rep("  const dlj3 = mj3.st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dlj3 && String(dlj3.text).indexOf(' Jok ') > 0, 'v45: Java utilisable -> diagnostic Jok (' + (dlj3 && dlj3.text) + ')');",
    "  const dlj3 = String(globalThis.__VB_V46_DIAGSTR());\n  ok(dlj3.indexOf(' Jok ') > 0, 'v46: Java utilisable -> diagnostic Jok (' + dlj3 + ')');")
rep("  const dlf = mf.st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dlf && String(dlf.text).indexOf('VB46 Fs0 Fl1 W0/14 S-1 K') === 0 && String(dlf.text).indexOf(' E:') > 0, 'v45 (repli): diagnostic Fs0, W0/14, S-1, erreur exacte (' + (dlf && dlf.text) + ')');",
    "  const dlf = String(globalThis.__VB_V46_DIAGSTR());\n  ok(dlf.indexOf('VB46 Fs0 Fl1 W0/14 S-1 K') === 0 && dlf.indexOf(' E:') > 0, 'v46 (repli): diagnostic Fs0, W0/14, S-1, erreur exacte (' + dlf + ')');")
rep("  const dlw = mw.st.labels.filter(function (l) { return String(l.text).indexOf('VB46 ') === 0; })[0];\n  ok(!!dlw && String(dlw.text).indexOf(' W0/14 ') > 0 && String(dlw.text).indexOf(' E:EACCES disque') > 0, 'v45 (ecriture en erreur): diagnostic W0/14 + EACCES (' + (dlw && dlw.text) + ')');",
    "  const dlw = String(globalThis.__VB_V46_DIAGSTR());\n  ok(dlw.indexOf(' W0/14 ') > 0 && dlw.indexOf(' E:EACCES disque') > 0, 'v46 (ecriture en erreur): diagnostic W0/14 + EACCES (' + dlw + ')');")

assert "@@HDR@@" not in s
open(os.path.join(HERE, "test_v46.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v46.js", len(s), "chars")
