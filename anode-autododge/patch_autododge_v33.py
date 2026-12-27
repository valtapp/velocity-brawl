#!/usr/bin/env python3
# patch_autododge_v33.py : Velocity Brawl v33.
# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur v28.
#  - Auto Move : carte "Auto Move" (sans BRF) ; un clic simple active / desactive (pas de page) ;
#  - Auto Farm BRF : retire (carte, page, code moteur) ;
#  - Auto Dodge : page et entree du menu retirees ; moteur fige sur la fusion Anode + Velocity
#    (save/vb_engine.txt force sur "both" au demarrage, __VB_SET_ENG ramene tout a "both") ;
#  - lag : veilleur d'interface limite au menu ouvert + 10 rafraichissements par seconde au plus ;
#    l'allgement du moteur (scan partage, A*, journaux) est dans js/engine_v33.js.
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v33.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v33.js")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 1. cartes du menu : Auto Move (sans BRF) au clic simple ; Auto Farm BRF retire ----------
rep('''  // ===== VB v29 : cartes Velocity Brawl (etat relu dans les vrais flags) =====
  _obj_3087.push({
    name: "Auto Move BRF", category: "Combat", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  }, {
    name: "Auto Farm BRF", category: "Combat", plus: false,
    description: "farm auto : relance, limites, stats",
    _c1131: function() { try { if (globalThis.__VB_FARM && typeof globalThis.__VB_FARM.toggle === "function") globalThis.__VB_FARM.toggle(); } catch (_) {} },
    _c1201: function() { try { return !!(globalThis.__VB_FARM && globalThis.__VB_FARM.st && globalThis.__VB_FARM.st.running && !globalThis.__VB_FARM.st.paused); } catch (_) { return false; } }
  });''',
'''  // ===== VB v29/v33 : carte Auto Move (etat relu dans le vrai flag ; clic simple = activer / desactiver) =====
  _obj_3087.push({
    name: "Auto Move", category: "Combat", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  });''')

# ---------- 2. Auto Dodge : retire de la liste du menu (carte / ligne) ----------
rep("  _obj_3087.push(_obj_3088, _obj_3089, _obj_3092, _obj_3100,",
    "  _obj_3087.push(_obj_3088, _obj_3089, _obj_3100,")
rep('''  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Combat";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = fn_b489f4c20;
  _obj_3092._c1201 = fn_b488ba3f0;''',
'''  // VB v33 : entree Auto Dodge retiree du menu (la fusion Anode + Velocity tourne automatiquement)
  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Combat";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = fn_b489f4c20;
  _obj_3092._c1201 = fn_b488ba3f0;''')

# ---------- 3. Auto Dodge : retire de la table des sous-pages (plus de page) ----------
rep('''    r1 = function() {
      let r0, r1;
      r0 = l0;
      r1 = l0._c2576;
      r0 = r1.call(r0);
      return r0
    };
    Object.defineProperty(r1, "name", {
      value: "Auto Dodge",
      configurable: true
    });
    r0["Auto Dodge"] = r1;
''', '''    // VB v33 : plus de page Auto Dodge
''')

# ---------- 4. page Auto Dodge : contenu retire ----------
a = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
b = js.index(endmark, a) + len(endmark)
js = js[:a] + norm("// VB v33 : page Auto Dodge supprimee (le moteur Anode + Velocity tourne automatiquement)") + js[b:]

# ---------- 5. moteur d'esquive fige sur la fusion Anode + Velocity ----------
a = js.index(norm("// ===== Velocity Brawl v10 : choix du moteur (fichier texte, sans toucher a Config) ====="))
b = js.index(norm("\n\n// v26 : bloc de flag Auto Move deplace"), a)
new_eng = r'''// ===== Velocity Brawl v33 : moteur d'esquive fige sur la fusion Anode + Velocity =====
var __VB_ENGINE = "both";
(function () {
  function engPath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_engine.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_engine.txt";
  }
  globalThis.__VB_ENG_PATH = engPath;
  // v33 : plus de choix manuel : save/vb_engine.txt est force sur "both" au demarrage
  try {
    var f = new File(engPath(), "w");
    f.write("both");
    try { f.flush(); } catch (_) {}
    f.close();
  } catch (_) {}
  try {
    if (globalThis.Config) {
      Config._c105 = true;
      Config._c55 = false;
    }
  } catch (_) {}
  globalThis.__VB_ENGINE = "both";
  globalThis.__VB_SET_ENG = function (which) {
    // v33 : la fusion Anode + Velocity est le seul moteur : toute demande est ramenee a "both"
    __VB_ENGINE = "both";
    globalThis.__VB_ENGINE = "both";
    try {
      var f2 = new File(engPath(), "w");
      f2.write("both");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return "both";
  };
})();'''
js = js[:a] + norm(new_eng) + js[b:]

# ---------- 6. veilleur d'interface allege (menu ouvert seulement, 10 Hz) ----------
a = js.index(norm("// ===== VB v30 : veilleur d'interface (etat relu dans les vrais flags a chaque image) ====="))
b = js.index(norm("\n})();"), a) + len(norm("\n})();"))
new_wd = r'''// ===== VB v33 : veilleur d'interface allege (menu ouvert seulement, 10 rafraichissements par seconde au plus) =====
(function () {
  var vbUiLast = 0;
  var vbUiTick = function () {
    try {
      var mod = (typeof ModMenuUI !== "undefined" && ModMenuUI && ModMenuUI._c1339) ? ModMenuUI._c1339 : null;
      if (!mod || !mod._c2562) return; // menu ferme : rien a rafraichir
      var T = Date.now();
      if (T - vbUiLast < 100) return; // au plus 10 fois par seconde
      vbUiLast = T;
      if (mod._c2566) {
        // page de reglage compilee ouverte : etat relu
        try { if (typeof vr_188 === "function") vr_188(); } catch (_) {}
        try { if (typeof vr_210 === "function") vr_210(); } catch (_) {}
      } else {
        // grille visible : etat des cartes relu
        var g = mod.__vbMenuV30;
        if (g && typeof g.syncAll === "function") g.syncAll();
      }
    } catch (_) {}
  };
  globalThis.__VB_UI_TICK = vbUiTick;
  try {
    if (typeof FrameTicks !== "undefined" && FrameTicks.indexOf(vbUiTick) < 0) FrameTicks.push(vbUiTick);
  } catch (_) {}
})();'''
js = js[:a] + norm(new_wd) + js[b:]

# ---------- 6b. commentaire de l'ancienne Auto Farm de la base ----------
rep("    return; // v26 : ancienne Auto Farm retiree (remplacee par __VB_FARM, js/farm_v26.js)",
    "    return; // v26/v33 : ancienne Auto Farm retiree")

# ---------- 7. moteur v33 ----------
mark = "// ===== Velocity Brawl v30 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v30 introuvable")
head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
out = head + eng
# securite : plus de reference a l'Auto Farm ni au choix de moteur dans le fichier final
for bad in ["__VB_FARM", "vb_farm", "Auto Farm BRF", "Auto Move BRF"]:
    if bad in out:
        raise SystemExit("reference interdite restante: " + bad)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(out)
print("OK ->", DST, len(out), "chars")
