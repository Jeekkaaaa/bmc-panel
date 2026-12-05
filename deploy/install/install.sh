#!/usr/bin/env bash
# Установка bmc-panel на Linux x86_64 с systemd: Debian и Ubuntu, Fedora и RHEL-семейство
# (Rocky, AlmaLinux, RHEL), Arch. Контейнер LXC, виртуальная машина или железо.
# Повторный запуск обновляет панель: настройки (/etc/bmc-panel.env) и данные не трогает.
#
# Переменные (все необязательны):
#   BMC_PANEL_TARBALL  готовый архив выпуска; пусто — скачать последний выпуск
#   BMC_PANEL_REPO     адрес репозитория на GitHub или GitLab, откуда качать выпуск
#   BMC_PANEL_PORT     порт панели, по умолчанию 8095
#   BMC_PANEL_SUBNETS  где искать BMC, через запятую; пусто — сети этой машины
#   BMC_PANEL_KVM      1 — ставить экран KVM (Java, Xvfb, x11vnc, net-tools), 0 — без него
set -euo pipefail

REPO=${BMC_PANEL_REPO:-https://github.com/Jeekkaaaa/bmc-panel}
TARBALL=${BMC_PANEL_TARBALL:-}
PORT=${BMC_PANEL_PORT:-8095}
SUBNETS=${BMC_PANEL_SUBNETS:-}
KVM=${BMC_PANEL_KVM:-1}
ASSET=bmc-panel-linux-amd64.tar.gz

say() { printf '\n\033[1;32m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mОшибка:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "запустите от root"
[ "$(uname -m)" = x86_64 ] || die "нужен x86_64, а здесь $(uname -m)"
command -v systemctl >/dev/null || die "нужен systemd"
# shellcheck disable=SC1091
. /etc/os-release
family=
for id in ${ID:-} ${ID_LIKE:-}; do
	case $id in
	debian | ubuntu) family=apt ;;
	fedora | rhel | centos | rocky | almalinux) family=dnf ;;
	arch) family=pacman ;;
	*) continue ;;
	esac
	break
done
[ -n "$family" ] || die "эта система не поддерживается (${PRETTY_NAME:-неизвестно что}): нужны Debian/Ubuntu, Fedora/Rocky/Alma/RHEL или Arch"

# Сеть адреса: 192.0.2.107/16 → 192.0.2.0/24. Шире /24 не берём: поиск по /16 шёл бы долго.
net_of() {
	local ip=${1%/*} len=${1#*/} a b c d n mask
	IFS=. read -r a b c d <<<"$ip"
	[ "$len" -lt 24 ] && len=24
	n=$(((a << 24) | (b << 16) | (c << 8) | d))
	mask=$(((0xFFFFFFFF << (32 - len)) & 0xFFFFFFFF))
	n=$((n & mask))
	echo "$(((n >> 24) & 255)).$(((n >> 16) & 255)).$(((n >> 8) & 255)).$((n & 255))/$len"
}

export LC_ALL=C.UTF-8 # в свежем контейнере нет локали из SSH-сессии, иначе Perl в apt сыплет предупреждениями
say "Ставлю пакеты (${PRETTY_NAME:-$ID})"
case $family in
apt)
	export DEBIAN_FRONTEND=noninteractive
	apt-get update -qq
	pkgs=(ipmitool ca-certificates curl tar iproute2)
	if [ "$KVM" = 1 ]; then
		java=openjdk-21-jre
		apt-cache show "$java" >/dev/null 2>&1 || java=openjdk-17-jre
		pkgs+=("$java" xvfb x11vnc xdotool net-tools)
	fi
	apt-get install -y -qq "${pkgs[@]}" >/dev/null
	;;
dnf)
	pkgs=(ipmitool ca-certificates curl tar iproute)
	if [ "$KVM" = 1 ]; then
		# x11vnc и xdotool в RHEL-семействе — из EPEL, в Fedora — в основном репозитории.
		if [ "${ID:-}" != fedora ] && ! rpm -q epel-release >/dev/null 2>&1; then
			dnf install -y -q epel-release >/dev/null || die "не встал EPEL: он нужен для x11vnc и xdotool (или BMC_PANEL_KVM=0)"
		fi
		# Экран KVM проверен на Java 21; в новых Fedora её уже нет — тогда самая новая из доступных.
		java=
		for j in java-21-openjdk java-25-openjdk java-latest-openjdk; do
			if dnf -q list --available "$j" >/dev/null 2>&1 || rpm -q "$j" >/dev/null 2>&1; then java=$j; break; fi
		done
		[ -n "$java" ] || die "не нашёл Java для экрана KVM (или BMC_PANEL_KVM=0)"
		[ "$java" = java-21-openjdk ] || say "Java 21 в этой системе нет, ставлю $java: экран KVM проверялся на Java 21"
		pkgs+=("$java" xorg-x11-server-Xvfb x11vnc xdotool net-tools)
	fi
	dnf install -y -q "${pkgs[@]}" >/dev/null
	;;
