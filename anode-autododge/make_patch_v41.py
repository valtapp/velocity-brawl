#!/usr/bin/env python3
# Genere patch_autododge_v41.py a partir de patch_autododge_v40.py (une seule fois).
# v41 : les images PNG du menu (6 onglets + loupe + fleche retour) passent par le mecanisme d images de la
#       base, celui qui marche deja sur le telephone :
#         assets/taleFiles/<sha256(cle)[:16]>.png  (comme allmodsbutton, searchicon, backbutton...)
#         -> extrait au demarrage vers save/taleFiles/ par l extracteur de la base (sentinelle _v41 pour forcer)
#         -> cle ajoutee a la table TaleAssets (_c2748) : TaleAssets._c1391(cle) renvoie le chemin complet
#         -> bouton _c1561 / widget _c1390 (comme les anciens onglets de la base qui s affichaient).
#       Repli inchange : cartes _c1564 (v40) -> images vb35 -> anciens onglets de la base.
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v40.py"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v41_assets", "keys.json"), "r", encoding="utf-8"))

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# ---------- en-tete + chemins ----------
rep("# patch_autododge_v40.py : Velocity Brawl v40 (base v39).\n",
    "# patch_autododge_v41.py : Velocity Brawl v41 (base v40).\n"
    "# v41 : les VRAIES images PNG de Valt servent dans le menu (6 onglets, loupe Recherche, fleche Retour) via le\n"
    "#   mecanisme d images de la base (assets/taleFiles/<sha256(cle)[:16]>.png -> save/taleFiles/ -> table\n"
    "#   TaleAssets (_c2748) -> _c1561/_c1390). Repli : cartes v40 -> images vb35 -> anciens onglets.\n"
    "#   Recherche, pave, en-tete, moteur v39 (aimbot v26), Auto Dodge, Auto Move, perf : inchanges.\n"
    "# v40 : recherche visible (bouton loupe en carte _c1564, pave de lettres A-Z + Retour/Effacer/OK, champ de saisie\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v40.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v41.js")')
rep('ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v40.js")',
    'ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v41.js")')
rep("// ===== Velocity Brawl v40 : moteur d'esquive fige sur la fusion Anode + Velocity =====",
    "// ===== Velocity Brawl v41 : moteur d'esquive fige sur la fusion Anode + Velocity =====")
rep('"VB40_SEARCH_SCALE", "vbSearchEnter", "vbSearchExit", "vbSearchApply", "vbSearchCardClick", "vbRefreshFilter", "vbEnsureSearchPad", "vbHeader", "_vbSearch"]:',
    '"VB40_SEARCH_SCALE", "vbSearchEnter", "vbSearchExit", "vbSearchApply", "vbSearchCardClick", "vbRefreshFilter", "vbEnsureSearchPad", "vbHeader", "_vbSearch", '
    '"__VB_V41_PATHS", "__VB_V41_PATH", "__VB_V41_ENSURE", "__VB_V41_REGISTER", "_vbPng", "vb41_tab_all", "vb41_search", "vb41_back", ".tale_extract_done_v41"]:')
rep('"tale_extract_done_v35"', '"tale_extract_done_v41"')

