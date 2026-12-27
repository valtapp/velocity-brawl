#!/usr/bin/env python3
# fast_build.py : build rapide d'APK Velocity Brawl.
# Usage : python fast_build.py <template.apk> <js_file> <dst_unsigned.apk>
#   EXTRA_ASSETS=<dossier png>  (optionnel) : ajoute les images sous assets/taleFiles/vb31/
#   EXTRA_PREFIX=assets/taleFiles/vb31  (optionnel) : prefixe des images ajoutees
#
# Principe : le template est un APK deja aligne (zipalign -P 16 4) et signe (v2+v3).
# On recopie les entrees telles quelles (octets compresses ou stockes bruts, sans
# recompresser), sauf lib/arm64-v8a/libflint.js.so qui est remplace par le nouveau JS.
# L'alignement (4 octets ; 16 Ko pour les .so non compresses) est recalcule par un
# remplissage dans l'extra field local. La signature de l'ancien APK est ignoree :
# il faut re-signer ensuite (apksigner, meme keystore).
import os
import struct
import sys
import time
import zlib

JS_ENTRY = b"lib/arm64-v8a/libflint.js.so"
ALIGN_SO = 16384
ALIGN_DEFAULT = 4
CHUNK = 8 * 1024 * 1024


def align_pad(pos, hdr_len, extra_len, align):
    return (-(pos + hdr_len + extra_len)) % align


def find_eocd(f, size):
    f.seek(size - 65557)
    tail = f.read(65557)
    k = tail.rfind(b"PK\x05\x06")
    if k < 0:
        raise SystemExit("EOCD introuvable")
    return size - 65557 + k, struct.unpack("<4sHHHHIIH", tail[k:k + 22])


def read_cd(f, cdo, cds):
    f.seek(cdo)
    cd = f.read(cds)
    out = []
    i = 0
    while i < len(cd):
        (sig, vm, vn, fl, meth, tm, dt, crc, cs, us, fnl, exl, cml, dk, ia, ea, lo) = struct.unpack("<4sHHHHHHIIIHHHHHII", cd[i:i + 46])
        if sig != b"PK\x01\x02":
            raise SystemExit("entree centrale invalide")
        nm = cd[i + 46:i + 46 + fnl]
        cdx = cd[i + 46 + fnl:i + 46 + fnl + exl]
        cmt = cd[i + 46 + fnl + exl:i + 46 + fnl + exl + cml]
        out.append(dict(vm=vm, vn=vn, flags=fl, method=meth, time=tm, date=dt, crc=crc, csize=cs, usize=us, name=nm, cdx=cdx, comment=cmt, ia=ia, ea=ea, lo=lo))
        i += 46 + fnl + exl + cml
    return out