pacman)
	pkgs=(ipmitool ca-certificates curl tar iproute2)
	[ "$KVM" = 1 ] && pkgs+=(jre21-openjdk xorg-server-xvfb x11vnc xdotool net-tools)
	# Частичное обновление в Arch ломает систему, поэтому вместе с пакетами — обновление всей системы.
	# В свежем образе ключей pacman ещё нет.
	if ! pacman-key --list-keys >/dev/null 2>&1; then
		pacman-key --init >/dev/null 2>&1
		pacman-key --populate archlinux >/dev/null 2>&1
	fi
	# В непривилегированном контейнере песочница pacman (Landlock, пользователь alpm) не запускается.
	popts=()
	if ! pacman -Sy --noconfirm >/dev/null 2>&1; then
		pacman -Sy --noconfirm --disable-sandbox >/dev/null || die "pacman не смог обновить списки пакетов"
		popts=(--disable-sandbox)
	fi
	pacman -Su --needed --noconfirm "${popts[@]}" "${pkgs[@]}" >/dev/null
	;;
esac

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [ -z "$TARBALL" ]; then
	case $REPO in
	https://github.com/*) url="$REPO/releases/latest/download/$ASSET" ;;
	*) url="$REPO/-/releases/permalink/latest/downloads/$ASSET" ;;
	esac
	say "Скачиваю последний выпуск"
	curl -fsSL "$url" -o "$tmp/$ASSET" || die "не скачался $url"
	if curl -fsSL "$url.sha256" -o "$tmp/$ASSET.sha256" 2>/dev/null; then
		(cd "$tmp" && sha256sum -c --quiet "$ASSET.sha256") || die "сумма архива не совпала: скачалось не то или с ошибками"
	fi
	TARBALL=$tmp/$ASSET
fi
tar -xzf "$TARBALL" -C "$tmp"
src=$tmp/bmc-panel
[ -x "$src/bmc-panel" ] || die "в архиве нет bmc-panel: это не выпуск панели"
ver=$("$src/bmc-panel" version)

say "Ставлю bmc-panel $ver"
install -d -m 755 /opt/bmc-panel
install -m 755 "$src/bmc-panel" /opt/bmc-panel/bmc-panel.new
mv -f /opt/bmc-panel/bmc-panel.new /opt/bmc-panel/bmc-panel
install -d -m 700 /var/lib/bmc-panel
install -m 644 "$src/bmc-panel.service" /etc/systemd/system/bmc-panel.service
# SELinux (Fedora, RHEL): файлу из временной папки вернуть правильную метку, иначе systemd его не запустит.
command -v restorecon >/dev/null && restorecon -R /opt/bmc-panel /etc/systemd/system/bmc-panel.service >/dev/null 2>&1 || true

fresh=0
if [ ! -f /etc/bmc-panel.env ]; then
	fresh=1
	if [ -z "$SUBNETS" ]; then
		SUBNETS=$(ip -o -4 addr show scope global | awk '{print $4}' | while read -r a; do net_of "$a"; done | sort -u | paste -sd, -)
	fi
	[ -n "$SUBNETS" ] || die "не нашёл сетей этой машины: задайте BMC_PANEL_SUBNETS, например 192.0.2.0/24"
	(
		umask 077
		cat >/etc/bmc-panel.env <<ENV
# Создан установщиком $(date +%F). Все переменные — в README.
# Учётки панели и BMC не задаются здесь: их спросит мастер при первом заходе.
LISTEN=0.0.0.0:$PORT
DATA_DIR=/var/lib/bmc-panel
# Где искать BMC.
BMC_SUBNETS=$SUBNETS
# Панель открыта по http, поэтому cookie без Secure. За HTTPS (обратный прокси) поставьте 1.
COOKIE_SECURE=0
# Экран KVM в браузере: 1 — включён, 0 — выключен.
KVM=$KVM
ENV
	)
	say "Настройки записаны в /etc/bmc-panel.env (поиск BMC: $SUBNETS)"
else
	say "Настройки /etc/bmc-panel.env уже есть, оставляю как есть"
fi

# Включённый межсетевой экран (firewalld в Fedora/RHEL, ufw в Ubuntu) иначе закроет порт панели.
fwport=$(sed -n 's/^LISTEN=.*:\([0-9]*\)$/\1/p' /etc/bmc-panel.env | tail -1)
fwport=${fwport:-$PORT}
if command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then
	firewall-cmd -q --permanent --add-port="$fwport/tcp" && firewall-cmd -q --reload && say "Открыл порт $fwport в firewalld"
elif command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then
	ufw allow "$fwport/tcp" >/dev/null && say "Открыл порт $fwport в ufw"
fi

systemctl daemon-reload
systemctl enable -q bmc-panel
systemctl restart bmc-panel
port=$(sed -n 's/^LISTEN=.*:\([0-9]*\)$/\1/p' /etc/bmc-panel.env | tail -1)
port=${port:-$PORT}
base=$(sed -n 's/^BASE_PATH=//p' /etc/bmc-panel.env | tail -1)
for _ in $(seq 1 30); do
	curl -fs "http://127.0.0.1:$port$base/api/setup" >/dev/null && break
	sleep 1
done
curl -fs "http://127.0.0.1:$port$base/api/setup" >/dev/null || die "панель не ответила: journalctl -u bmc-panel -n 50"

say "Готово: bmc-panel $ver работает"
for ip in $(ip -o -4 addr show scope global | awk '{print $4}' | cut -d/ -f1); do
	echo "    http://$ip:$port$base/"
done
if [ "$fresh" = 1 ]; then
	cat <<'TXT'

Откройте адрес в браузере: мастер создаст учётку панели, найдёт BMC и проверит доступ к нему.
Пока учётка не создана, мастер открыт любому, кто зайдёт на этот адрес — пройдите его сразу.
Обновление: запустить этот же скрипт ещё раз.
TXT
else
	echo "Обновлено, настройки и данные на месте."
fi
