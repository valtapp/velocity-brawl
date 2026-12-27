#!/usr/bin/env python3
# Genere patch_autododge_v37.py a partir de patch_autododge_v36.py (une seule fois).
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v36.py"), "r", encoding="utf-8").read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)

# --- en-tete ---
rep("# patch_autododge_v36.py : Velocity Brawl v36.\n# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur v35 conserve.\n",
    "# patch_autododge_v37.py : Velocity Brawl v37 (base v36).\n"
    "# Base v30 (build/libflint_v30.js) : grille et style v30 conserves, moteur d'esquive v37 (work_autododge/engine_v35)\n"
    "# et cerveau Auto Move v29 (work_automove/brain_v29_automove) integres.\n"
    "# v37 A : les images des onglets colores ne sont plus verifiees avec File.exists() (absent du File de Frida ->\n"
    "#   le test echouait toujours et le menu retombait sur les anciens onglets). Verification via java.io.File\n"
    "#   (exists/isFile/length), extraction autonome assets/taleFiles/vb35 -> save/taleFiles/vb35 au demarrage\n"
    "#   du mod (setImmediate) et a nouveau au premier affichage du menu si les images manquent ; repli inchange.\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v36.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v37.js")')
rep('ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v36.js")',
    'ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v37.js")')

# --- bloc moteur fige : en-tete v37 ---
rep("// ===== Velocity Brawl v36 : moteur d'esquive fige sur la fusion Anode + Velocity =====",
    "// ===== Velocity Brawl v37 : moteur d'esquive fige sur la fusion Anode + Velocity =====")

# --- grille : verification fiable + extraction autonome ---
old_bases = """    function vb35TabPath(name) {
      let bases;
      try { bases = vb35SaveBases(); } catch (_) { return null; }
      for (let i = 0; i < bases.length; i++) {
        const p = bases[i] + "/save/taleFiles/vb35/" + name + ".png";
        try {
          if (typeof File === "undefined") continue;
          const f = new File(p, "r");
          if (f && typeof f.exists === "function" && f.exists()) return p
        } catch (_) {}
      }
      return null
    }
"""
new_bases = """    function vb35TabExists(p) {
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
"""
rep(old_bases, new_bases)
rep("""    function vb35SaveBases() {
      const out = [];""",
    """    function vb35SaveBases() {
      // VB v37 : memes bases que l extraction autonome (globalThis.__VB_SAVE_BASES)
      try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
      const out = [];""")
rep("""    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      const vb35Paths = [];""",
    """    let vb35TabsMode = "none";
    let vb35ColoredStarted = false;
    try {
      // VB v37 : images absentes -> extraction immediate (une fois) depuis assets/taleFiles/vb35, puis nouvelle verification
      let vb35Need = false;
      for (let i = 0; i < tabDefs.length; i++) {
        if (!vb35TabPath(tabDefs[i][2]) || !vb35TabPath(tabDefs[i][2] + "enabled")) { vb35Need = true; break; }
      }
      if (vb35Need && typeof globalThis.__VB_ENSURE_TABS === "function") {
        try { globalThis.__VB_ENSURE_TABS(); } catch (_) {}
      }
      const vb35Paths = [];""")

# --- helper top-level v37 (extraction + verification) insere en fin de head ---
TABS_HELPER = r'''// ===== VB v37 : images des onglets colores (extraction autonome + verification fiable) =====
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
'''
rep('''head = js[:i]
eng = open(ENG, "r", encoding="utf-8").read().replace("\\r\\n", "\\n").replace("\\n", EOL)
out = head + eng
''', '''head = js[:i] + norm(r"""''' + TABS_HELPER + '''""")
eng = open(ENG, "r", encoding="utf-8").read().replace("\\r\\n", "\\n").replace("\\n", EOL)
out = head + eng
''')

# --- marqueurs attendus ---
rep('for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v35"]:',
    'for need in ["__VB_SET_AUTODODGE", "__VB_AUTODODGE_PATH", "vb35TabPath", "legacyDefs", "tale_extract_done_v35", '
    '"__VB_ENSURE_TABS", "__VB_TAB_EXISTS", "__VB_SAVE_BASES", "closeTrade", "lastEnemyHp", "findCoverSpot", "vb_automove_lessons.json"]:')

open(os.path.join(HERE, "patch_autododge_v37.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK patch_autododge_v37.py", len(s))
