#!/usr/bin/env python3
# Genere patch_autododge_v40.py a partir de patch_autododge_v39.py (une seule fois).
# v40 : base v39 inchangee (moteur aimbot v26, onglets en cartes, Auto Dodge, Auto Move, veilleur, perf) +
#       recherche visible (bouton loupe, pave de lettres, champ de saisie du jeu, etiquette, filtre combine
#       avec la categorie active) + en-tete (titre + nombre de mods affiches).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v39.py"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# rep() a ajouter dans le patch v40 (ancres = texte de build/libflint_v30.js)
EXTRA = []
def add(a, b):
    EXTRA.append("rep(" + repr(a) + ", " + repr(b) + ")")

# ---------- en-tete + chemins ----------
rep("# patch_autododge_v39.py : Velocity Brawl v39 (base v38).\n# v39 : seul le moteur change (js/engine_v39.js : bloc aimbot remplace par work_aimbot/aim_v26.js : prediction\n",
    "# patch_autododge_v40.py : Velocity Brawl v40 (base v39).\n"
    "# v40 : recherche visible (bouton loupe en carte _c1564, pave de lettres A-Z + Retour/Effacer/OK, champ de saisie\n"
    "#   du jeu _c1560 pour la vraie saisie clavier, etiquette du texte cherche + nombre de mods, filtre combine avec\n"
    "#   la categorie active) et en-tete propre (titre \"Velocity Brawl\" + nombre de mods affiches).\n"
    "#   Moteur v39 (aimbot v26), onglets en cartes, Auto Dodge, Auto Move, veilleur et perf conserves.\n"
    "# v39 :\n#   seul le moteur change (js/engine_v39.js : bloc aimbot remplace par work_aimbot/aim_v26.js : prediction\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v39.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v40.js")')
rep('ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v39.js")',
    'ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v40.js")')
rep("// ===== Velocity Brawl v39 : moteur d'esquive fige sur la fusion Anode + Velocity =====",
    "// ===== Velocity Brawl v40 : moteur d'esquive fige sur la fusion Anode + Velocity =====")
rep('"VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard", "solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared"]:',
    '"VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard", "solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared", '
    '"VB40_SEARCH_SCALE", "vbSearchEnter", "vbSearchExit", "vbSearchApply", "vbSearchCardClick", "vbRefreshFilter", "vbEnsureSearchPad", "vbHeader", "_vbSearch"]:')

# ---------- 6b. loupe de recherche : carte visible + en-tete ----------
rep('''    self._c2565 = closeSearchBar;
    // VB v36 : loupe creee sous protection (une erreur ici ne doit pas empecher l ouverture du menu)
    try {
      self._c2564 = new _c1561({
        "_c1101": a0
      }, TaleAssets._c1391("searchicon"), 320, -205, 25, 25, function() {
        if (!self._c2600) openSearchBar();
        else closeSearchBar()
      });
    } catch (_) { self._c2564 = null; }
    selectCategory("All Mods", true, true);''',
r'''    self._c2565 = closeSearchBar;
    // ===== VB v40 : bouton de recherche visible + en-tete (titre + nombre de mods) =====
    // Icones dessinees avec les cartes _c1564 et des glyphes de texte : les PNG custom ne s affichent pas avec
    // le widget image _c1390 (constate en v36/v37). Loupe = glyphe, retour = fleche.
    const VB40_SEARCH_SCALE = 0.42;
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
    selectCategory("All Mods", true, true);''')

# ---------- 6c. selectCategory + applySearchQuery : filtre combine categorie + recherche ----------
add('''    function selectCategory(catName, skipScrollReset, allowDeferred) {
      activeCategory = catName;
      applyFilter(function(entry) {
        return catName === "All Mods" || entry.category === catName
      }, skipScrollReset, !!allowDeferred);''',
'''    function selectCategory(catName, skipScrollReset, allowDeferred) {
      activeCategory = catName;
      // VB v40 : filtre combine (categorie active + recherche en cours)
      vbRefreshFilter(skipScrollReset, allowDeferred);''')

