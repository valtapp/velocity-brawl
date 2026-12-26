#!/usr/bin/env python3
# repack_apk.py src.apk new_js so_file dst_unsigned.apk
# Recopie l'APK source en remplacant lib/arm64-v8a/libflint.js.so, en ajoutant
# lib/arm64-v8a/libanode_autododge.so et en retirant l'ancienne signature v1.
import os
import re
import shutil
import sys
import zipfile

src, js_path, so_path, dst = sys.argv[1:5]
SLIM = os.environ.get("SLIM", "") == "1"
SIG_RE = re.compile(r"^META-INF/([^/]+\.(SF|RSA|DSA|EC)|MANIFEST\.MF)$", re.I)
JS_ENTRY = "lib/arm64-v8a/libflint.js.so"
SO_ENTRY = "lib/arm64-v8a/libanode_autododge.so"

with open(js_path, "rb") as f:
    js_data = f.read()
so_data = None
if so_path != "-":
    with open(so_path, "rb") as f:
        so_data = f.read()

if os.path.exists(dst):
    os.remove(dst)

tmp = dst + ".tmp"
zin = zipfile.ZipFile(src, "r")
zout = zipfile.ZipFile(tmp, "w", allowZip64=True)

def clone_info(i):
    ni = zipfile.ZipInfo(i.filename, i.date_time)
    ni.compress_type = i.compress_type
    ni.external_attr = i.external_attr
    ni.internal_attr = i.internal_attr
    ni.create_system = i.create_system
    ni.flag_bits = i.flag_bits & ~0x8  # pas de data descriptor
    return ni

count = 0
for info in zin.infolist():
    name = info.filename
    if SIG_RE.match(name):
        continue
    ni = clone_info(info)
    if name == JS_ENTRY:
        ni.compress_type = zipfile.ZIP_DEFLATED if SLIM else zipfile.ZIP_STORED
        zout.writestr(ni, js_data)
        count += 1
        continue
    if name == SO_ENTRY:
        continue
    if SLIM and (name.startswith("lib/") or re.match(r"classes\d*\.dex$", name)):
        ni.compress_type = zipfile.ZIP_DEFLATED
    with zin.open(info) as fi, zout.open(ni, "w", force_zip64=True) as fo:
        shutil.copyfileobj(fi, fo, 4 * 1024 * 1024)
    count += 1

# ajoute la lib Anode (si fournie)
if so_data is not None:
    ni = zipfile.ZipInfo(SO_ENTRY, (2026, 12, 25, 12, 0, 0))
    ni.compress_type = zipfile.ZIP_STORED
    ni.external_attr = 0o100644 << 16
    ni.create_system = 3
    zout.writestr(ni, so_data)
    count += 1

zin.close()
zout.close()
os.replace(tmp, dst)
print("OK entries=%d size=%d -> %s" % (count, os.path.getsize(dst), dst))