def main():
    t0 = time.time()
    if len(sys.argv) < 4:
        raise SystemExit(__doc__ or "usage: fast_build.py template.apk js dst_unsigned.apk")
    template, js_path, dst = sys.argv[1:4]
    extra_dir = os.environ.get("EXTRA_ASSETS", "")
    extra_prefix = os.environ.get("EXTRA_PREFIX", "assets/taleFiles/vb31")
    # images a injecter : si le nom existe deja dans le template (ex. images de base taleFiles/<hash>.png),
    # l entree est REMPLACEE (pas de doublon dans l APK) ; sinon elle est ajoutee a la fin.
    extra_files = {}
    if extra_dir and os.path.isdir(extra_dir):
        for fn in sorted(os.listdir(extra_dir)):
            if fn.lower().endswith(".png"):
                nm = (extra_prefix.rstrip("/") + "/" + fn).encode("utf-8")
                with open(os.path.join(extra_dir, fn), "rb") as f:
                    extra_files[nm] = f.read()
    with open(js_path, "rb") as f:
        js = f.read()
    js_crc = zlib.crc32(js) & 0xFFFFFFFF
    jsz = len(js)

    size = os.path.getsize(template)
    fin = open(template, "rb")
    eocd_off, (sig, d1, d2, cnt1, cnt2, cds, cdo, cl) = find_eocd(fin, size)
    entries = read_cd(fin, cdo, cds)
    if cnt1 != len(entries):
        raise SystemExit("nombre d'entrees incohérent")

    tmp = dst + ".tmp"
    fout = open(tmp, "wb", buffering=CHUNK)
    pos = 0
    new_cd = []
    replaced = 0
    copied_bytes = 0
    seen_js = False

    def w(b):
        nonlocal pos
        fout.write(b)
        pos += len(b)

    for e in entries:
        nm = e["name"]
        hdr_start = pos
        fin.seek(e["lo"])
        lh = fin.read(30)
        (lsig, lvn, lfl, lmeth, ltm, ldt, lcrc, lcs, lus, lfnl, lextl) = struct.unpack("<4sHHHHHIIIHH", lh)
        if lsig != b"PK\x03\x04" or lfnl != len(nm):
            raise SystemExit("en-tete local invalide: %r" % nm)
        if lfl & 0x8:
            raise SystemExit("data descriptor non gere: %r" % nm)
        lname = fin.read(lfnl)
        lext = fin.read(lextl)
        data_off = e["lo"] + 30 + lfnl + lextl
        csize = e["csize"]

        if nm == JS_ENTRY:
            seen_js = True
            replaced += 1
            method = 0
            crc, cs, us = js_crc, jsz, jsz
            flags = e["flags"] & ~0x8
            pad = align_pad(pos, 30 + len(nm), 0, ALIGN_SO)
            extra = b"\x00" * pad
            w(struct.pack("<4sHHHHHIIIHH", b"PK\x03\x04", e["vn"], flags, method, e["time"], e["date"], crc, cs, us, len(nm), len(extra)))
            w(nm)
            w(extra)
            w(js)
            new_cd.append(dict(e, flags=flags, method=method, crc=crc, csize=cs, usize=us, cdx=b"", lo=hdr_start))
            continue

        if nm in extra_files:
            data = extra_files.pop(nm)
            replaced += 1
            crc = zlib.crc32(data) & 0xFFFFFFFF
            flags = e["flags"] & ~0x8
            pad = align_pad(pos, 30 + len(nm), 0, ALIGN_DEFAULT)
            extra = b"\x00" * pad
            w(struct.pack("<4sHHHHHIIIHH", b"PK\x03\x04", e["vn"], flags, 0, e["time"], e["date"], crc, len(data), len(data), len(nm), len(extra)))
            w(nm)
            w(extra)
            w(data)
            new_cd.append(dict(e, flags=flags, method=0, crc=crc, csize=len(data), usize=len(data), cdx=b"", lo=hdr_start))
            continue

        # entree inchangee : copie brute des donnees
        lext_keep = lext
        if e["method"] == 0:
            align = ALIGN_SO if nm.endswith(b".so") else ALIGN_DEFAULT
            pad = align_pad(pos, 30 + len(nm), 0, align)
            extra = b"\x00" * pad
        else:
            extra = lext_keep
        w(struct.pack("<4sHHHHHIIIHH", b"PK\x03\x04", lvn, lfl, lmeth, ltm, ldt, lcrc, lcs, lus, len(nm), len(extra)))
        w(nm)
        w(extra)
        cd_lo = hdr_start
        fin.seek(data_off)
        remain = csize
        while remain > 0:
            buf = fin.read(min(CHUNK, remain))
            if not buf:
                raise SystemExit("lecture tronquee: %r" % nm)
            fout.write(buf)
            pos += len(buf)
            remain -= len(buf)
        copied_bytes += csize
        new_cd.append(dict(e, method=lmeth, crc=lcrc, csize=lcs, usize=lus, cdx=b"", lo=cd_lo))

    if not seen_js:
        raise SystemExit("entree JS absente du template")

    # images supplementaires (optionnel) : seulement celles qui n ont pas remplace une entree existante
    added = 0
    if extra_files:
        for nm, data in extra_files.items():
            hdr_start = pos
            pad = align_pad(pos, 30 + len(nm), 0, ALIGN_DEFAULT)
            extra = b"\x00" * pad
            w(struct.pack("<4sHHHHHIIIHH", b"PK\x03\x04", 20, 0, 0, 0, 0, zlib.crc32(data) & 0xFFFFFFFF, len(data), len(data), len(nm), len(extra)))
            w(nm)
            w(extra)
            lo = hdr_start
            w(data)
            new_cd.append(dict(vm=(3 << 8) | 20, vn=20, flags=0, method=0, time=0, date=0, crc=zlib.crc32(data) & 0xFFFFFFFF, csize=len(data), usize=len(data), name=nm, cdx=b"", comment=b"", ia=0, ea=0o100644 << 16, lo=lo))
            added += 1

    # repertoire central
    cd_start = pos
    for e in new_cd:
        nm = e["name"]
        w(struct.pack("<4sHHHHHHIIIHHHHHII", b"PK\x01\x02", e["vm"], e["vn"], e["flags"], e["method"], e["time"], e["date"], e["crc"], e["csize"], e["usize"], len(nm), 0, len(e["comment"]), 0, e["ia"], e["ea"], e["lo"]))
        w(nm)
        w(e["comment"])
    cd_size = pos - cd_start
    n = len(new_cd)
    w(struct.pack("<4sHHHHIIH", b"PK\x05\x06", 0, 0, n, n, cd_size, cd_start, 0))
    fout.flush()
    fout.close()
    fin.close()
    os.replace(tmp, dst)
    dt = time.time() - t0
    print("FAST OK entries=%d js=%d (remplace=%d, ajoutes=%d) copie=%.0f Mo taille=%d en %.1f s -> %s" % (
        n, jsz, replaced, added, copied_bytes / 1048576.0, os.path.getsize(dst), dt, dst))


if __name__ == "__main__":
    main()
