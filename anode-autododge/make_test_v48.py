#!/usr/bin/env python3
# Genere test_v48.js a partir de test_v47.js (une seule fois) :
#  - versions acceptees : v4[0-8] (4[0-7] -> 4[0-8]) ;
#  - marqueurs v47 -> v48 (VB47, V47_, vb47, v47) ;
#  - attentes menu v48 : onglets 54x20 espaces de 112 (x = -325..235, y -208), aucun libelle sous les onglets,
#    loupe + Recherche a y -202, fleche + Retour a y -202, en-tete a y -180.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "test_v47.js"), "r", encoding="utf-8").read()


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCHOR", s.count(a), a[:100])
    s = s.replace(a, b)


s = s.replace("4[0-7]", "4[0-8]")
s = s.replace("// Tests v47 (base v47)", "// Tests v48 (base v47 + menu v48 + Auto Move v3)")
s = s.replace("// Usage : node test_v47.js <build/libflint_v47.js>", "// Usage : node test_v48.js <build/libflint_v48.js>")
s = s.replace("V47_", "V48_").replace("evalV47", "evalV48")
s = s.replace("VB47", "VB48").replace("vb47", "vb48").replace("v47", "v48")

# --- loupe / Recherche / fleche / Retour / en-tete
s = s.replace("l.x === 278 && l.y === -206", "l.x === 278 && l.y === -202")
rep("S.w === 17 && S.h === 18 && S.x === 348 && S.y === -206", "S.w === 17 && S.h === 18 && S.x === 348 && S.y === -202")
s = s.replace("l.y === -170", "l.y === -180")
s = s.replace("scale === 0.34 && pad.backLabel.x === -344 && pad.backLabel.y === -206", "scale === 0.34 && pad.backLabel.x === -344 && pad.backLabel.y === -202")
s = s.replace("pad.back.x === -390 && pad.back.y === -206", "pad.back.x === -390 && pad.back.y === -202")
rep("ok(st.labels.filter(function (l) { return l.scale === 0.26; }).length === 6 && ",
    "ok(st.labels.filter(function (l) { return l.scale === 0.26; }).length === 0 && ")

# --- onglets : taille, positions, plus de libelles
rep("t.button.w === 46 && t.button.h === 18 && t.button.y === -208; }), 'v48: onglets 46x18 a y -208'",
    "t.button.w === 54 && t.button.h === 20 && t.button.y === -208; }), 'v48: onglets 54x20 a y -208'")
rep("join(',') === '-360,-260,-160,-60,40,140', 'v48: positions des 6 onglets (espaces de 100)'",
    "join(',') === '-325,-213,-101,11,123,235', 'v48: positions des 6 onglets (espaces de 112)'")
rep("  ok(api.tabs.every(function (t) { return !!t.label && t.label.text === t._c1081 && t.label.scale === 0.26 && t.label.y === -186 && t.label.x === t.button.x && t.label.parent && t.label.parent._c1101 === m.a0; }), 'v48: chaque onglet a un libelle texte sous l image (meme x, y -186, echelle .26, rattache au panneau)');\n"
    "  ok(api.tabs.every(function (t, i) { return (t.label.color >>> 0) === (i === 0 ? 0xFF7CFF4D : 0xFFE8EEFF); }), 'v48: libelle vert pour l onglet actif (All Mods), clair pour les autres');\n"
    "  ok(api.tabs.map(function (t) { return t.label.text; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v48: les 6 libelles texte sont complets');\n"
    "  const hdr0 = st.labels.filter(function (l) { return l.y === -180; })[0];\n"
    "  ok(!!hdr0 && hdr0.scale === 0.55, 'v48: en-tete a y -170 (place pour les libelles sous les onglets)');",
    "  ok(api.tabs.every(function (t) { return t.label === null; }), 'v48: plus de libelle texte sous les onglets (label null)');\n"
    "  ok(st.labels.filter(function (l) { return l.y === -186; }).length === 0, 'v48: aucun texte a y -186 sous les onglets');\n"
    "  ok(api.tabs.map(function (t) { return t._c1081; }).join(',') === 'All Mods,Combat,Battle,Visual,Lobby,Misc', 'v48: les 6 onglets gardent leur nom');\n"
    "  const hdr0 = st.labels.filter(function (l) { return l.y === -180; })[0];\n"
    "  ok(!!hdr0 && hdr0.scale === 0.55, 'v48: en-tete remonte a y -180 (place d origine au-dessus de la grille)');")
rep("  ok((api.tabs[1].label.color >>> 0) === 0xFF7CFF4D && (api.tabs[0].label.color >>> 0) === 0xFFE8EEFF, 'v48: clic Combat -> libelle Combat vert, All Mods redevient clair');\n"
    "  ok(api.tabs[1].button.w === 46 && api.tabs[1].button.h === 18, 'v48: taille conservee apres changement d image');",
    "  ok(api.tabs.every(function (t) { return t.label === null; }), 'v48: toujours aucun libelle apres changement d onglet');\n"
    "  ok(api.tabs[1].button.w === 54 && api.tabs[1].button.h === 20 && api.tabs[1].button.x === -213 && api.tabs[1].button.y === -208, 'v48: taille 54x20 et position conservees apres changement d image');")
rep("  ok(api.tabs.every(function (t) { return t.label && t.label.vis === 0; }), 'v48: libelles des onglets masques pendant la recherche');",
    "  ok(api.tabs.every(function (t) { return t.label === null; }), 'v48: aucun libelle d onglet a masquer pendant la recherche');")
rep("  ok(api.tabs.every(function (t) { return t.label && t.label.vis === 1; }), 'v48: libelles des onglets redeviennent visibles apres Retour');",
    "  ok(api.tabs.every(function (t) { return t.label === null; }), 'v48: aucun libelle d onglet apres Retour (onglets seuls)');")

for need in ["54x20", "-325,-213,-101,11,123,235", "t.label === null", "l.y === -202", "l.y === -180", "4[0-8]"]:
    assert need in s, need
assert "t.button.w === 46" not in s and "v47" not in s and "V47" not in s and "VB47" not in s
open(os.path.join(HERE, "test_v48.js"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> test_v48.js", len(s), "chars")
