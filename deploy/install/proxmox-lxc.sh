#!/usr/bin/env bash
# Создаёт на хосте Proxmox VE контейнер LXC (Debian) и ставит в него bmc-panel.
# Запуск на хосте от root. Вопросы с ответами по умолчанию; без вопросов — BMC_PANEL_YES=1.
#
# Переменные (все необязательны):
#   CTID, CT_HOSTNAME, CT_STORAGE, CT_DISK (ГБ), CT_CORES, CT_MEMORY (МБ),
#   CT_BRIDGE, CT_IP (dhcp или 192.0.2.50/24), CT_GW, CT_VLAN, CT_TEMPLATE_STORAGE
#   и переменные install.sh: BMC_PANEL_SUBNETS, BMC_PANEL_KVM, BMC_PANEL_PORT, BMC_PANEL_REPO
set -euo pipefail

REPO=${BMC_PANEL_REPO:-https://github.com/Jeekkaaaa/bmc-panel}
here=$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || echo .)

say() { printf '\n\033[1;32m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mОшибка:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "запустите от root на хосте Proxmox"
command -v pct >/dev/null && command -v pveam >/dev/null || die "pct не найден: это не хост Proxmox VE"

ask() { # ask ПЕРЕМЕННАЯ "Вопрос" ЗНАЧЕНИЕ_ПО_УМОЛЧАНИЮ
	local var=$1 q=$2 def=$3 v
	if [ -n "${!var:-}" ]; then return; fi
	if [ "${BMC_PANEL_YES:-0}" = 1 ] || [ ! -t 0 ]; then
		printf -v "$var" '%s' "$def"
		return
	fi
	read -r -p "$q [$def]: " v
	printf -v "$var" '%s' "${v:-$def}"
}

# Хранилище по умолчанию: сначала тонкие тома и ZFS, потом обычные каталоги; сетевые (NFS, CIFS) не берём.
def_storage=$(pvesm status -content rootdir 2>/dev/null | awk '
	NR > 1 && $3 == "active" {
		r = ($2 ~ /^(zfspool|lvmthin|lvm|rbd)$/) ? 1 : ($2 ~ /^(dir|btrfs)$/) ? 2 : 0
		if (r && (!best || r < best)) { best = r; name = $1 }
	}
	END { print name }')
ask CTID "Номер контейнера" "$(pvesh get /cluster/nextid)"
ask CT_HOSTNAME "Имя контейнера" "bmc-panel"
ask CT_STORAGE "Хранилище диска" "${def_storage:-local-lvm}"
ask CT_DISK "Диск, ГБ" 8
ask CT_CORES "Ядер" 2
ask CT_MEMORY "Память, МБ" 1024
ask CT_BRIDGE "Сетевой мост" vmbr0
ask CT_IP "Адрес (dhcp или 192.0.2.50/24)" dhcp
if [ "$CT_IP" != dhcp ]; then ask CT_GW "Шлюз" ""; fi
ask CT_VLAN "VLAN (пусто — без VLAN)" ""
ask CT_TEMPLATE_STORAGE "Хранилище шаблонов" local

pct status "$CTID" >/dev/null 2>&1 && die "контейнер $CTID уже есть: выберите другой номер"

say "Ищу шаблон Debian"
pveam update >/dev/null || true
tmpl=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-13-standard_.*_amd64' | sort -V | tail -1)
[ -n "$tmpl" ] || tmpl=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-12-standard_.*_amd64' | sort -V | tail -1)
[ -n "$tmpl" ] || die "не нашёл шаблон Debian 12/13 (pveam available)"
if ! pveam list "$CT_TEMPLATE_STORAGE" | grep -q "$tmpl"; then
	say "Скачиваю шаблон $tmpl"
	pveam download "$CT_TEMPLATE_STORAGE" "$tmpl" >/dev/null
fi

net="name=eth0,bridge=$CT_BRIDGE,ip=$CT_IP"
[ -n "${CT_GW:-}" ] && net+=",gw=$CT_GW"
[ -n "${CT_VLAN:-}" ] && net+=",tag=$CT_VLAN"

say "Создаю контейнер $CTID ($CT_HOSTNAME)"
pct create "$CTID" "$CT_TEMPLATE_STORAGE:vztmpl/$tmpl" \
	--hostname "$CT_HOSTNAME" --cores "$CT_CORES" --memory "$CT_MEMORY" --swap 512 \
	--rootfs "$CT_STORAGE:$CT_DISK" --net0 "$net" \
	--unprivileged 1 --features nesting=1 --onboot 1 --ostype debian \
	--description "bmc-panel — панель управления BMC" >/dev/null
pct start "$CTID"

say "Жду сеть в контейнере"
for _ in $(seq 1 60); do
	pct exec "$CTID" -- getent hosts deb.debian.org >/dev/null 2>&1 && break
	sleep 2
done
pct exec "$CTID" -- getent hosts deb.debian.org >/dev/null 2>&1 || die "в контейнере $CTID нет сети или DNS: проверьте мост, адрес и шлюз"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [ -f "$here/install.sh" ]; then
	cp "$here/install.sh" "$tmp/install.sh"
else
	case $REPO in
	https://github.com/*) raw="https://raw.githubusercontent.com/${REPO#https://github.com/}/main" ;;
	*) raw="$REPO/-/raw/main" ;;
	esac
	curl -fsSL "$raw/deploy/install/install.sh" -o "$tmp/install.sh" || die "не скачался install.sh"
fi
pct push "$CTID" "$tmp/install.sh" /root/bmc-panel-install.sh --perms 700

envs=()
if [ -x "$here/bmc-panel" ]; then # запущен из распакованного выпуска: ставим его же
	tar -czf "$tmp/release.tar.gz" -C "$here" --transform 's,^\.,bmc-panel,' .
	pct push "$CTID" "$tmp/release.tar.gz" /root/bmc-panel-release.tar.gz
	envs+=(BMC_PANEL_TARBALL=/root/bmc-panel-release.tar.gz)
fi
for v in BMC_PANEL_SUBNETS BMC_PANEL_KVM BMC_PANEL_PORT BMC_PANEL_REPO; do
	[ -n "${!v:-}" ] && envs+=("$v=${!v}")
done

pct exec "$CTID" -- env "${envs[@]}" bash /root/bmc-panel-install.sh
pct exec "$CTID" -- rm -f /root/bmc-panel-install.sh /root/bmc-panel-release.tar.gz

say "Контейнер $CTID готов. Консоль: pct enter $CTID"
