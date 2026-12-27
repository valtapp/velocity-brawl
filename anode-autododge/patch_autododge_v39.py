#!/usr/bin/env python3
# patch_autododge_v39.py : Velocity Brawl v39 (base v38).
# v39 : seul le moteur change (js/engine_v39.js : bloc aimbot remplace par work_aimbot/aim_v26.js : prediction
#   analytique + delai d'incantation, confiance de cible, acceleration, table de 20 brawlers, correction de mur,
#   score continu + verrou 350 ms, buissons, solveCore sans allocation, scan d'ennemis partage).
#   Tout le reste de la v38 est conserve a l identique : onglets categories en cartes (_c1564), Auto Dodge
#   ameliore, Auto Move ameliore, cartes, veilleur, perf v34.
# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur d'esquive v37 (work_autododge/engine_v35)
# et cerveau Auto Move v29 (work_automove/brain_v29_automove) integres (inchanges en v38).
# v38 : les 6 onglets categories ne s affichaient pas (bouton cliquable mais rien de dessine : le widget image
#   _c1390 du bouton _c1561 ne dessinait pas les PNG vb35). Les onglets sont maintenant des cartes _c1564
#   (meme widget que les cartes de la grille : bouton colore + titre colore _c1082) rattachees au panneau,
#   avec une icone et une couleur par categorie, titre vert pour l onglet actif. Repli : onglets images vb35
#   puis anciens onglets v30 (allmodsbutton...).
# v37 A : les images des onglets colores ne sont plus verifiees avec File.exists() (absent du File de Frida ->
#   le test echouait toujours et le menu retombait sur les anciens onglets). Verification via java.io.File
#   (exists/isFile/length), extraction autonome assets/taleFiles/vb35 -> save/taleFiles/vb35 au demarrage
#   du mod (setImmediate) et a nouveau au premier affichage du menu si les images manquent ; repli inchange.
#  - corrige le plantage d'ouverture du menu de la v35 : les images des onglets vb35 ne passent plus par
#    TaleAssets._c1391 (la table d'images du mod est reinitialisee au demarrage et reconstruite sans les cles
#    vb35 -> _c1391 renvoyait null -> erreur dans le widget image -> le panneau ne s'affichait pas).
#    Les onglets colores lisent maintenant directement save/taleFiles/vb35/<nom>.png (verifie avec File.exists()).
#  - repli sur : si une image manque ou si un onglet colore leve une erreur, le menu s'ouvre quand meme avec
#    les anciens onglets v30/v34 (allmodsbutton... 60x25) ; si ceux-la echouent aussi, la grille s'ouvre sans onglets.
#  - Auto Move : carte "Auto Move" (sans BRF), clic simple (pas de page) ;
#  - Auto Dodge : carte "Auto Dodge", clic simple = activer / desactiver l'esquive (flag __VB_AUTODODGE,
#    save/vb_autododge.txt, actif par defaut), page Auto Dodge supprimee, moteur Anode + Velocity fige ;
#  - 6 onglets categories en image (All Mods vert, Combat bleu clair, Battle rouge, Visual bleu, Lobby violet,
#    Misc orange) + range des 72 fonctions dans ces categories ; Auto Farm BRF retire ; veilleur v34 inchange.
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "build", "libflint_v30.js")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v39.js")
ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v39.js")
ASSETS = os.path.join(HERE, "v35_assets")
js = open(SRC, "r", encoding="utf-8", errors="surrogateescape", newline="").read()
EOL = "\r\n" if "\r\n" in js else "\n"
def norm(t): return t.replace("\r\n", "\n").replace("\n", EOL)
def rep(a, b, n=1):
    global js
    a2, b2 = norm(a), norm(b)
    assert js.count(a2) == n, ("ANCHOR", js.count(a2), a[:90])
    js = js.replace(a2, b2)

# ---------- 0. categories v35/v36 ----------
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

obj_of = {}
for m in re.finditer(r'  (_obj_\d+)\.name = "([^"]+)";\r?\n', js):
    obj_of.setdefault(m.group(2), m.group(1))
