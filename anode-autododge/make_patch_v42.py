#!/usr/bin/env python3
# Genere patch_autododge_v42.py a partir de patch_autododge_v41.py (une seule fois).
# v42 : les PNG de Valt remplacent les images de BASE que le telephone affiche deja (onglets d'origine
#       allmodsbutton / combatbutton / ... / searchicon / backbutton) :
#         - meme cle, meme nom hache (sha256(cle)[:16].png), meme dossier save/taleFiles/ que les images de base ;
#         - meme format PNG (IHDR, sRGB 01, pHYs 3780, IDAT, IEND ; RGBA 8 bits, 306x123 et 78x81) ;
#         - chemins lus dans la table de la base (TaleAssets._c1391), sans ajout de cle au runtime ;
#         - copie Java au demarrage qui ECRASE le vieux fichier si sa taille n'est pas celle de l'image v42,
#           puis verification java.io.File (existe + taille exacte) avant d'afficher le bouton PNG ;
#         - diagnostic lisible par MTP : /sdcard/Download/vb42_diag.txt (+ dossier externe de l appli).
#       Repli inchange : cartes _c1564 v40 (jamais de bouton invisible).
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v41.py"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:90])
    s = s.replace(a, b)


# ---------- en-tete + chemins ----------
rep("# patch_autododge_v41.py : Velocity Brawl v41 (base v40).\n"
    "# v41 : les VRAIES images PNG de Valt servent dans le menu (6 onglets, loupe Recherche, fleche Retour) via le\n"
    "#   mecanisme d images de la base (assets/taleFiles/<sha256(cle)[:16]>.png -> save/taleFiles/ -> table\n"
    "#   TaleAssets (_c2748) -> _c1561/_c1390). Repli : cartes v40 -> images vb35 -> anciens onglets.\n",
    "# patch_autododge_v42.py : Velocity Brawl v42 (base v41).\n"
    "# v42 : les PNG de Valt remplacent les images de BASE que le telephone affiche deja (memes cles, memes noms\n"
    "#   haches, meme dossier save/taleFiles/, meme format PNG que allmodsbutton / ... / searchicon / backbutton\n"
    "#   -> boutons _c1561/_c1390 de la base). Copie Java qui ecrase l ancienne image + verification taille exacte\n"
    "#   avant d afficher le PNG ; repli : cartes v40 (jamais de bouton invisible).\n")
rep('DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v41.js")',
    'DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "build", "libflint_v42.js")')
rep('ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v41.js")',
    'ENG = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "js", "engine_v42.js")')
rep("// ===== Velocity Brawl v41 : moteur d'esquive fige sur la fusion Anode + Velocity =====",
    "// ===== Velocity Brawl v42 : moteur d'esquive fige sur la fusion Anode + Velocity =====")

# ---------- liste de marqueurs verifies a la fin du patch ----------
rep('"__VB_V41_PATHS", "__VB_V41_PATH", "__VB_V41_ENSURE", "__VB_V41_REGISTER", "_vbPng", "vb41_tab_all", "vb41_search", "vb41_back", ".tale_extract_done_v41"',
    '"__VB_V42_PATHS", "__VB_V42_PATH", "__VB_V42_OK", "__VB_V42_RAW", "__VB_V42_ENSURE", "__VB_V42_DIAG", "_vbPng", "vb42:init", "searchicon", "backbutton", "tale_extract_done_v42", ".tale_extract_done_v42"')

# ---------- sentinelle de l extracteur : _v42 ----------
rep('var SENTINEL = DEST_DIR + "/.tale_extract_done_v41";',
    'var SENTINEL = DEST_DIR + "/.tale_extract_done_v42";')
rep('"tale_extract_done_v41"', '"tale_extract_done_v42"')

# ---------- renommage des globales v41 -> v42 dans les reps ----------
s = s.replace("__VB_V41_", "__VB_V42_")

# ---------- cles de la base dans les onglets + loupe + retour ----------
for old, new in [
    ("vb41_tab_all", "allmodsbutton"),
    ("vb41_tab_combat", "combatbutton"),
    ("vb41_tab_battle", "battlebutton"),
    ("vb41_tab_visual", "visualbutton"),
    ("vb41_tab_lobby", "lobbybutton"),
    ("vb41_tab_misc", "miscbutton"),
]:
    # 1 occurrence dans les onglets + 1 dans l ancien bloc head (remplace plus bas)
    assert 1 <= s.count('"' + old + '"') <= 2, ("cle onglet", old, s.count('"' + old + '"'))
    s = s.replace('"' + old + '"', '"' + new + '"')
for old, new in [
    ('__VB_V42_PATH("vb41_search")', '__VB_V42_PATH("searchicon")'),
    ('__VB_V42_PATH("vb41_back")', '__VB_V42_PATH("backbutton")'),
    ('"vb41:init"', '"vb42:init"'),
    ('"vb41:" + (isOn', '"vb42:" + (isOn'),
]:
    assert s.count(old) == 1, ("ancre v41", old, s.count(old))
    s = s.replace(old, new)
