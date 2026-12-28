import hashlib, json, os, sys, zipfile
APK = "C:/Users/Valentin/Downloads/velocity-brawl-v52-signed.apk"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js_local = open(os.path.join(ROOT, "build", "libflint_v52.js"), "rb").read()
keys = json.load(open(os.path.join(ROOT, "v42_assets", "keys.json"), "r", encoding="utf-8"))
z = zipfile.ZipFile(APK)
names = z.namelist()
dups = sorted(set(n for n in names if names.count(n) > 1))
print("entries=%d dups=%r" % (len(names), dups))
js_apk = z.read("lib/arm64-v8a/libflint.js.so")
print("js %s size=%d/%d" % ("OK" if js_apk == js_local else "DIFF", len(js_apk), len(js_local)))
ok = 0
for k, v in sorted(keys.items()):
    nm = "assets/taleFiles/%s.png" % v["hash"]
    want = open(os.path.join(ROOT, "v42_assets", v["hash"] + ".png"), "rb").read()
    got = z.read(nm)
    if got == want:
        ok += 1
    else:
        print("PNG DIFF", k, nm)
print("png %d/14" % ok)
print("sha256 apk", hashlib.sha256(open(APK, "rb").read()).hexdigest())
