#!/usr/bin/env python3
# Genere patch_autododge_v45.py a partir de patch_autododge_v44.py (une seule fois).
# v45 : le diagnostic v44 montre "VB44 J0 R0 K1 F-1 L-1 W0/0 Fapi1 e16974 ..." :
#   - Java n'existe pas dans le moteur JS du jeu -> tout le code Java (extracteur de la base, copies) ne
#     tournait jamais ; __taleRead n'est pas defini non plus ;
#   - les images de base n'arrivent donc pas par Java : la base ecrit/lit save/taleFiles avec FsUtil
#     (FsUtil.File.write/read/_c1053, FsUtil._c1056._c1055/list), module JS pur (module File du moteur +
#     fonctions natives access/mkdir/opendir) ; la base telecharge aussi les images manquantes (_c2755).
#   - v45 integre les 14 PNG de Valt au script en base64 (memes octets que assets/taleFiles/<hash>.png) et
#     les ecrit nous-memes sans Java (FsUtil.File.write, repli File.write du moteur) dans save/taleFiles
#     avant la creation des onglets (et une fois juste apres le chargement via Promise.resolve().then).
#   - ligne de diagnostic a l'ecran : "VB45 Fs1 Fl1 W14/14 S16974 K1 Jundef <fin chemin>" (+ raison Java).
import base64
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "patch_autododge_v44.py"), "r", encoding="utf-8").read()
keys = json.load(open(os.path.join(HERE, "v42_assets", "keys.json"), "r", encoding="utf-8"))

s = s.replace("V44", "V45").replace("v44", "v45").replace("vb44", "vb45")


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, ("ANCRE", s.count(a), a[:110])
    s = s.replace(a, b)


# ---------- en-tete du patch ----------
a = s.index("# patch_autododge_v45.py : Velocity Brawl v45 (base v41).")
b = s.index("# v40 : recherche visible (bouton loupe en carte")
s = s[:a] + ("# patch_autododge_v45.py : Velocity Brawl v45 (base v41).\n"
             "# v45 : PNG de Valt a la place des images de BASE par le chemin des images de settings :\n"
             "#   - Java est absent du moteur JS (diagnostic v44 J0) : les 14 PNG sont integres au script en\n"
             "#     base64 (memes octets que assets/taleFiles/<hash>.png) et ecrits nous-memes avec FsUtil\n"
             "#     (FsUtil.File.write, repli File.write du moteur) dans save/taleFiles/<hash>.png, sans Java ;\n"
             "#   - ecriture juste apres le chargement (Promise.resolve().then) puis PREP avant les onglets ;\n"
             "#   - LIGNE DE DIAGNOSTIC A L'ECRAN dans le menu (label sous l'en-tete) :\n"
             "#     \"VB45 Fs1 Fl1 W14/14 S16974 K1 Jundef <fin chemin>\" ;\n"
             "#   - repli cartes v40 si un fichier manque ou si un bouton image echoue.\n") + s[b:]

# ---------- marqueurs verifies a la fin ----------
rep('"__VB_V45_KICK"', '"__VB_V45_WRITE", "var B64 = {"')