push_line = re.search(r'  _obj_3087\.push\(([^)]*)\);\r?\n', js)
assert push_line, "liste _obj_3087.push introuvable"
oids = [o.strip() for o in push_line.group(1).split(",")]
oid_name = {o: n for n, o in obj_of.items()}
menu_names = [oid_name[o] for o in oids]
assert len(menu_names) >= 60, ("items du menu", len(menu_names))
for n in menu_names:
    assert n in CAT35, ("fonction sans categorie", n)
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
'''  // ===== VB v29/v36 : carte Auto Move (etat relu dans le vrai flag ; clic simple = activer / desactiver) =====
  _obj_3087.push({
    name: "Auto Move", category: "Battle", plus: false,
    description: "deplacement auto : ciblage, portee, recul, esquive",
    _c1131: function() { try { if (typeof globalThis.__VB_SET_AUTOMOVE === "function") globalThis.__VB_SET_AUTOMOVE(!globalThis.__VB_AUTOMOVE); } catch (_) {} },
    _c1201: function() { try { return !!globalThis.__VB_AUTOMOVE; } catch (_) { return false; } }
  });''')

# ---------- 2. Auto Dodge : carte de retour, branchee sur le vrai flag ----------
rep('''  _obj_3092.name = "Auto Dodge";
  _obj_3092.category = "Battle";
  _obj_3092.plus = false;
  _obj_3092.description = "Automatically dodges bullets";
  _obj_3092._c1131 = fn_b489f4c20;
  _obj_3092._c1201 = fn_b488ba3f0;''',
'''  // VB v36 : carte Auto Dodge (clic simple = activer / desactiver l'esquive ; etat relu dans le vrai flag)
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
''', '''    // VB v36 : plus de page Auto Dodge (la carte bascule directement l'esquive)
''')

# ---------- 4. page Auto Dodge : contenu retire ----------
a = js.index(norm("// ===== VB v30 : page Auto Dodge"))
endmark = norm("})(l0, l4, l18);")
b = js.index(endmark, a) + len(endmark)
js = js[:a] + norm("// VB v36 : page Auto Dodge supprimee (la carte Auto Dodge bascule directement l'esquive)") + js[b:]

# ---------- 5. moteur d'esquive fige sur Anode + Velocity + etat Auto Dodge ----------
a = js.index(norm("// ===== Velocity Brawl v10 : choix du moteur (fichier texte, sans toucher a Config) ====="))
b = js.index(norm("\n\n// v26 : bloc de flag Auto Move deplace"), a)
new_eng = r'''// ===== Velocity Brawl v39 : moteur d'esquive fige sur la fusion Anode + Velocity =====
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
  // v36 : etat Auto Dodge sauvegarde dans save/vb_autododge.txt ; actif par defaut (comme en v34)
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
  // v36 : plus de choix manuel : save/vb_engine.txt est force sur "both" au demarrage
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
    // v36 : la fusion Anode + Velocity est le seul moteur : toute demande est ramenee a "both"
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
    "          // VB v36 : le hook tourne si l'Auto Move ou l'Auto Dodge est actif (l'etat Auto Dodge est lu dans le moteur)\n"
    "          const __vbGate = (l_1_25._c3055() || Config._c55) && (globalThis.__VB_AUTOMOVE || globalThis.__VB_AUTODODGE);")

# ---------- 5c. extraction des images vb35 : nouvelle sentinelle ----------
asset_names = sorted(f[:-4] for f in os.listdir(ASSETS) if f.lower().endswith(".png"))
for need in ("tab_all", "tab_allenabled", "tab_combat", "tab_combatenabled", "tab_battle", "tab_battleenabled",
             "tab_visual", "tab_visualenabled", "tab_lobby", "tab_lobbyenabled", "tab_misc", "tab_miscenabled"):
    assert need in asset_names, ("image manquante", need)
assert len(asset_names) == 12, ("images inattendues", asset_names)
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v35";')

# ---------- 6. grille : onglets categories en image + repli sur les onglets d'origine ----------
rep('''      for (let i = 0; i < categoryTabs.length; i++) {
        const tab = categoryTabs[i];
        const assetKey = tab._c1562 + (tab._c1081 == catName ? "enabled" : "") + langSuffix;
        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(TaleAssets._c1391(assetKey), 60, 25)
          } catch (_) {}
        }
      }''',
'''      for (let i = 0; i < categoryTabs.length; i++) {
        const tab = categoryTabs[i];
        const isOn = tab._c1081 == catName;
        let assetKey, assetPath = null;
        if (tab._vbCard) {
          // VB v38 : onglets colores en cartes (_c1564) -> couleur du titre (vert = actif)
          assetKey = "vb38:" + (isOn ? "on" : "off") + ":" + i;
          if (tab._c2604 != assetKey) {
            tab._c2604 = assetKey;
            try { tab._vbCard.title._c1084(isOn ? VB38_TAB_ACTIVE : tab._vbColor) } catch (_) {}
          }
          continue
        }
        if (tab._c1562) {
          // onglets d'origine v30/v34 (repli) : images de base par TaleAssets
          assetKey = tab._c1562 + (isOn ? "enabled" : "") + langSuffix
        } else {
          // VB v36 : onglets colores -> chemin direct save/taleFiles/vb35 (ne passe plus par TaleAssets)
          assetKey = "vb35:" + (isOn ? "on" : "off") + ":" + i;
          assetPath = isOn ? tab._vbOn : tab._vbOff
        }
        if (tab._c2604 != assetKey) {
          tab._c2604 = assetKey;
          try {
            tab.button._c1563(assetPath || TaleAssets._c1391(assetKey), tab.w || 60, tab.h || 25)
          } catch (_) {}
        }
      }''')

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
    }
    self._c2563 = categoryTabs;''',
