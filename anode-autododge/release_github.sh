#!/usr/bin/env bash
# release_github.sh <tag> <apk> <notes.md>
# Publie l'APK en Release GitHub sur valtapp/velocity-brawl (asset telechargeable depuis le telephone).
# Le jeton GitHub est lu dans l'URL du remote du clone local (jamais affiche).
set -e
TAG="$1"; APK="$2"; NOTES="$3"
REPO="valtapp/velocity-brawl"
REPO_DIR="C:/Users/Valentin/AppData/Local/Temp/vb-repo"
if [ -z "$GITHUB_TOKEN" ]; then
  GITHUB_TOKEN="$(git -C "$REPO_DIR" remote get-url origin | sed -E 's#https://([^@]*)@github.com/.*#\1#')"
fi
API="https://api.github.com/repos/$REPO"
NAME="$(basename "$APK")"
AUTH="Authorization: Bearer $GITHUB_TOKEN"
ACC="Accept: application/vnd.github+json"

# 1. release (creee si absente)
CODE=$(curl -s -o build/release_create.json -w "%{http_code}" -X POST -H "$AUTH" -H "$ACC" "$API/releases" \
  -d "$(python - "$TAG" "$NOTES" <<'PY'
import json,sys
tag,notes=sys.argv[1],sys.argv[2]
body=open(notes,encoding='utf-8').read()
print(json.dumps({"tag_name":tag,"name":"Velocity Brawl "+tag,"body":body,"draft":False,"prerelease":False}))
PY
)")
if [ "$CODE" = "422" ] || [ "$CODE" = "409" ]; then
  CODE=$(curl -s -o build/release_create.json -w "%{http_code}" -H "$AUTH" -H "$ACC" "$API/releases/tags/$TAG")
fi
echo "release http=$CODE"
[ "$CODE" = "200" ] || [ "$CODE" = "201" ] || { cat build/release_create.json; exit 1; }
RID=$(python -c "import json;print(json.load(open('build/release_create.json'))['id'])")
UURL=$(python -c "import json;print(json.load(open('build/release_create.json'))['upload_url'].split('{')[0])")
echo "release id=$RID"
echo "page=https://github.com/$REPO/releases/tag/$TAG"

# 2. si un asset du meme nom existe deja, on le retire (permet de relancer)
for AID in $(curl -s -H "$AUTH" -H "$ACC" "$API/releases/$RID/assets" | python -c "import json,sys
try:
  d=json.load(sys.stdin)
  print(' '.join(str(a['id']) for a in d if a['name']=='$NAME'))
except Exception: pass"); do
  curl -s -o /dev/null -X DELETE -H "$AUTH" -H "$ACC" "$API/releases/assets/$AID"
  echo "ancien asset $AID retire"
done

# 3. envoi de l'APK
SIZE=$(stat -c %s "$APK")
echo "upload $NAME size=$SIZE"
S=$(date +%s)
CODE=$(curl -sS --retry 3 --retry-delay 5 -o build/release_upload.json -w "%{http_code}" -X POST \
  -H "$AUTH" -H "$ACC" -H "Content-Type: application/octet-stream" -H "Content-Length: $SIZE" \
  --data-binary @"$APK" "$UURL?name=$NAME")
echo "upload http=$CODE en $(( $(date +%s) - S )) s"
python - <<'PY'
import json
try:
  a=json.load(open('build/release_upload.json'))
  print('asset:', a.get('name'), 'size=', a.get('size'), 'state=', a.get('state'), 'url=', a.get('browser_download_url'))
except Exception as e:
  print('reponse illisible', e, open('build/release_upload.json').read()[:500])
PY
[ "$CODE" = "201" ] || exit 1
echo "RELEASE DONE"
