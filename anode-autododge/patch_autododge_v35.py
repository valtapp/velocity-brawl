#!/usr/bin/env python3
# patch_autododge_v35.py : Velocity Brawl v35.
# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur v34 conserve.
#  - Auto Move : carte "Auto Move" (sans BRF) ; un clic simple active / desactive (pas de page) ;
#  - Auto Dodge : carte "Auto Dodge" de retour dans la grille ; un clic simple active / desactive l'esquive
#    (etat relu dans le vrai flag __VB_AUTODODGE, sauvegarde save/vb_autododge.txt, actif par defaut) ;
#    la page Auto Dodge reste supprimee ; le moteur reste fige sur Anode + Velocity ;
#  - onglets categories : 6 boutons arrondis colores avec icone (images v35 sous assets/taleFiles/vb35/,
#    meme mecanisme image que les onglets du menu d'origine) :
#    All Mods (vert), Combat (bleu clair), Battle (rouge), Visual (bleu), Lobby (violet), Misc (orange) ;
#  - fonctions rangees dans ces 6 categories (CAT35) ;
#  - Auto Farm BRF reste retire ; veilleur d'interface v34 inchange.
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v35.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v35.js")
ASSETS = os.path.join(HERE, "v35_assets")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 0. categories v35 ----------
CAT35 = {}
def add(cat, names):
    for n in names.split(", "):
        assert n not in CAT35, ("doublon categorie", n)
        CAT35[n] = cat
add("Combat", "X-Ray, Aim Bot, Aim Lock, Kill Aura, Hold To Shoot, Hide Ulti Aiming, Hide Gadget, Cancel Gadget, "
             "Hank Mod, Kaze Mod, Shade Mod, Gray Mod, Nani Ulti Mod, Auto Chain Mortis, Brawl Ball Indicator, "
             "Leon Clone Highlight, Show Enemy Ammo, Tracer, Ghost Traps, Hitbox Shower, Range Indicator")
add("Battle", "Auto Dodge, Auto Move, Auto Charge, Auto Draft, Auto Goal, Auto Recall, Auto Play Again, Assist Dodge, "
              "Anti Autoshoot, Anti Auto Super, Anti AFK, Empty Pin, Gadget Timer, Doug Revive Timer, "
              "Battle Loadout Inspector, Always Show Chat")
add("Visual", "Animation Changer, No Camera Shake, Battle Card Mod, Name Changer, Static Background, Character Outline, "
              "Chromatic Name, Font Changer, Unlock All Skins, Custom Background, Custom Music, Visual Brawltv, "
              "Lobby Particles")
add("Lobby", "Auto Quests, Fast Reward Opening, Save Rewards, Unlock Skin Pins, See Selected Brawlers, "
             "Open Player by Tag, Invite By Tag, Chat Spam, Theme Changer, Show Future Events")
add("Misc", "Streamer Mode, Custom Tag, Status Changer, Url Menu, Hide Battling Status, Set FPS, Show Ping, "
            "Show Battle Server IP, Battle Server Changer, Spectate With Tag, Spectate As Brawltv, Vsync Bypass")

# objets du menu : nom -> oid
obj_of = {}
for m in re.finditer(r'  (_obj_\d+)\.name = "([^"]+)";\r?\n', js):
    obj_of.setdefault(m.group(2), m.group(1))
push_line = re.search(r'  _obj_3087\.push\(([^)]*)\);\r?\n', js)
assert push_line, "liste _obj_3087.push introuvable"
oids = [o.strip() for o in push_line.group(1).split(",")]
names_in_menu = [n for n, o in obj_of.items() if o in oids and n in CAT35 or (o in oids and n in CAT35)]
oid_name = {o: n for n, o in obj_of.items()}
menu_names = [oid_name[o] for o in oids]
assert len(menu_names) >= 60, ("items du menu", len(menu_names))
for n in menu_names:
    assert n in CAT35, ("fonction sans categorie v35", n)
assert "Auto Move" in CAT35 and "Auto Dodge" in CAT35
assert "Auto Dodge" in menu_names, "Auto Dodge doit rester dans la liste du menu (carte)"
for o in oids:
    nm = oid_name[o]
    old = re.search(r'  %s\.category = "([^"]*)";' % o, js)
    assert old, ("categorie d'origine introuvable", o, nm)
    rep('  %s.category = "%s";' % (o, old.group(1)), '  %s.category = "%s";' % (o, CAT35[nm]))
for nm in CAT35:
    assert nm in menu_names or nm == "Auto Move", ("categorie pour un item absent", nm)
