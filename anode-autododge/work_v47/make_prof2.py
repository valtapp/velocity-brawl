src = open('brain_prof.js', encoding='utf-8').read()
def rep(a, b):
    global src
    assert src.count(a) == 1, (src.count(a), a[:80])
    src = src.replace(a, b)
rep("    var sig = 17;\n    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;\n",
    "    var sig = 17, tsig = 17;\n    sig = (sig * 31 + (stx | 0)) | 0; sig = (sig * 31 + (sty | 0)) | 0;\n")
# after sig fully computed, compare tsig: build tsig = same mixing without stx/sty -> easiest: recompute using stored final sig? add separate accumulation alongside
rep("    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;\n",
    "    sig = (sig * 31 + (hasTarget ? 1 : 0)) | 0; sig = (sig * 31 + (killF ? 1 : 0)) | 0; sig = (sig * 31 + (reloading ? 1 : 0)) | 0;\n    tsig = (sig - 0) | 0;\n")
open('brain_prof2.js', 'w', encoding='utf-8', newline='\n').write(src)
print('ok')
