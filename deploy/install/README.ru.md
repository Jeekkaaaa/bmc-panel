# Установка bmc-panel

**Русский** · [English](README.md)

Панель ставится в отдельный контейнер LXC на хосте Proxmox VE или в готовую систему Linux на x86_64 с systemd.
После установки откройте адрес панели: мастер создаст учётку панели, найдёт BMC и проверит доступ к нему.
Одна панель — один сервер.

## На хосте Proxmox

Скрипт спросит номер и имя контейнера, хранилище, сеть (ответы по умолчанию подходят в большинстве случаев),
скачает шаблон Debian, создаст непривилегированный контейнер (2 ядра, 1 ГБ, 8 ГБ диска) и поставит в него панель.

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/proxmox-lxc.sh)"
```

Из скачанного выпуска — то же без интернета для самой панели:

```bash
tar -xzf bmc-panel-linux-amd64.tar.gz && bash bmc-panel/proxmox-lxc.sh
```

Без вопросов: `BMC_PANEL_YES=1 CT_IP=192.0.2.50/24 CT_GW=192.0.2.1 bash proxmox-lxc.sh`.
Все переменные перечислены в начале скрипта.

Контейнеру нужен доступ к BMC: UDP 623 (IPMI), TCP 443 (веб) и 7578/7582 (экран KVM).
Удобнее всего поставить контейнер в ту же сеть, что и BMC. Тогда поиск увидит и MAC-адрес BMC.

## В готовой системе Linux

Проверено на Debian 12/13, Ubuntu 24.04, Fedora 44, Rocky Linux 9 и Arch Linux; подходят и родственные им системы
(AlmaLinux, RHEL, Linux Mint и так далее). Пакеты ставятся через apt, dnf или pacman, смотря что есть в системе.

```bash
curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/install.sh | bash
```

или из распакованного выпуска: `BMC_PANEL_TARBALL=bmc-panel-linux-amd64.tar.gz bash bmc-panel/install.sh`.

Установщик ставит `ipmitool`, для экрана KVM — Java, Xvfb, x11vnc, xdotool и net-tools (`BMC_PANEL_KVM=0` — без экрана;
на RHEL-подобных системах для них подключается EPEL, а в Fedora без Java 21 берётся более новая — экран KVM проверялся на Java 21),
кладёт панель в `/opt/bmc-panel`, данные — в `/var/lib/bmc-panel`, настройки — в `/etc/bmc-panel.env`,
включает службу `bmc-panel` и открывает порт в firewalld или ufw, если они включены. Сети для поиска BMC берутся из адресов машины (`BMC_PANEL_SUBNETS` — задать свои).

## После установки

- Пройдите мастер сразу: пока учётки панели нет, его может пройти любой, кто откроет адрес.
- Панель слушает http на порту 8095. Наружу её стоит выпускать только через обратный прокси с HTTPS;
  тогда в `/etc/bmc-panel.env` поставьте `COOKIE_SECURE=1`, а для пути вроде `/bmc/` — `BASE_PATH=/bmc`.
- Обновление — кнопкой на странице «Обновление панели» (панель сама проверяет выпуски раз в 6 часов и показывает пометку в шапке) или запуском `install.sh` ещё раз: настройки и данные останутся. Если выпуск меняет службу systemd или пакеты, об этом скажет его описание, и тогда нужен `install.sh`.
- Удаление: `systemctl disable --now bmc-panel`, удалить `/opt/bmc-panel`, `/var/lib/bmc-panel`, `/etc/bmc-panel.env`
  и `/etc/systemd/system/bmc-panel.service` — или удалить контейнер целиком.

## Выпуск (для разработчика)

`scripts/release.sh v1.2.3` собирает архив и выкладывает выпуск в GitLab и на GitHub; `--local` — только архив в `dist/`.
Разработка идёт в GitLab, GitHub — его зеркало: ветка main и теги приходят туда сами.
Установщик качает архив по постоянной ссылке последнего выпуска, поэтому новых действий после выпуска не нужно.