'''    // ===== VB v36 : onglets categories en image (boutons arrondis colores avec icone, style Brawl Stars) =====
    // Les images sont lues directement dans save/taleFiles/vb35/ (TaleAssets._c1391 ne connait pas les cles vb35 :
    // sa table est reinitialisee au demarrage et reconstruite uniquement avec les images d'origine).
    const VB35_TAB_W = 100, VB35_TAB_H = 32;
    function vb35SaveBases() {
      // VB v37 : memes bases que l extraction autonome (globalThis.__VB_SAVE_BASES)
      try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
      const out = [];
      try {
        if (globalThis._c265 && typeof globalThis._c265._c258 === "string" && globalThis._c265._c258) out.push(globalThis._c265._c258);
      } catch (_) {}
      try {
        if (typeof Platform !== "undefined" && Platform && typeof Platform._c258 === "string" && Platform._c258 && out.indexOf(Platform._c258) < 0) out.push(Platform._c258);
      } catch (_) {}
      if (out.indexOf("/data/user/0/com.supercell.brawlstars") < 0) out.push("/data/user/0/com.supercell.brawlstars");
      return out
    }
    function vb35TabExists(p) {
      // VB v37 : verification fiable au runtime : java.io.File d'abord (File.exists() du runtime Frida n'existe pas),
      // puis File.exists() si le runtime le fournit, puis lecture directe (globalThis.__VB_TAB_EXISTS).
      try { if (typeof globalThis.__VB_TAB_EXISTS === "function") return !!globalThis.__VB_TAB_EXISTS(p); } catch (_) {}
      try {
        if (typeof File === "undefined") return false;
        const f = new File(p, "r");
        if (f && typeof f.exists === "function" && f.exists()) return true
      } catch (_) {}
      return false
    }
    function vb35TabPath(name) {
      let bases;
      try { bases = vb35SaveBases(); } catch (_) { return null; }
      for (let i = 0; i < bases.length; i++) {
        const p = bases[i] + "/save/taleFiles/vb35/" + name + ".png";
        try { if (vb35TabExists(p)) return p; } catch (_) {}
      }
      return null
    }
    const tabDefs = [
      ["All Mods", -336, "tab_all"],
      ["Combat", -232, "tab_combat"],
      ["Battle", -128, "tab_battle"],
      ["Visual", -24, "tab_visual"],
      ["Lobby", 80, "tab_lobby"],
      ["Misc", 184, "tab_misc"]
    ];
    // ===== VB v38 : onglets categories colores en cartes (_c1564), rattaches au panneau =====
    // Pourquoi : les images PNG des onglets (widget image _c1390 du bouton _c1561) ne s affichaient pas :
    // le bouton restait cliquable mais aucun pixel n etait dessine. Les cartes de la grille (_c1564 : bouton
    // _c1105 colore + titre colore _c1082) sont visibles a coup sur -> les onglets reutilisent ce widget.
    const VB38_TAB_SCALE = 0.46, VB38_TAB_Y = -206;
    const VB38_TAB_ACTIVE = 4278255360; // 0xFF00FF00 : vert "actif" des cartes
    const vb38TabDefs = [
      // [categorie, x, icone, couleur ARGB inactive, image de repli]
      ["All Mods", -336, "\u221e", 0xFF7CFF4D, "tab_all"],
      ["Combat", -232, "\u2261", 0xFF5CC8FF, "tab_combat"],
      ["Battle", -128, "\u25b2", 0xFFFF5C5C, "tab_battle"],
      ["Visual", -24, "\u2191", 0xFF5C9BFF, "tab_visual"],
      ["Lobby", 80, "\u2192", 0xFFC98BFF, "tab_lobby"],
      ["Misc", 184, "\u25bc", 0xFFFFB24D, "tab_misc"]
    ];
    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      // VB v38 : onglets colores en cartes (widget des cartes de la grille, toujours visible)
      for (let i = 0; i < vb38TabDefs.length; i++) {
        const catName = vb38TabDefs[i][0];
        const posX = vb38TabDefs[i][1];
        const colOff = vb38TabDefs[i][3];
        const card = new _c1564({
          "_c1101": a0
        }, 0, 0, vb38TabDefs[i][2] + " " + catName, "", 0, function() {
          return selectCategory(catName, false, true)
        });
        card._c1090(VB38_TAB_SCALE, VB38_TAB_SCALE);
        card._c1059(posX, VB38_TAB_Y);
        try {
          if (card.title && typeof card.title._c1084 === "function") card.title._c1084(colOff)
        } catch (_) {}
        categoryTabs.push({
          card: card,
          button: card,
          "_c1081": catName,
          "_c1562": null,
          "_c2604": "vb38:init",
          "_vbCard": card,
          "_vbColor": colOff,
          w: VB38_TAB_SCALE,
          h: VB38_TAB_SCALE
        })
      }
      if (categoryTabs.length === 6) vb35TabsMode = "cards"
    } catch (_) {
      vb35TabsMode = "none";
      categoryTabs.length = 0
    }
    if (vb35TabsMode === "none") try {
      // VB v37 : images absentes -> extraction immediate (une fois) depuis assets/taleFiles/vb35, puis nouvelle verification
      let vb35Need = false;
      for (let i = 0; i < tabDefs.length; i++) {
        if (!vb35TabPath(tabDefs[i][2]) || !vb35TabPath(tabDefs[i][2] + "enabled")) { vb35Need = true; break; }
      }
      if (vb35Need && typeof globalThis.__VB_ENSURE_TABS === "function") {
        try { globalThis.__VB_ENSURE_TABS(); } catch (_) {}
      }
      const vb35Paths = [];
      let vb35PathsOk = true;
      for (let i = 0; i < tabDefs.length; i++) {
        const pOff = vb35TabPath(tabDefs[i][2]);
        const pOn = vb35TabPath(tabDefs[i][2] + "enabled");
        if (!pOff || !pOn) { vb35PathsOk = false; break; }
        vb35Paths.push([pOff, pOn])
      }
      if (vb35PathsOk) {
        vb35ColoredStarted = true;
        for (let i = 0; i < tabDefs.length; i++) {
          const catName = tabDefs[i][0];
          const posX = tabDefs[i][1];
          const btn = new _c1561({
            "_c1101": a0
          }, vb35Paths[i][0], posX, -206, VB35_TAB_W, VB35_TAB_H, function() {
            return selectCategory(catName, false, true)
          });
          categoryTabs.push({
            button: btn,
            "_c1081": catName,
            "_c1562": null,
            "_c2604": "vb35:init",
            "_vbOn": vb35Paths[i][1],
            "_vbOff": vb35Paths[i][0],
            w: VB35_TAB_W,
            h: VB35_TAB_H
          })
        }
        vb35TabsMode = "colored"
      }
    } catch (_) {
      // un onglet image a echoue : on passe aux anciens onglets (pas de double barre d onglets)
      vb35TabsMode = "none";
      categoryTabs.length = 0
    }
    if (vb35TabsMode === "none") {
      // repli sur : images v35 absentes -> anciens onglets v30/v34 (images de base, 60x25)
      try {
        const legacyDefs = [
          ["All Mods", -352, "allmodsbutton"],
          ["Combat", -236, "combatbutton"],
          ["Battle", -120, "battlebutton"],
          ["Visual", -4, "visualbutton"],
          ["Lobby", 112, "lobbybutton"],
          ["Misc", 228, "miscbutton"]
        ];
        for (let i = 0; i < legacyDefs.length; i++) {
          const catName = legacyDefs[i][0];
          const posX = legacyDefs[i][1];
          const baseAsset = legacyDefs[i][2];
          const initAsset = baseAsset + langSuffix;
          let assetPath = null;
          try { assetPath = TaleAssets._c1391(initAsset); } catch (_) { assetPath = null; }
          if (!assetPath) { categoryTabs.length = 0; break; }
          const btn = new _c1561({
            "_c1101": a0
          }, assetPath, posX, -205, 60, 25, function() {
            return selectCategory(catName, false, true)
          });
          categoryTabs.push({
            button: btn,
            "_c1081": catName,
            "_c1562": baseAsset,
            "_c2604": initAsset,
            w: 60,
            h: 25
          })
        }
        if (categoryTabs.length === 6) vb35TabsMode = "legacy"
      } catch (_) {
        categoryTabs.length = 0;
        vb35TabsMode = "none"
      }
    }
    self._c2563 = categoryTabs;''')