add('''    function applySearchQuery(query) {
      const q = (query ? String(query) : "").trim().toLowerCase();
      applyFilter(function(entry) {
        if (!q) return true;
        return entry.titleLower.includes(q) || entry.descLower.includes(q)
      }, false, true)
    }''',
r'''    // ===== VB v40 : recherche combinee avec la categorie active =====
    var vbSearchQuery = "";
    function vbNormQuery(s) {
      return (s == null ? "" : String(s)).trim().toLowerCase()
    }
    function vbEntryMatches(entry, q) {
      if (!q) return true;
      return entry.titleLower.indexOf(q) >= 0 || entry.descLower.indexOf(q) >= 0
    }
    function vbCountMatches() {
      const q = vbNormQuery(vbSearchQuery);
      const cat = activeCategory;
      let n = 0;
      for (let i = 0; i < entries.length; i++) {
        const en = entries[i];
        if (cat !== "All Mods" && en.category !== cat) continue;
        if (vbEntryMatches(en, q)) n++
      }
      return n
    }
    function vbRefreshFilter(skipScrollReset, allowDeferred) {
      const q = vbNormQuery(vbSearchQuery);
      const cat = activeCategory;
      applyFilter(function(entry) {
        if (cat !== "All Mods" && entry.category !== cat) return false;
        return vbEntryMatches(entry, q)
      }, skipScrollReset, !!allowDeferred);
      vbUpdateSearchLabel()
    }
    function applySearchQuery(query) {
      vbSearchQuery = (query == null ? "" : String(query));
      vbRefreshFilter(false, true)
    }''')