used = set(menu_names) | {"Auto Move"}
assert used == set(CAT35), ("items sans categorie", sorted(used - set(CAT35)), sorted(set(CAT35) - used))

# ---------- 1. cartes du menu : Auto Move (sans BRF) + Auto Dodge, clic simple, etat relu ----------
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
'''  // ===== VB v29/v35 : carte Auto Move (etat relu dans le vrai flag ; clic simple = activer / desactiver) =====
  _obj_3087.push({
    name: "Auto Move", category: "Battle", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  });''')

# ---------- 2. Auto Dodge : carte de retour (meme liste que la base), branchee sur le vrai flag v35 ----------
rep('''  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Battle";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = fn_b489f4c20;
  _obj_3092._c1201 = fn_b488ba3f0;''',
'''  // VB v35 : carte Auto Dodge (clic simple = activer / desactiver l'esquive ; etat relu dans le vrai flag)
  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Battle";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = function() { try { if (typeof globalThis.__VB_SET_AUTODODGE === "function") globalThis.__VB_SET_AUTODODGE(!globalThis.__VB_AUTODODGE); } catch (_) {} };
  _obj_3092._c1201 = function() { try { return !!globalThis.__VB_AUTODODGE; } catch (_) { return false; } };''')

# ---------- 3. Auto Dodge : retire de la table des sous-pages (la page reste supprimee) ----------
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
''', '''    // VB v35 : plus de page Auto Dodge (la carte bascule directement l'esquive)
''')

# ---------- 4. page Auto Dodge : contenu retire ----------
a = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
b = js.index(endmark, a) + len(endmark)
js = js[:a] + norm("// VB v35 : page Auto Dodge supprimee (la carte Auto Dodge bascule directement l'esquive)") + js[b:]

# ---------- 5. moteur d'esquive fige sur Anode + Velocity + etat Auto Dodge ----------
a = js.index(norm("// ===== Velocity Brawl v10 : choix du moteur (fichier texte, sans toucher a Config) ====="))
b = js.index(norm("\n\n// v26 : bloc de flag Auto Move deplace"), a)
new_eng = r'''// ===== Velocity Brawl v35 : moteur d'esquive fige sur la fusion Anode + Velocity =====
var __VB_ENGINE = "both";
var __VB_AUTODODGE = true;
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
  function autoDodgePath() {
    try {
      if (globalThis.Config && typeof Config.configPath === "string" && Config.configPath) {
        return Config.configPath.replace(/configp\.config$/, "vb_autododge.txt");
      }
    } catch (_) {}
    return "/data/user/0/com.supercell.brawlstars/save/vb_autododge.txt";
  }
  globalThis.__VB_AUTODODGE_PATH = autoDodgePath;
  // v35 : etat Auto Dodge sauvegarde dans save/vb_autododge.txt ; actif par defaut (comme en v34)
  try {
    var fad = new File(autoDodgePath(), "r");
    var tad = "";
    try { tad = String(fad.readText()); } catch (_) { try { tad = String(fad.readBytes(16)); } catch (_) { tad = ""; } }
    try { fad.close(); } catch (_) {}
    tad = tad.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    if (tad === "off" || tad === "false" || tad === "0" || tad === "inactif") __VB_AUTODODGE = false;
  } catch (_) {}
  globalThis.__VB_AUTODODGE = __VB_AUTODODGE;
  globalThis.__VB_SET_AUTODODGE = function (on) {
    __VB_AUTODODGE = !!on;
    globalThis.__VB_AUTODODGE = __VB_AUTODODGE;
    try {
      var f2 = new File(autoDodgePath(), "w");
      f2.write(__VB_AUTODODGE ? "on" : "off");
      try { f2.flush(); } catch (_) {}
      f2.close();
    } catch (_) {}
    return __VB_AUTODODGE;
  };
  // v35 : plus de choix manuel : save/vb_engine.txt est force sur "both" au demarrage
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
    // v35 : la fusion Anode + Velocity est le seul moteur : toute demande est ramenee a "both"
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

# ---------- 5b. porte d'esquive du hook : Auto Move OU Auto Dodge ----------
rep("          const __vbGate = l_1_25._c3055() || Config._c55;",
    "          // VB v35 : le hook tourne si l'Auto Move ou l'Auto Dodge est actif (l'etat Auto Dodge est lu dans le moteur)\n"
    "          const __vbGate = (l_1_25._c3055() || Config._c55) && (globalThis.__VB_AUTOMOVE || globalThis.__VB_AUTODODGE);")

