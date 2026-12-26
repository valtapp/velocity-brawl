#!/usr/bin/env python3
# repack_safe.py base.apk new_js dst.apk
# Recopie l'APK en remplacant lib/arm64-v8a/libflint.js.so, retire
# libanode_autododge.so et l'ancienne signature v1. Ecrit les entrees en memoire
# (writestr) pour eviter les data descriptors.
import os
import re
import sys
import zipfile

src, js_path, dst = sys.argv[1:4]
SIG_RE = re.compile(r"^META-INF/([^/]+\.(SF|RSA|DSA|EC)|MANIFEST\.MF)$", re.I)
JS_ENTRY = "lib/arm64-v8a/libflint.js.so"
SO_ENTRY = "lib/arm64-v8a/libanode_autododge.so"

with open(js_path, "rb") as f:
    js_data = f.read()

if os.path.exists(dst):
    os.remove(dst)
tmp = dst + ".tmp"
zin = zipfile.ZipFile(src, "r")
zout = zipfile.ZipFile(tmp, "w", allowZip64=True)

def clone_info(i, compress=None):
    ni = zipfile.ZipInfo(i.filename, i.date_time)
    ni.compress_type = i.compress_type if compress is None else compress
    ni.external_attr = i.external_attr
    ni.internal_attr = i.internal_attr
    ni.create_system = i.create_system
    ni.flag_bits = 0
    return ni

count = 0
for info in zin.infolist():
    name = info.filename
    if SIG_RE.match(name) or name == SO_ENTRY:
        continue
    if name == JS_ENTRY:
        zout.writestr(clone_info(info, zipfile.ZIP_STORED), js_data)
        count += 1
        continue
    data = zin.read(info)
    zout.writestr(clone_info(info), data)
    count += 1

zin.close()
zout.close()
os.replace(tmp, dst)
print("OK entries=%d size=%d -> %s" % (count, os.path.getsize(dst), dst))