# ---------- 6d. recherche visible : etat off / edit / active, pave de lettres, retour, champ du jeu ----------
add('''    function openSearchBar() {
      setTabsVisible(false);
      self._c2600 = new _c1560({
        "_c1101": a0
      }, 0, -210, "⌕  " + Locale.search, 24, -.3, function(q) {
        return applySearchQuery(q)
      });
      applySearchQuery("")
    }

    function closeSearchBar() {
      if (self._c2600) {
        try {
          self._c2600._c1319()
        } catch (_) {}
        try {
          self._c2600.ptr.add(8).writeU8(0)
        } catch (_) {}
        self._c2600 = null
      }
      setTabsVisible(true);
      selectCategory(activeCategory, false, true)
    }''',
r'''    // ===== VB v40 : recherche visible (etats : off / edit = pave ouvert / active = filtre applique) =====
    // - bouton loupe (carte _c1564 a cote des onglets) : ouvre le pave, valide, ou rouvre pour modifier
    // - pave : A-Z, Retour arriere, Effacer, OK (cartes _c1564, glyphes de texte)
    // - champ de saisie du jeu (_c1560) : vraie saisie clavier, filtre en direct
    // - carte "← Retour" : quitte la recherche et remet onglets + grille
    // - etiquette : "⌕ texte cherche · N mods" ; en-tete : "Velocity Brawl · N mods"
    var vbSearchMode = "off";
    var vbSearchPad = null;
    const VB40_KEY_SCALE = 0.42;

    function vbSetVis(w, vis) {
      try {
        if (w && w.ptr && typeof w.ptr.add === "function") {
          w.ptr.add(8).writeU8(vis ? 1 : 0);
          return true
        }
      } catch (_) {}
      return false
    }

    function vbSearchLabelText() {
      var mode = vbSearchMode || "off";
      var q = vbNormQuery(vbSearchQuery);
      var n = vbCountMatches();
      var plural = n > 1 ? " mods" : " mod";
      if (mode === "off") return "";
      if (mode === "edit") return "⌕ " + (q ? vbSearchQuery : "...") + "  ·  " + n + plural;
      return "⌕ " + vbSearchQuery + "  ·  " + n + plural
    }

    function vbHeaderText() {
      var n = vbCountMatches();
      return "Velocity Brawl  ·  " + n + (n > 1 ? " mods" : " mod")
    }

    function vbUpdateSearchLabel() {
      var mode = vbSearchMode || "off";
      try {
        if (vbHeader && typeof vbHeader._c1086 === "function") vbHeader._c1086(mode === "edit" ? "" : vbHeaderText())
      } catch (_) {}
      try {
        if (vbSearchPad && vbSearchPad.label && typeof vbSearchPad.label._c1086 === "function") vbSearchPad.label._c1086(vbSearchLabelText())
      } catch (_) {}
    }

    function vbSetSearchCard(txt, col) {
      try {
        if (!self._c2564) return;
        if (self._c2564.title && typeof self._c2564.title._c1086 === "function") self._c2564.title._c1086(txt);
        if (self._c2564.title && typeof self._c2564.title._c1084 === "function") self._c2564.title._c1084(col)
      } catch (_) {}
    }

    function vbEnsureSearchPad() {
      if (vbSearchPad) return vbSearchPad;
      var pad = { keys: [], label: null, field: null, back: null };
      try {
        pad.label = new _c1082({
          "_c1101": a0
        }, 0, -206, "", .62);
        try { pad.label._c1084(0xFFE8EEFF) } catch (_) {}
      } catch (_) { pad.label = null }
      try {
        pad.field = new _c1560({
          "_c1101": a0
        }, 0, -166, "⌕  " + Locale.search, 24, -.3, function(q) {
          // vraie saisie clavier du jeu : filtre en direct
          vbSearchQuery = (q == null ? "" : String(q));
          vbRefreshFilter(false, true)
        });
        vbSetVis(pad.field, false)
      } catch (_) { pad.field = null }
      try {
        pad.back = new _c1564({
          "_c1101": a0
        }, 0, 0, "← Retour", "", 0, function() {
          return vbSearchExit()
        });
        pad.back._c1090(VB40_SEARCH_SCALE, VB40_SEARCH_SCALE);
        pad.back._c1059(-336, -206);
        try { pad.back.title._c1084(0xFFFFB24D) } catch (_) {}
        vbSetVis(pad.back, false)
      } catch (_) { pad.back = null }
      var rows = ["ABCDEFGH", "IJKLMNOP", "QRSTUVWX", "YZ"];
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 8; c++) {
          var txt = c < rows[r].length ? rows[r].charAt(c) : "";
          var col = 0xFFE8EEFF, act = "char";
          if (r === 3) {
            if (c === 2) { txt = "⌫"; col = 0xFFFFB24D; act = "back" }
            else if (c === 3) { txt = "Effacer"; col = 0xFFFF5C5C; act = "clear" }
            else if (c === 4) { txt = "OK"; col = 0xFF7CFF4D; act = "ok" }
          }
          if (!txt) continue;
          try {
            var key = new _c1564({
              "_c1101": a0
            }, 0, 0, txt, "", 0, (function(t, a) {
              return function() { return vbSearchKey(t, a) }
            })(txt, act));
            key._c1090(VB40_KEY_SCALE, VB40_KEY_SCALE);
            key._c1059(-259 + 74 * c, -112 + 58 * r);
            try { key.title._c1084(col) } catch (_) {}
            vbSetVis(key, false);
            pad.keys.push(key)
          } catch (_) {}
        }
      }
      vbSearchPad = pad;
      return pad
    }

    function vbSearchKey(t, act) {
      var q = vbSearchQuery || "";
      if (act === "char") {
        if (q.length < 24) vbSearchQuery = q + t
      } else if (act === "back") {
        vbSearchQuery = q.slice(0, -1)
      } else if (act === "clear") {
        vbSearchQuery = ""
      } else if (act === "ok") {
        vbSearchApply();
        return
      }
      vbRefreshFilter(false, true)
    }

    function vbSearchCardClick() {
      if ((vbSearchMode || "off") === "off") return vbSearchEnter();
      if (vbSearchMode === "edit") return vbSearchApply();
      return vbSearchEnter()
    }

    function vbSearchEnter() {
      var pad = vbEnsureSearchPad();
      vbSearchMode = "edit";
      setTabsVisible(false);
      vbSetVis(scrollView, false);
      if (pad.back) vbSetVis(pad.back, true);
      if (pad.field) vbSetVis(pad.field, true);
      for (var i = 0; i < pad.keys.length; i++) vbSetVis(pad.keys[i], true);
      vbSetSearchCard("⌕ OK", 0xFF7CFF4D);
      vbRefreshFilter(false, true)
    }

    function vbSearchApply() {
      if (!vbNormQuery(vbSearchQuery)) { vbSearchExit(); return }
      vbSearchMode = "active";
      if (vbSearchPad) {
        for (var i = 0; i < vbSearchPad.keys.length; i++) vbSetVis(vbSearchPad.keys[i], false);
        if (vbSearchPad.field) vbSetVis(vbSearchPad.field, false)
      }
      vbSetVis(scrollView, true);
      setTabsVisible(false);
      vbSetSearchCard("⌕ Recherche", 0xFF7CFF4D);
      vbRefreshFilter(false, true)
    }

    function vbSearchExit() {
      vbSearchMode = "off";
      vbSearchQuery = "";
      if (vbSearchPad) {
        for (var i = 0; i < vbSearchPad.keys.length; i++) vbSetVis(vbSearchPad.keys[i], false);
        if (vbSearchPad.field) {
          try { if (typeof vbSearchPad.field._c1319 === "function") vbSearchPad.field._c1319() } catch (_) {}
          vbSetVis(vbSearchPad.field, false)
        }
        if (vbSearchPad.back) vbSetVis(vbSearchPad.back, false)
      }
      vbSetVis(scrollView, true);
      setTabsVisible(true);
      vbSetSearchCard("⌕ Recherche", 0xFF5CC8FF);
      applySearchQuery("")
    }

    function openSearchBar() {
      vbSearchEnter()
    }

    function closeSearchBar() {
      vbSearchExit()
    }''')