# ---------- bloc JS v41 : images PNG (insere juste avant le moteur) ----------
hmap = ",\n    ".join('"%s": "%s"' % (k, keys[k]) for k in sorted(keys))
V41_HEAD = r'''// ===== VB v41 : images PNG du menu (meme dossier, meme nom hache et meme table que les images de la base) =====
// Cause du bug v36/v37 : les PNG vb35 etaient dans un sous-dossier (save/taleFiles/vb35/...) et hors de la table
// TaleAssets, alors que le widget _c1390 ne dessine de facon prouvee que les images du dossier taleFiles racine
// declarees dans la table (TaleAssets._c1391(cle) -> /data/.../save/taleFiles/<sha256(cle)[:16]>.png).
// Ici : les 14 PNG v41 sont ajoutes dans assets/taleFiles/<hash>.png (comme allmodsbutton, searchicon...), leurs
// cles sont ajoutees a la liste _c2748 utilisee pour construire la table, et la sentinelle de l extracteur de la
// base est passee a _v41 pour qu il recopie les nouveaux fichiers au premier lancement.
(function () {
  var H = {
    __HMAP__
  };
  globalThis.__VB_V41_HASH = H;
  globalThis.__VB_V41_KEYS = Object.keys(H);
  globalThis.__VB_V41_BASES = function () {
    try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
    return ["/data/user/0/com.supercell.brawlstars"]
  };
  globalThis.__VB_V41_REGISTER = function () {
    try {
      var ta = globalThis.TaleAssets;
      if (!ta) return false;
      var keys = globalThis.__VB_V41_KEYS;
      var i;
      try {
        if (ta._c2748 && typeof ta._c2748.indexOf === "function") {
          for (i = 0; i < keys.length; i++) if (ta._c2748.indexOf(keys[i]) < 0) ta._c2748.push(keys[i])
        }
      } catch (_) {}
      var bases = globalThis.__VB_V41_BASES();
      var tbl = null;
      try { tbl = ta._c2749 || (typeof ta._c2750 === "function" ? ta._c2750() : null) } catch (_) { tbl = null }
      if (tbl) {
        for (i = 0; i < keys.length; i++) {
          var p = null;
          try { p = ta._c1391(keys[i]) } catch (_) {}
          if (!p) tbl[keys[i]] = bases[0] + "/save/taleFiles/" + H[keys[i]] + ".png"
        }
      }
      return true
    } catch (_) { return false }
  };
  globalThis.__VB_V41_PATH = function (key) {
    try {
      globalThis.__VB_V41_REGISTER();
      var ta = globalThis.TaleAssets;
      if (ta && typeof ta._c1391 === "function") {
        var p = ta._c1391(key);
        if (typeof p === "string" && p) return p
      }
    } catch (_) {}
    return null
  };
  globalThis.__VB_V41_PATHS = function () {
    // 6 onglets : [image normale, image active] ; null si une image manque (repli cartes v40)
    try {
      var defs = ["all", "combat", "battle", "visual", "lobby", "misc"], out = [];
      for (var i = 0; i < defs.length; i++) {
        var off = globalThis.__VB_V41_PATH("vb41_tab_" + defs[i]);
        var on = globalThis.__VB_V41_PATH("vb41_tab_" + defs[i] + "_on");
        if (!off || !on) return null;
        out.push([off, on])
      }
      return out
    } catch (_) { return null }
  };
  globalThis.__VB_V41_ENSURE = function () {
    // copie de secours assets/taleFiles/<hash>.png -> <base>/save/taleFiles/<hash>.png (meme methode Java que __taleBoot)
    try {
      var bases = globalThis.__VB_V41_BASES();
      var keys = globalThis.__VB_V41_KEYS, need = false, i;
      var ex = globalThis.__VB_TAB_EXISTS;
      if (typeof ex === "function") {
        for (i = 0; i < keys.length; i++) { if (!ex(bases[0] + "/save/taleFiles/" + H[keys[i]] + ".png")) { need = true; break } }
      } else need = true;
      if (!need) return true;
      if (typeof Java === "undefined" || !Java || !Java.available) return false;
      Java.perform(function () {
        try {
          var ctx = Java.use("android.app.ActivityThread").currentApplication().getApplicationContext();
          if (!ctx) return;
          var assets = ctx.getAssets();
          var JFile = Java.use("java.io.File");
          var FOS = Java.use("java.io.FileOutputStream");
          var BOS = Java.use("java.io.BufferedOutputStream");
          var buf = Java.array("byte", new Array(16384).fill(0));
          var dirPath = bases[0] + "/save/taleFiles";
          var dir = JFile.$new(dirPath);
          if (!dir.exists()) dir.mkdirs();
          for (var j = 0; j < keys.length; j++) {
            var dst = JFile.$new(dirPath + "/" + H[keys[j]] + ".png");
            if (dst.exists() && dst.length() > 100) continue;
            var ain = null, out = null, bout = null;
            try {
              ain = assets.open("taleFiles/" + H[keys[j]] + ".png");
              out = FOS.$new(dst);
              bout = BOS.$new(out, 16384);
              var n;
              while ((n = ain.read(buf)) > 0) bout.write(buf, 0, n);
              bout.flush(); bout.close(); ain.close()
            } catch (_) {
              try { if (bout) bout.close(); } catch (_) {}
              try { if (out) out.close(); } catch (_) {}
              try { if (ain) ain.close(); } catch (_) {}
            }
          }
        } catch (_) {}
      });
      return true
    } catch (_) { return false }
  };
  // des le demarrage du mod : cles dans la table + copie des PNG si besoin
  try {
    globalThis.__VB_V41_REGISTER();
    var boot = function () { try { globalThis.__VB_V41_ENSURE(); globalThis.__VB_V41_REGISTER() } catch (_) {} };
    if (typeof setImmediate === "function") setImmediate(boot);
    else if (typeof setTimeout === "function") setTimeout(boot, 0)
  } catch (_) {}
})();
'''.replace("__HMAP__", hmap)

