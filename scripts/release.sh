#!/usr/bin/env bash
# Выпуск: сборка, архив bmc-panel-linux-amd64.tar.gz, тег и выпуск с архивом в GitLab и на GitHub.
#   scripts/release.sh v1.0.0          собрать и выложить
#   scripts/release.sh v1.0.0 --local  только собрать архив в dist/
# Токен GitLab с правом api — в GITLAB_TOKEN или в файле ~/.gitlab-api-token.
# Токен GitHub с правом Contents на запись — в GITHUB_TOKEN или в ~/.github-token; без него выпуск только в GitLab.
# Тег на GitHub приносит зеркало GitLab (Settings → Repository → Mirroring repositories).
set -euo pipefail
V=${1:?версия, например v1.0.0}
[[ $V =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "версия вида v1.2.3" >&2; exit 1; }
LOCAL=${2:-}
GITLAB=${GITLAB_URL:-https://gitlab.jeekkaaaa.com}
PROJECT=${GITLAB_PROJECT:-root%2Fbmc-panel}
GITHUB_REPO=${GITHUB_REPO:-Jeekkaaaa/bmc-panel}
ASSET=bmc-panel-linux-amd64.tar.gz
cd "$(dirname "$0")/.."

if [ "$LOCAL" != --local ]; then
	[ -z "$(git status --porcelain)" ] || { echo "есть незакоммиченные изменения" >&2; exit 1; }
	[ "$(git branch --show-current)" = main ] || { echo "выпуск — только с main" >&2; exit 1; }
fi

out=dist/bmc-panel
rm -rf dist && mkdir -p "$out"
(cd web && pnpm install --frozen-lockfile >/dev/null && pnpm run build >/dev/null)
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags "-s -w -X main.version=$V" -o "$out/bmc-panel" ./cmd/bmc-panel
cp deploy/install/install.sh deploy/install/proxmox-lxc.sh deploy/bmc-panel.service deploy/bmc-panel.env.example LICENSE "$out/"
cp deploy/install/README.md "$out/УСТАНОВКА.md"
cp deploy/install/README.en.md "$out/INSTALL.md"
tar -czf "dist/$ASSET" -C dist bmc-panel
(cd dist && sha256sum "$ASSET" >"$ASSET.sha256")
echo "собран dist/$ASSET ($("$out/bmc-panel" version))"
[ "$LOCAL" = --local ] && exit 0

TOKEN=${GITLAB_TOKEN:-$(cat ~/.gitlab-api-token)}
API="$GITLAB/api/v4/projects/$PROJECT"
git tag -a "$V" -m "Выпуск $V"
git push -q origin "$V"
for f in "$ASSET" "$ASSET.sha256"; do
	curl -fsS -H "PRIVATE-TOKEN: $TOKEN" --upload-file "dist/$f" "$API/packages/generic/bmc-panel/$V/$f" >/dev/null
done
notes=$(awk -v v="$V" '$0 ~ "^## " v {f=1; next} /^## / && f {exit} f' CHANGELOG.md)
curl -fsS -H "PRIVATE-TOKEN: $TOKEN" -H "Content-Type: application/json" -X POST "$API/releases" -d "$(
	V="$V" NOTES="${notes:-Выпуск $V}" URL="$API/packages/generic/bmc-panel/$V/$ASSET" ASSET="$ASSET" python3 -c '
import json, os
a, u = os.environ["ASSET"], os.environ["URL"]
links = [{"name": a, "url": u, "direct_asset_path": "/" + a, "link_type": "package"},
         {"name": a + ".sha256", "url": u + ".sha256", "direct_asset_path": "/" + a + ".sha256", "link_type": "other"}]
print(json.dumps({"tag_name": os.environ["V"], "name": os.environ["V"], "description": os.environ["NOTES"], "assets": {"links": links}}))')" >/dev/null
echo "выпуск $V выложен: $GITLAB/root/bmc-panel/-/releases/$V"

GH_TOKEN=${GITHUB_TOKEN:-$(cat ~/.github-token 2>/dev/null || true)}
[ -n "$GH_TOKEN" ] || { echo "токена GitHub нет: выпуск только в GitLab"; exit 0; }
gh() { curl -fsS -H "Authorization: Bearer $GH_TOKEN" -H "Accept: application/vnd.github+json" "$@"; }
# Зеркало отправляет тег на GitHub; не ждём его расписания.
for id in $(curl -fsS -H "PRIVATE-TOKEN: $TOKEN" "$API/remote_mirrors" | python3 -c 'import sys,json;print(" ".join(str(m["id"]) for m in json.load(sys.stdin) if "github.com" in m["url"]))'); do
	curl -fsS -H "PRIVATE-TOKEN: $TOKEN" -X POST "$API/remote_mirrors/$id/sync" >/dev/null || true
done
for _ in $(seq 1 60); do
	gh -o /dev/null "https://api.github.com/repos/$GITHUB_REPO/git/ref/tags/$V" 2>/dev/null && break
	sleep 5
done
gh -o /dev/null "https://api.github.com/repos/$GITHUB_REPO/git/ref/tags/$V" || { echo "тег $V не дошёл до GitHub за 5 минут: проверьте зеркало" >&2; exit 1; }
rid=$(gh -X POST "https://api.github.com/repos/$GITHUB_REPO/releases" -d "$(
	V="$V" NOTES="${notes:-Выпуск $V}" python3 -c 'import json,os;print(json.dumps({"tag_name":os.environ["V"],"name":os.environ["V"],"body":os.environ["NOTES"]}))')" |
	python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')
for f in "$ASSET" "$ASSET.sha256"; do
	gh -H "Content-Type: application/octet-stream" --data-binary "@dist/$f" \
		"https://uploads.github.com/repos/$GITHUB_REPO/releases/$rid/assets?name=$f" >/dev/null
done
echo "выпуск $V на GitHub: https://github.com/$GITHUB_REPO/releases/tag/$V"