rep('VB v41 : onglets en VRAIES images PNG (mecanisme TaleAssets de la base) =====',
    'VB v42 : onglets en VRAIES images PNG (memes cles que les images de base : allmodsbutton...) =====')
rep('VB v41 : onglet en image PNG', 'VB v42 : onglet en image PNG')
rep('VB v41 : bouton Recherche = image PNG loupe + libelle',
    'VB v42 : bouton Recherche = image PNG loupe (cle de base searchicon) + libelle')
rep('VB v41 : bouton retour = image PNG fleche + libelle',
    'VB v42 : bouton retour = image PNG fleche (cle de base backbutton) + libelle')
rep('VB v41 : bouton loupe PNG', 'VB v42 : bouton loupe PNG')
rep('PNG v41 manquent', 'PNG v42 manquent')

# ---------- nouveau bloc head (remplace tout le bloc v41) ----------
hinfo = ",\n    ".join('"%s": ["%s", %d]' % (k, keys[k]["hash"], keys[k]["size"]) for k in sorted(keys))
V42_HEAD = r'''// ===== VB v42 : images PNG du menu (memes images de BASE que celles qui s affichent deja : allmodsbutton...) =====
// Constat v41 : les cles vb41_* ajoutees au runtime (table TaleAssets._c2749 + liste _c2748) et les PNG v41
// (sans chunks sRGB/pHYs) ne s affichaient pas, alors que les PNG de base (allmodsbutton, searchicon, tsp*icon...)
// s affichent (onglets d origine, icones du menu/settings). Ici on reprend EXACTEMENT le mecanisme de la base :
//   - memes cles que la base (allmodsbutton, ..., searchicon, backbutton), deja dans _obj_969 / _obj_2601 ;
//   - meme nom de fichier dans assets/taleFiles/ et save/taleFiles/ : sha256(cle)[:16].png ;
//   - meme format PNG que les images de base (IHDR, sRGB 01, pHYs 3780, IDAT, IEND ; RGBA 8 bits) ;
//   - chemin lu par TaleAssets._c1391(cle), sans aucune modification de la table au runtime ;
//   - au demarrage (et si besoin avant d afficher), les 14 PNG sont ECRITS par Java dans save/taleFiles/
//     (ecrase le vieux fichier de base si sa taille n est pas celle de l image v42), puis relus par java.io.File :
//     le bouton PNG n est cree que si le fichier existe avec la taille exacte (sinon repli cartes v40).
// Diagnostic lisible par MTP : /sdcard/Download/vb42_diag.txt (+ dossier externe de l appli).
(function () {
  var INFO = {
    __HINFO__
  };
  globalThis.__VB_V42_INFO = INFO;
  globalThis.__VB_V42_KEYS = Object.keys(INFO);
  globalThis.__VB_V42_BASES = function () {
    try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
    return ["/data/user/0/com.supercell.brawlstars"]
  };
  // chemin officiel : table TaleAssets de la base (comme pour allmodsbutton) ; repli : chemin fixe de la table
  globalThis.__VB_V42_RAW = function (key) {
    try {
      var ta = globalThis.TaleAssets;
      if (ta && typeof ta._c1391 === "function") {
        var p = ta._c1391(key);
        if (typeof p === "string" && p) return p
      }
    } catch (_) {}
    try {
      var info = INFO[key];
      if (info) return globalThis.__VB_V42_BASES()[0] + "/save/taleFiles/" + info[0] + ".png"
    } catch (_) {}
    return null
  };
  // le fichier est-il celui de la v42 ? (existe + taille exacte ; java.io.File comme __taleBoot)
  globalThis.__VB_V42_OK = function (key) {
    try {
      var info = INFO[key];
      if (!info) return false;
      var p = globalThis.__VB_V42_RAW(key);
      if (!p) return false;
      if (typeof Java !== "undefined" && Java && Java.available) {
        var jf = Java.use("java.io.File").$new(p);
        return !!(jf.exists() && jf.isFile() && jf.length() === info[1])
      }
      if (typeof globalThis.__VB_TAB_EXISTS === "function") return !!globalThis.__VB_TAB_EXISTS(p);
      try {
        if (typeof File !== "undefined" && typeof File === "function") {
          var f0 = new File(p, "r");
          if (f0 && typeof f0.exists === "function") {
            var ok0 = !!f0.exists();
            try { if (typeof f0.close === "function") f0.close(); } catch (_) {}
            return ok0
          }
        }
      } catch (_) {}
    } catch (_) {}
    return false
  };
  // ecrit (ou ecrase) assets/taleFiles/<hash>.png -> <base>/save/taleFiles/<hash>.png pour les 14 images
  globalThis.__VB_V42_ENSURE = function () {
    try {
      var ks = globalThis.__VB_V42_KEYS, bases = globalThis.__VB_V42_BASES(), need = false, i;
      for (i = 0; i < ks.length; i++) { if (!globalThis.__VB_V42_OK(ks[i])) { need = true; break } }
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
          for (var bi = 0; bi < bases.length; bi++) {
            var dirPath = bases[bi] + "/save/taleFiles";
            var dir = JFile.$new(dirPath);
            if (!dir.exists()) dir.mkdirs();
            for (var j = 0; j < ks.length; j++) {
              var info = INFO[ks[j]];
              var dst = JFile.$new(dirPath + "/" + info[0] + ".png");
              if (dst.exists() && dst.length() === info[1]) continue;
              var ain = null, out = null, bout = null;
              try {
                ain = assets.open("taleFiles/" + info[0] + ".png");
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
          }
        } catch (_) {}
      });
      return true
    } catch (_) { return false }
  };
  // chemin pret a l affichage (fichier v42 verifie), sinon null -> repli cartes
  globalThis.__VB_V42_PATH = function (key) {
    try {
      if (!globalThis.__VB_V42_OK(key)) { globalThis.__VB_V42_ENSURE() }
      if (globalThis.__VB_V42_OK(key)) return globalThis.__VB_V42_RAW(key)
    } catch (_) {}
    return null
  };
  // 6 onglets : [[image normale, image active], ...] ; null si une image manque ou n est pas la bonne
  globalThis.__VB_V42_PATHS = function () {
    try {
      var defs = [
        ["allmodsbutton", "allmodsbuttonenabled"],
        ["combatbutton", "combatbuttonenabled"],
        ["battlebutton", "battlebuttonenabled"],
        ["visualbutton", "visualbuttonenabled"],
        ["lobbybutton", "lobbybuttonenabled"],
        ["miscbutton", "miscbuttonenabled"]
      ];
      var miss = false, i;
      for (i = 0; i < defs.length; i++) {
        if (!globalThis.__VB_V42_OK(defs[i][0]) || !globalThis.__VB_V42_OK(defs[i][1])) { miss = true; break }
      }
      if (miss) globalThis.__VB_V42_ENSURE();
      var out = [];
      for (i = 0; i < defs.length; i++) {
        var off = globalThis.__VB_V42_PATH(defs[i][0]);
        var on = globalThis.__VB_V42_PATH(defs[i][1]);
        if (!off || !on) return null;
        out.push([off, on])
      }
      return out
    } catch (_) { return null }
  };
  // diagnostic : etat des 14 fichiers pour chaque base (lisible par MTP dans /sdcard/Download/vb42_diag.txt)
  globalThis.__VB_V42_DIAG = function (tag) {
    try {
      if (typeof Java === "undefined" || !Java || !Java.available) return false;
      Java.perform(function () {
        try {
          var ctx = Java.use("android.app.ActivityThread").currentApplication().getApplicationContext();
          if (!ctx) return;
          var ks = globalThis.__VB_V42_KEYS, bases = globalThis.__VB_V42_BASES(), lines = [], i, bi;
          lines.push("vb42 " + (tag || "") + " t=" + Date.now());
          lines.push("TaleAssets=" + (!!globalThis.TaleAssets) + " bases=" + bases.join(","));
          for (i = 0; i < ks.length; i++) {
            var k = ks[i], info = INFO[k], raw = null, ex = false, len = -1;
            try { raw = globalThis.__VB_V42_RAW(k); } catch (_) {}
            try { var jf = Java.use("java.io.File").$new(raw); ex = jf.exists(); len = jf.length(); } catch (_) {}
            lines.push(k + " " + (raw || "null") + " exists=" + ex + " len=" + len + " want=" + info[1])
          }
          var txt = lines.join("\n") + "\n";
          var bytes = Java.use("java.lang.String").$new(txt).getBytes("UTF-8");
          var targets = [];
          try {
            var ext = ctx.getExternalFilesDir(null);
            if (ext) targets.push(ext.getAbsolutePath() + "/vb42_diag.txt")
          } catch (_) {}
          targets.push("/sdcard/Download/vb42_diag.txt");
          for (var t = 0; t < targets.length; t++) {
            try {
              var f = Java.use("java.io.File").$new(targets[t]);
              var fos = Java.use("java.io.FileOutputStream").$new(f);
              fos.write(bytes); fos.flush(); fos.close()
            } catch (_) {}
          }
        } catch (_) {}
      });
      return true
    } catch (_) { return false }
  };
  // au demarrage du mod : ecriture/ecrasement des 14 PNG + diagnostic
  try {
    var vb42boot = function () {
      try { globalThis.__VB_V42_ENSURE(); } catch (_) {}
      try { globalThis.__VB_V42_DIAG("boot"); } catch (_) {}
    };
    if (typeof setImmediate === "function") setImmediate(vb42boot);
    else if (typeof setTimeout === "function") setTimeout(vb42boot, 0)
  } catch (_) {}
})();'''.replace("__HINFO__", hinfo)

start = s.index('head = head + norm(r"""// ===== VB v41 : images PNG du menu')
end = s.index('""")\n', start) + len('""")\n')
s = s[:start] + 'head = head + norm(r"""' + V42_HEAD + '""")\n' + s[end:]

open(os.path.join(HERE, "patch_autododge_v42.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v42.py", len(s), "chars")