# ---------- modifications du JS v40 (ancres = sortie v40) ----------
V41_REPS = []

# 1. sentinelle de l extracteur de la base : force la re-extraction des nouveaux PNG (les anciens sont ignores)
V41_REPS.append((
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v41";'))

# 2. onglets : PNG d abord (vb41), puis repli cartes v40 (et le reste inchange)
V41_REPS.append((
'''    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      // VB v38 : onglets colores en cartes (widget des cartes de la grille, toujours visible)''',
'''    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    // ===== VB v41 : onglets en VRAIES images PNG (mecanisme TaleAssets de la base) =====
    const VB41_TAB_W = 100, VB41_TAB_H = 40;
    const vb41TabDefs = [
      ["All Mods", -336, "vb41_tab_all"],
      ["Combat", -232, "vb41_tab_combat"],
      ["Battle", -128, "vb41_tab_battle"],
      ["Visual", -24, "vb41_tab_visual"],
      ["Lobby", 80, "vb41_tab_lobby"],
      ["Misc", 184, "vb41_tab_misc"]
    ];
    let vb41PngMode = false;
    try {
      if (typeof globalThis.__VB_V41_PATHS === "function") {
        const p41 = globalThis.__VB_V41_PATHS();
        if (p41 && p41.length === 6) {
          let ok41 = true;
          for (let i = 0; i < vb41TabDefs.length; i++) {
            const catName = vb41TabDefs[i][0];
            const posX = vb41TabDefs[i][1];
            if (!p41[i] || !p41[i][0] || !p41[i][1]) { ok41 = false; break; }
            const btn = new _c1561({
              "_c1101": a0
            }, p41[i][0], posX, -206, VB41_TAB_W, VB41_TAB_H, function() {
              return selectCategory(catName, false, true)
            });
            categoryTabs.push({
              button: btn,
              "_c1081": catName,
              "_c1562": null,
              "_c2604": "vb41:init",
              "_vbOn": p41[i][1],
              "_vbOff": p41[i][0],
              "_vbPng": true,
              w: VB41_TAB_W,
              h: VB41_TAB_H
            })
          }
          if (ok41 && categoryTabs.length === 6) { vb41PngMode = true; vb35TabsMode = "png" } else categoryTabs.length = 0
        }
      }
    } catch (_) {
      vb41PngMode = false;
      categoryTabs.length = 0
    }
    if (!vb41PngMode) try {
      // VB v38 (repli si les PNG v41 manquent) : onglets colores en cartes (widget des cartes de la grille)'''))

# 3. selectCategory : bascule l image "_on" de l onglet PNG actif
V41_REPS.append((
'''        const isOn = tab._c1081 == catName;
        let assetKey, assetPath = null;
        if (tab._vbCard) {''',
'''        const isOn = tab._c1081 == catName;
        let assetKey, assetPath = null;
        if (tab._vbPng) {
          // VB v41 : onglet en image PNG -> image "_on" (plus claire + contour dore) quand il est actif
          assetKey = "vb41:" + (isOn ? "on" : "off") + ":" + i;
          if (tab._c2604 != assetKey) {
            tab._c2604 = assetKey;
            try { tab.button._c1563(isOn ? tab._vbOn : tab._vbOff, tab.w || 100, tab.h || 40) } catch (_) {}
          }
          continue
        }
        if (tab._vbCard) {'''))

# 4. bouton Recherche : loupe PNG + libelle "Recherche" (repli : carte v40)
V41_REPS.append((
'''    const VB40_SEARCH_SCALE = 0.42;
    var vbHeader = null;
    try {
      vbHeader = new _c1082({
        "_c1101": a0
      }, 0, -180, "Velocity Brawl", .55);
      try { vbHeader._c1084(0xFFFFE14D) } catch (_) {}
    } catch (_) { vbHeader = null }
    try {
      self._c2564 = new _c1564({
        "_c1101": a0
      }, 0, 0, "⌕ Recherche", "", 0, function() {
        return vbSearchCardClick()
      });
      self._c2564._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
      self._c2564._c1059(300, -206);
      try { self._c2564.title._c1084(0xFF5CC8FF) } catch (_) {}
    } catch (_) { self._c2564 = null; }
    selectCategory("All Mods", true, true);''',
'''    const VB40_SEARCH_SCALE = 0.42;
    const VB41_SEARCH_X = 322, VB41_SEARCH_Y = -206, VB41_SEARCH_W = 42, VB41_SEARCH_H = 44;
    var vbHeader = null;
    try {
      vbHeader = new _c1082({
        "_c1101": a0
      }, 0, -180, "Velocity Brawl", .55);
      try { vbHeader._c1084(0xFFFFE14D) } catch (_) {}
    } catch (_) { vbHeader = null }
    // ===== VB v41 : bouton Recherche = image PNG loupe + libelle "Recherche" a cote =====
    var vbSearchIsPng = false;
    var vbSearchTitle = null;
    try {
      let loupePath = null;
      try { if (typeof globalThis.__VB_V41_PATH === "function") loupePath = globalThis.__VB_V41_PATH("vb41_search") } catch (_) {}
      if (loupePath) {
        vbSearchTitle = new _c1082({
          "_c1101": a0
        }, 266, -206, "Recherche", .44);
        try { vbSearchTitle._c1084(0xFF5CC8FF) } catch (_) {}
        self._c2564 = new _c1561({
          "_c1101": a0
        }, loupePath, VB41_SEARCH_X, VB41_SEARCH_Y, VB41_SEARCH_W, VB41_SEARCH_H, function() {
          return vbSearchCardClick()
        });
        self._c2564._vbPng = true;
        vbSearchIsPng = true
      } else {
        self._c2564 = new _c1564({
          "_c1101": a0
        }, 0, 0, "⌕ Recherche", "", 0, function() {
          return vbSearchCardClick()
        });
        self._c2564._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
        self._c2564._c1059(300, -206);
        try { self._c2564.title._c1084(0xFF5CC8FF) } catch (_) {}
      }
    } catch (_) { self._c2564 = null; }
    selectCategory("All Mods", true, true);'''))

# 5. vbSetSearchCard : met a jour le libelle a cote de la loupe PNG
V41_REPS.append((
'''    function vbSetSearchCard(txt, col) {
      try {
        if (!self._c2564) return;
        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);
        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)
      } catch (_) {}
    }''',
'''    function vbSetSearchCard(txt, col) {
      try {
        // VB v41 : bouton loupe PNG -> le libelle "Recherche" a cote change (bleu hors recherche, vert pendant)
        if (vbSearchIsPng) {
          if (vbSearchTitle && typeof vbSearchTitle._c1086 === "function") vbSearchTitle._c1086(String(txt).replace("⌕ ", "").replace("⌕", ""));
          if (vbSearchTitle && typeof vbSearchTitle._c1084 === "function") vbSearchTitle._c1084(col);
          return
        }
        if (!self._c2564) return;
        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);
        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)
      } catch (_) {}
    }'''))

# 6. pave : bouton retour = image PNG fleche + libelle "Retour" (repli : carte v40)
V41_REPS.append((
'''      var pad = { keys: [], label: null, field: null, back: null };''',
'''      var pad = { keys: [], label: null, field: null, back: null, backLabel: null };'''))
V41_REPS.append((
'''      try {
        pad.back = new _c1564({
          "_c1101": a0
        }, 0, 0, "← Retour", "", 0, function() {
          return vbSearchExit()
        });
        pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
        pad.back._c1059(-336, -206);
        try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}
        vbSetVis(pad.back, false)
      } catch (_) { pad.back = null }''',
'''      try {
        let backPath = null;
        try { if (typeof globalThis.__VB_V41_PATH === "function") backPath = globalThis.__VB_V41_PATH("vb41_back") } catch (_) {}
        if (backPath) {
          // VB v41 : bouton retour = image PNG fleche + libelle "Retour"
          pad.back = new _c1561({
            "_c1101": a0
          }, backPath, -358, -206, 38, 40, function() {
            return vbSearchExit()
          });
          pad.back._vbPng = true;
          pad.backLabel = new _c1082({
            "_c1101": a0
          }, -300, -206, "", .44);
          try { pad.backLabel._c1084(0xFFFFB24D) } catch (_) {}
        } else {
          pad.back = new _c1564({
            "_c1101": a0
          }, 0, 0, "← Retour", "", 0, function() {
            return vbSearchExit()
          });
          pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
          pad.back._c1059(-336, -206);
          try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}
        }
        vbSetVis(pad.back, false)
      } catch (_) { pad.back = null }'''))

# 7. entree / sortie de la recherche : libelle "Retour" visible avec la fleche
V41_REPS.append((
'''      if (pad.back) vbSetVis(pad.back, true);
      if (pad.field) vbSetVis(pad.field, true);''',
'''      if (pad.back) vbSetVis(pad.back, true);
      if (pad.backLabel) { try { pad.backLabel._c1086("Retour") } catch (_) {} }
      if (pad.field) vbSetVis(pad.field, true);'''))
V41_REPS.append((
'''        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false)
      }''',
'''        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false);
        if (vbSearchPad.backLabel) { try { vbSearchPad.backLabel._c1086("") } catch (_) {} }
      }'''))

# 8. API de test : etat du bouton loupe PNG / libelle
V41_REPS.append((
'''          card: self._c2564,
          pad: vbSearchPad,
          header: vbHeader,
          labelText: vbSearchLabelText(),
          headerText: vbHeaderText()''',
'''          card: self._c2564,
          pad: vbSearchPad,
          header: vbHeader,
          isPng: !!vbSearchIsPng,
          title: vbSearchTitle,
          titleText: vbSearchTitle ? String(vbSearchTitle.text || "") : "",
          backLabel: vbSearchPad ? vbSearchPad.backLabel : null,
          backLabelText: (vbSearchPad && vbSearchPad.backLabel) ? String(vbSearchPad.backLabel.text || "") : "",
          labelText: vbSearchLabelText(),
          headerText: vbHeaderText()'''))

# ---------- insertion dans le patch ----------
extra_code = "\n\n".join("rep(" + repr(a) + ", " + repr(b) + ")" for a, b in V41_REPS)
rep('''# ---------- 8. moteur v36 ----------
mark = "// ===== Velocity Brawl v30 : moteur de dodge"''',
    "# ---------- 8. v41 : images PNG (onglets, loupe, fleche retour) ----------\n" + extra_code + "\n\n# ---------- 8b. moteur v36 ----------\nmark = \"// ===== Velocity Brawl v30 : moteur de dodge\"")
rep('eng = open(ENG, "r", encoding="utf-8").read().replace("\\r\\n", "\\n").replace("\\n", EOL)',
    'head = head + norm(r"""' + V41_HEAD + '""")\neng = open(ENG, "r", encoding="utf-8").read().replace("\\r\\n", "\\n").replace("\\n", EOL)')

open(os.path.join(HERE, "patch_autododge_v41.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v41.py", len(s), "chars")