# ---------- 6b. loupe de recherche : creation protegee (le menu s'ouvre meme si le widget echoue) ----------
rep('''    self._c2565 = closeSearchBar;
    self._c2564 = new _c1561({
      "_c1101": a0
    }, TaleAssets._c1391("searchicon"), 320, -205, 25, 25, function() {
      if (!self._c2600) openSearchBar();
      else closeSearchBar()
    });
    selectCategory("All Mods", true, true);''',
'''    self._c2565 = closeSearchBar;
    // VB v36 : loupe creee sous protection (une erreur ici ne doit pas empecher l ouverture du menu)
    try {
      self._c2564 = new _c1561({
        "_c1101": a0
      }, TaleAssets._c1391("searchicon"), 320, -205, 25, 25, function() {
        if (!self._c2600) openSearchBar();
        else closeSearchBar()
      });
    } catch (_) { self._c2564 = null; }
    selectCategory("All Mods", true, true);''')

# ---------- 7. veilleur d'interface allege (menu ouvert seulement, 10 Hz) ----------
a = js.index(norm("// ===== VB v30 : veilleur d'interface (etat relu dans les vrais flags a chaque image) ====="))
b = js.index(norm("\n})();"), a) + len(norm("\n})();"))
new_wd = r'''// ===== VB v36 : veilleur d'interface allege (menu ouvert seulement, 10 rafraichissements par seconde au plus) =====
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
    "    return; // v26/v36 : ancienne Auto Farm retiree")

# ---------- 8. moteur v36 ----------
mark = "// ===== Velocity Brawl v30 : moteur de dodge"
i = js.find(mark)
if i < 0: raise SystemExit("marqueur moteur v30 introuvable")
head = js[:i] + norm(r"""// ===== VB v37 : images des onglets colores (extraction autonome + verification fiable) =====
(function () {
  var TAB_FILES = ["tab_all", "tab_allenabled", "tab_combat", "tab_combatenabled", "tab_battle", "tab_battleenabled",
    "tab_visual", "tab_visualenabled", "tab_lobby", "tab_lobbyenabled", "tab_misc", "tab_miscenabled"];
  globalThis.__VB_TAB_FILES = TAB_FILES;
  globalThis.__VB_SAVE_BASES = function () {
    var out = [];
    try {
      if (globalThis._c265 && typeof globalThis._c265._c258 === "string" && globalThis._c265._c258) out.push(globalThis._c265._c258);
    } catch (_) {}
    try {
      if (typeof Platform !== "undefined" && Platform && typeof Platform._c258 === "string" && Platform._c258 && out.indexOf(Platform._c258) < 0) out.push(Platform._c258);
    } catch (_) {}
    if (out.indexOf("/data/user/0/com.supercell.brawlstars") < 0) out.push("/data/user/0/com.supercell.brawlstars");
    return out;
  };
  // java.io.File = seule verification d existence fiable au runtime (File.exists() du runtime Frida n existe pas)
  globalThis.__VB_TAB_EXISTS = function (p) {
    try {
      if (typeof Java !== "undefined" && Java && Java.available) {
        var jf = Java.use("java.io.File").$new(p);
        if (jf.exists() && jf.isFile() && jf.length() > 100) return true;
      }
    } catch (_) {}
    try {
      if (typeof File !== "undefined" && typeof File === "function") {
        var f = new File(p, "r");
        if (f && typeof f.exists === "function") { var ok = !!f.exists(); try { f.close(); } catch (_) {} return ok; }
        try { f.close(); } catch (_) {}
      }
    } catch (_) {}
    try {
      if (typeof File !== "undefined" && typeof File.readAllBytes === "function") {
        var b = File.readAllBytes(p);
        if (b && b.byteLength > 100) return true;
      }
    } catch (_) {}
    return false;
  };
  globalThis.__VB_TABS_READY = function (base) {
    try {
      var bases = base ? [base] : globalThis.__VB_SAVE_BASES();
      for (var bi = 0; bi < bases.length; bi++) {
        var ok = true;
        for (var i = 0; i < TAB_FILES.length; i++) {
          if (!globalThis.__VB_TAB_EXISTS(bases[bi] + "/save/taleFiles/vb35/" + TAB_FILES[i] + ".png")) { ok = false; break; }
        }
        if (ok) return bases[bi];
      }
    } catch (_) {}
    return null;
  };
  // Copie assets/taleFiles/vb35/** -> <base>/save/taleFiles/vb35/** (meme methode Java que l extraction __taleBoot)
  globalThis.__VB_ENSURE_TABS = function () {
    try {
      var bases = globalThis.__VB_SAVE_BASES();
      var pending = [];
      for (var bi = 0; bi < bases.length; bi++) if (!globalThis.__VB_TABS_READY(bases[bi])) pending.push(bases[bi]);
      if (!pending.length) return true;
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
          for (var pi = 0; pi < pending.length; pi++) {
            var dirPath = pending[pi] + "/save/taleFiles/vb35";
            var dir = JFile.$new(dirPath);
            if (!dir.exists()) dir.mkdirs();
            for (var i = 0; i < TAB_FILES.length; i++) {
              var dst = JFile.$new(dirPath + "/" + TAB_FILES[i] + ".png");
              if (dst.exists() && dst.length() > 100) continue;
              var ain = null, out = null, bout = null;
              try {
                ain = assets.open("taleFiles/vb35/" + TAB_FILES[i] + ".png");
                out = FOS.$new(dst);
                bout = BOS.$new(out, 16384);
                var n;
                while ((n = ain.read(buf)) > 0) bout.write(buf, 0, n);
                bout.flush(); bout.close(); ain.close();
              } catch (_) {
                try { if (bout) bout.close(); } catch (_) {}
                try { if (out) out.close(); } catch (_) {}
                try { if (ain) ain.close(); } catch (_) {}
              }
            }
          }
        } catch (_) {}
      });
      return !!globalThis.__VB_TABS_READY();
    } catch (_) { return false; }
  };
  // des le demarrage du mod (avant l ouverture du menu)
  try {
    if (typeof setImmediate === "function") setImmediate(function () { try { globalThis.__VB_ENSURE_TABS(); } catch (_) {} });
    else if (typeof setTimeout === "function") setTimeout(function () { try { globalThis.__VB_ENSURE_TABS(); } catch (_) {} }, 0);
  } catch (_) {}
})();
""")
eng = open(ENG, "r", encoding="utf-8").read().replace("\r\n", "\n").replace("\n", EOL)
out = head + eng
for bad in ["__VB_FARM", "vb_farm", "Auto Farm BRF", "Auto Move BRF"]:
    if bad in out:
        raise SystemExit("reference interdite restante: " + bad)
for bad in ['_obj_969["vb35_', "_obj_969.vb35_"]:
    if bad in out:
        raise SystemExit("cle vb35 encore enregistree dans TaleAssets: " + bad)
for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v35", "__VB_ENSURE_TABS", "__VB_TAB_EXISTS", "__VB_SAVE_BASES", "closeTrade", "lastEnemyHp", "findCoverSpot", "vb_automove_lessons.json", "VB38_TAB_SCALE", "VB38_TAB_ACTIVE", "_vbCard", "solveLead", "BRAWLERS", "chooseCore", "solveCore", "tileIsBush", "mem.hout", "collectShared"]:
    assert need in out, ("marqueur v36 manquant", need)
with open(DST, "w", encoding="utf-8", errors="surrogateescape", newline="") as f:
    f.write(out)
print("OK ->", DST, len(out), "chars ; items:", len(menu_names) + 1, "; categories:", {c: list(CAT35.values()).count(c) for c in ("Combat", "Battle", "Visual", "Lobby", "Misc")}, "; assets:", len(asset_names))