# ---------- nouveau bloc head ----------
hinfo = ",\n    ".join('"%s": ["%s", %d]' % (k, keys[k]["hash"], keys[k]["size"]) for k in sorted(keys))
hb64 = ",\n    ".join('"%s": "%s"' % (k, base64.b64encode(open(os.path.join(HERE, "v42_assets", keys[k]["hash"] + ".png"), "rb").read()).decode("ascii")) for k in sorted(keys))
V45_HEAD = r'''// ===== VB v45 : images PNG du menu = images de BASE (allmodsbutton..., searchicon, backbutton) =====
// Diagnostic v44 (capture telephone) : "VB44 J0 R0 K1 F-1 L-1 W0/0 Fapi1 e16974 ...".
//   - J0 : l'objet Java n existe pas dans le moteur JS du jeu -> Java.perform ne tourne jamais, donc ni
//     l'extracteur Java de la base, ni les copies Java des v42-v44 ;
//   - R0 : __taleRead n existe pas (defini par le meme bloc Java) ;
//   - F-1 : save/taleFiles/<hash>.png n est pas lisible par File.readAllBytes -> fichier absent ou different.
// Comment les images de base arrivent vraiment (code de la base) :
//   - la base n utilise PAS Java pour ses fichiers : elle passe par FsUtil (globalThis.FsUtil), module JS pur :
//     FsUtil.File.write(chemin, ArrayBuffer, "wb") (new File + write + close du moteur),
//     FsUtil.File.read(chemin, "rb"), FsUtil.File._c1053(chemin) (access natif + cache),
//     FsUtil._c1056._c1055(dossier) (mkdir natif), FsUtil._c1056.list(dossier) (opendir natif) ;
//   - TaleAssets._c2755 telecharge les images manquantes depuis son serveur puis les ecrit avec FsUtil.File.write ;
//   - TaleAssets._c1391(cle) renvoie vr_386 + sha256(cle)[:16] + ".png" (save/taleFiles/...).
// v45 : les 14 PNG de Valt sont integres au script en base64 (memes octets que assets/taleFiles/<hash>.png)
// et ecrits nous-memes, sans Java, avec FsUtil.File.write (repli : File.write du moteur), dans le chemin
// exact de TaleAssets._c1391(cle) : save/taleFiles/<hash>.png.
//   - ecriture une premiere fois juste apres le chargement du script (Promise.resolve().then, quand FsUtil
//     existe deja), puis PREP avant la creation des onglets (secours) ;
//   - LIGNE DE DIAGNOSTIC A L'ECRAN sous l en-tete :
//     "VB45 Fs1 Fl1 W14/14 S16974 K1 Jundef <fin chemin>" (+ " E:<erreur>" s il y a une erreur)
//     Fs=FsUtil present Fl=File present W=fichiers avec la bonne taille / 14 S=taille relue (allmodsbutton)
//     K=chemin finit par <hash>.png J=etat de Java (undef / off / ok / err:<message>) ;
//   - repli cartes v40 si un fichier manque ou si un bouton image echoue.
(function () {
  var INFO = {
    __HINFO__
  };
  // PNG de Valt (memes fichiers que assets/taleFiles/<hash>.png), encodage base64
  var B64 = {
    __HB64__
  };
  globalThis.__VB_V45_INFO = INFO;
  globalThis.__VB_V45_KEYS = Object.keys(INFO);
  var vb45Dec = {}, vb45Err = "", vb45Wrote = 0, vb45Ok = 0, vb45Tried = 0, vb45LastSrc = "";
  globalThis.__VB_V45_BASES = function () {
    try { if (typeof globalThis.__VB_SAVE_BASES === "function") return globalThis.__VB_SAVE_BASES(); } catch (_) {}
    return ["/data/user/0/com.supercell.brawlstars"]
  };
  // decodeur base64 pur JS (sans atob ni Java)
  var VB45_B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function vb45B64(s) {
    var out = [], buf = 0, bits = 0, i, c, v;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === "=") break;
      v = VB45_B64C.indexOf(c);
      if (v < 0) continue;
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((buf >> bits) & 255)
      }
    }
    return new Uint8Array(out)
  }
  function vb45Bytes(key) {
    if (!vb45Dec[key]) {
      var b = vb45B64(B64[key]);
      if (!b || b.length !== INFO[key][1]) throw new Error("base64 " + key);
      vb45Dec[key] = b
    }
    return vb45Dec[key]
  }
  // chemin officiel : table TaleAssets de la base (meme chemin que les images de settings) ; repli : chemin fixe
  globalThis.__VB_V45_RAW = function (key) {
    try {
      var ta = globalThis.TaleAssets;
      if (ta && typeof ta._c1391 === "function") {
        var p = ta._c1391(key);
        if (typeof p === "string" && p) return p
      }
    } catch (_) {}
    return null
  };
  globalThis.__VB_V45_PATH0 = function (key) {
    try {
      var info = INFO[key];
      if (!info) return null;
      var p = globalThis.__VB_V45_RAW(key);
      if (typeof p === "string" && p) return p;
      try { return globalThis.__VB_V45_BASES()[0] + "/save/taleFiles/" + info[0] + ".png" } catch (_) {}
      return null
    } catch (_) { return null }
  };
  function vb45HasFs() {
    try { return !!(globalThis.FsUtil && globalThis.FsUtil.File && typeof globalThis.FsUtil.File.write === "function") } catch (_) {}
    return false
  }
  function vb45HasFile() {
    try { return (typeof File !== "undefined") } catch (_) {}
    return false
  }
  // taille lue par le module File du moteur (File.readAllBytes, synchrone, sans Java) ; -1 si absent ou erreur
  function vb45Fsize(p) {
    try {
      if (typeof File !== "undefined" && typeof File.readAllBytes === "function") {
        var b = File.readAllBytes(p);
        if (b) return b.byteLength
      }
    } catch (_) {}
    return -1
  }
  // ecrit un fichier : FsUtil.File.write de la base (module File du moteur + cache), repli File.write direct
  function vb45WriteFile(path, bytes) {
    var buf = bytes.buffer ? bytes.buffer : bytes;
    var fu = globalThis.FsUtil;
    if (fu && fu.File && typeof fu.File.write === "function") {
      fu.File.write(path, buf, "wb");
      return "FsUtil"
    }
    if (typeof File !== "undefined") {
      var f = new File(path, "wb");
      f.write(buf);
      try { f.flush() } catch (_) {}
      try { f.close() } catch (_) {}
      return "File"
    }
    throw new Error("ni FsUtil ni File")
  }
  function vb45Mkdir(path) {
    try {
      var fu = globalThis.FsUtil;
      var d = path.slice(0, path.lastIndexOf("/"));
      if (fu && fu._c1056 && typeof fu._c1056._c1055 === "function") fu._c1056._c1055(d)
    } catch (_) {}
  }
  // etat exact de Java pour le diagnostic : "undef", "off", "ok", "err:<message>"
  function vb45JavaState() {
    try {
      if (typeof Java === "undefined") return "undef";
      if (!Java) return "off";
      var av = false;
      try { av = !!Java.available } catch (e) { return "err:" + String(e && e.message || e).slice(0, 24) }
      if (!av) return "off";
      try { Java.use("java.lang.Object"); return "ok" } catch (e) { return "err:" + String(e && e.message || e).slice(0, 24) }
    } catch (e) { return "err:" + String(e && e.message || e).slice(0, 24) }
  }
  // WRITE : ecrit les 14 PNG de Valt (base64) dans save/taleFiles/<hash>.png via FsUtil (sans Java), puis relit
  globalThis.__VB_V45_WRITE = function () {
    vb45Ok = 0; vb45Wrote = 0; vb45Tried = 0; vb45Err = ""; vb45LastSrc = "";
    var ks = globalThis.__VB_V45_KEYS, i;
    try {
      var c = globalThis.__fsExistsCache;
      if (c && typeof c.clear === "function") c.clear()
    } catch (_) {}
    for (i = 0; i < ks.length; i++) {
      var k = ks[i], info = INFO[k];
      var p = null;
      try { p = globalThis.__VB_V45_PATH0(k) } catch (_) {}
      if (!p) { if (!vb45Err) vb45Err = "chemin " + k; continue }
      var b = null;
      try { b = vb45Bytes(k) } catch (e) { if (!vb45Err) vb45Err = String(e && e.message || e).slice(0, 32); continue }
      vb45Tried++;
      try {
        vb45Mkdir(p);
        vb45LastSrc = vb45WriteFile(p, b);
        vb45Wrote++;
        var sz = vb45Fsize(p);
        if (sz === info[1]) vb45Ok++;
        else if (!vb45Err) vb45Err = "taille " + (sz < 0 ? "?" : sz) + " " + k
      } catch (e) {
        if (!vb45Err) vb45Err = String(e && e.message || e).slice(0, 32)
      }
    }
    try { globalThis.__VB_V45_REPORT("write") } catch (_) {}
    return vb45Ok
  };
  // PREP : ecriture (secours) juste avant de creer les onglets
  globalThis.__VB_V45_PREP = function () {
    try { globalThis.__VB_V45_WRITE() } catch (_) {}
  };
  // chemin utilisable pour un bouton image : fichier lisible (taille > 0), sinon null -> cartes v40
  globalThis.__VB_V45_PATH = function (key) {
    try {
      var info = INFO[key];
      if (!info) return null;
      var p = globalThis.__VB_V45_PATH0(key);
      if (typeof p !== "string" || !p) return null;
      if (vb45Fsize(p) > 0) return p;
      // File.readAllBytes absent ou erreur : existence par access natif (FsUtil.File._c1053)
      try {
        var fu = globalThis.FsUtil;
        if (fu && fu.File && typeof fu.File._c1053 === "function" && fu.File._c1053(p)) return p
      } catch (_) {}
      return null
    } catch (_) { return null }
  };
  globalThis.__VB_V45_PATHS = function () {
    try {
      var defs = [
        ["allmodsbutton", "allmodsbuttonenabled"],
        ["combatbutton", "combatbuttonenabled"],
        ["battlebutton", "battlebuttonenabled"],
        ["visualbutton", "visualbuttonenabled"],
        ["lobbybutton", "lobbybuttonenabled"],
        ["miscbutton", "miscbuttonenabled"]
      ];
      var out = [];
      for (var i = 0; i < defs.length; i++) {
        var off = globalThis.__VB_V45_PATH(defs[i][0]);
        var on = globalThis.__VB_V45_PATH(defs[i][1]);
        if (!off || !on) return null;
        out.push([off, on])
      }
      return out
    } catch (_) { return null }
  };
  // diagnostic court affiche dans le menu (ligne sous l en-tete)
  globalThis.__VB_V45_DIAGSTR = function () {
    try {
      var k = "allmodsbutton", info = INFO[k], p = globalThis.__VB_V45_PATH0(k);
      var sz = vb45Fsize(p);
      var okPath = (typeof p === "string" && p.slice(-(info[0].length + 4)) === info[0] + ".png") ? 1 : 0;
      var tail = (typeof p === "string") ? p.slice(-12) : "null";
      return "VB45 Fs" + (vb45HasFs() ? 1 : 0) + " Fl" + (vb45HasFile() ? 1 : 0) +
        " W" + vb45Ok + "/" + vb45Tried + " S" + sz + " K" + okPath + " J" + vb45JavaState() +
        (vb45Err ? " E:" + vb45Err : "") + " " + tail
    } catch (_) { return "VB45 err" }
  };
  // rapport complet : vb45_diag.txt dans save/ (FsUtil, sans Java) + Toast seulement si Java existe
  globalThis.__VB_V45_REPORT = function (tag) {
    try {
      var ks = globalThis.__VB_V45_KEYS, lines = [], i;
      lines.push("vb45 " + (tag || "") + " t=" + Date.now());
      lines.push(globalThis.__VB_V45_DIAGSTR());
      lines.push("src=" + vb45LastSrc + " fsutil=" + vb45HasFs() + " file=" + vb45HasFile() + " java=" + vb45JavaState() + " typeofJava=" + (typeof Java));
      for (i = 0; i < ks.length; i++) {
        var k = ks[i], info = INFO[k], p = null, sz = -1;
        try { p = globalThis.__VB_V45_PATH0(k) } catch (_) {}
        try { sz = vb45Fsize(p) } catch (_) {}
        lines.push(k + " " + (p || "null") + " F=" + sz + " want=" + info[1])
      }
      var txt = lines.join("\n") + "\n";
      try {
        var fu = globalThis.FsUtil;
        if (fu && fu.File && typeof fu.File.write === "function") {
          var base = globalThis.__VB_V45_BASES()[0];
          var b = [];
          for (i = 0; i < txt.length; i++) b.push(txt.charCodeAt(i) & 255);
          fu.File.write(base + "/save/vb45_diag.txt", new Uint8Array(b).buffer, "wb")
        }
      } catch (_) {}
      try {
        if (vb45JavaState() === "ok") {
          var J = Java, msg = globalThis.__VB_V45_DIAGSTR();
          var ctx = J.use("android.app.ActivityThread").currentApplication().getApplicationContext();
          var Toast = J.use("android.widget.Toast");
          var JStr = J.use("java.lang.String");
          J.scheduleOnMainThread(function () {
            try { Toast.makeText(ctx, JStr.$new(msg), 1).show() } catch (_) {}
          })
        }
      } catch (_) {}
      return true
    } catch (_) { return false }
  };
  // des que le script a fini de charger (FsUtil est defini plus bas dans le script) : on ecrit les 14 PNG
  try {
    Promise.resolve().then(function () { try { globalThis.__VB_V45_WRITE() } catch (_) {} })
  } catch (_) {}
})();'''.replace("__HINFO__", hinfo).replace("__HB64__", hb64)

a = s.index('head = head + norm(r"""// ===== VB v45 : images PNG du menu')
b = s.index('""")\n', a) + len('""")\n')
s = s[:a] + 'head = head + norm(r"""' + V45_HEAD + '""")\n' + s[b:]

open(os.path.join(HERE, "patch_autododge_v45.py"), "w", encoding="utf-8", newline="\n").write(s)
print("OK -> patch_autododge_v45.py", len(s), "chars")