# ---------- 6e. API de test : etat de la recherche ----------
add('''    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null
    };''',
'''    self.__vbMenuV29 = {
      entries: entries,
      tabs: categoryTabs,
      syncAll: syncAllCards,
      applySearch: applySearchQuery,
      selectCategory: selectCategory,
      gridSync: typeof FrameTicks !== "undefined" ? FrameTicks[FrameTicks.length - 1] : null,
      // VB v40 : API de la recherche visible (tests + etat relu)
      searchOpen: function() { return vbSearchEnter() },
      searchApply: function() { return vbSearchApply() },
      searchExit: function() { return vbSearchExit() },
      searchKey: function(t, a) { return vbSearchKey(t, a) },
      searchCardClick: function() { return vbSearchCardClick() },
      searchState: function() {
        return {
          mode: vbSearchMode || "off",
          query: vbSearchQuery || "",
          card: self._c2564,
          pad: vbSearchPad,
          header: vbHeader,
          labelText: vbSearchLabelText(),
          headerText: vbHeaderText()
        }
      },
      _vbSearch: {
        enter: vbSearchEnter,
        apply: vbSearchApply,
        exit: vbSearchExit,
        key: vbSearchKey,
        card: function() { return self._c2564 },
        pad: function() { return vbSearchPad },
        header: function() { return vbHeader }
      }
    };''')

ANCHOR7 = "# ---------- 7. veilleur d'interface allege"
assert s.count(ANCHOR7) == 1, s.count(ANCHOR7)
s = s.replace(ANCHOR7, "\n".join(EXTRA) + "\n\n" + ANCHOR7)
open(os.path.join(HERE, "patch_autododge_v40.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v40.py", len(s), "chars")