# ---------- 5c. images v35 des onglets : enregistrees comme les images du menu d'origine (_obj_969) ----------
asset_names = sorted(f[:-4] for f in os.listdir(ASSETS) if f.lower().endswith(".png"))
for need in ("tab_all", "tab_allenabled", "tab_combat", "tab_combatenabled", "tab_battle", "tab_battleenabled",
             "tab_visual", "tab_visualenabled", "tab_lobby", "tab_lobbyenabled", "tab_misc", "tab_miscenabled"):
    assert need in asset_names, ("image v35 manquante", need)
assert len(asset_names) == 12, ("images v35 inattendues", asset_names)
reg = ["  // ===== VB v35 : onglets categories en image (assets/taleFiles/vb35/ extraits dans save/taleFiles/vb35/) ====="]
for n in asset_names:
    for suf in ("", "_ru", "_tr"):
        reg.append('  _obj_969["vb35_%s%s"] = "/data/user/0/com.supercell.brawlstars/save/taleFiles/vb35/%s.png";' % (n, suf, n))
rep("  const _obj_969 = {};", "  const _obj_969 = {};\n" + "\n".join(reg))
# nouvelle sentinelle : les images vb35 sont copiees au premier lancement
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";')

# ---------- 6. grille : onglets categories en image (boutons arrondis colores avec icone) ----------
rep('''    const tabDefs = [
      ["All Mods", -352, "allmodsbutton"],
      ["Combat", -236, "combatbutton"],
      ["Battle", -120, "battlebutton"],
      ["Visual", -4, "visualbutton"],
      ["Lobby", 112, "lobbybutton"],
      ["Misc", 228, "miscbutton"]
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [catName, posX, baseAsset] = tabDefs[i];
      const initAsset = baseAsset + langSuffix;
      const btn = new _c1561({
        "_c1101": a0
      }, TaleAssets._c1391(initAsset), posX, -205, 60, 25, function() {
        return selectCategory(catName, false, true)
      });
      categoryTabs.push({
        button: btn,
        "_c1081": catName,
        "_c1562": baseAsset,
        "_c2604": initAsset
      })
    }''',
'''    // ===== VB v35 : onglets categories en image (boutons arrondis colores avec icone, style Brawl Stars) =====
    const VB35_TAB_W = 100, VB35_TAB_H = 32;
    const tabDefs = [
      ["All Mods", -336, "vb35_tab_all"],
      ["Combat", -232, "vb35_tab_combat"],
      ["Battle", -128, "vb35_tab_battle"],
      ["Visual", -24, "vb35_tab_visual"],
      ["Lobby", 80, "vb35_tab_lobby"],
      ["Misc", 184, "vb35_tab_misc"]
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [catName, posX, baseAsset] = tabDefs[i];
      const initAsset = baseAsset + langSuffix;
      const btn = new _c1561({
        "_c1101": a0
      }, TaleAssets._c1391(initAsset), posX, -206, VB35_TAB_W, VB35_TAB_H, function() {
        return selectCategory(catName, false, true)
      });
      categoryTabs.push({
        button: btn,
        "_c1081": catName,
        "_c1562": baseAsset,
        "_c2604": initAsset,
        w: VB35_TAB_W,
        h: VB35_TAB_H
      })
    }''')
rep('''        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(TaleAssets._c1391(assetKey), 60, 25)
          } catch (_) {}
        }''',
'''        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(TaleAssets._c1391(assetKey), tab.w || 100, tab.h || 32)
          } catch (_) {}
        }''')

# ---------- 7. veilleur d'interface allege (menu ouvert seulement, 10 Hz) ----------
a = js.index(norm("// ===== VB v30 : veilleur d'interface (etat relu dans les vrais flags a chaque image) ====="))
b = js.index(norm("\n})();"), a) + len(norm("\n})();"))
new_wd = r'''// ===== VB v35 : veilleur d'interface allege (menu ouvert seulement, 10 rafraichissements par seconde au plus) =====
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

# ---------- 7b. commentaire de l'ancienne Auto Farm de la base ----------
rep("    return; // v26 : ancienne Auto Farm retiree (remplacee par __VB_FARM, js/farm_v26.js)",
    "    return; // v26/v35 : ancienne Auto Farm retiree")

# ---------- 8. moteur v35 ----------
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
for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35_tab_all", "vb35_tab_miscenabled", "tale_extract_done_v35"]:
    assert need in out, ("marqueur v35 manquant", need)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(out)
print("OK ->", DST, len(out), "chars ; items:", len(menu_names) + 1, "; categories:", {c: list(CAT35.values()).count(c) for c in ("Combat", "Battle", "Visual", "Lobby", "Misc")}, "; assets:", len(asset_names))
