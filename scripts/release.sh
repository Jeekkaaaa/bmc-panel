#!/usr/bin/env bash
# Выпуск: сборка, архив bmc-panel-linux-amd64.tar.gz, тег и выпуск в GitLab с архивом.
#   scripts/release.sh v1.0.0          собрать и выложить
#   scripts/release.sh v1.0.0 --local  только собрать архив в dist/
# Токен GitLab с правом api — в GITLAB_TOKEN или в файле ~/.gitlab-api-token.
set -euo pipefail
V=${1:?версия, например v1.0.0}
[[ $V =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "версия вида v1.2.3" >&2; exit 1; }
LOCAL=${2:-}
GITLAB=${GITLAB_URL:-https://gitlab.jeekkaaaa.com}
PROJECT=${GITLAB_PROJECT:-root%2Fbmc-panel}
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
