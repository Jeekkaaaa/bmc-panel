# Установка bmc-panel

Панель ставится в отдельный контейнер LXC на хосте Proxmox VE или в любой Debian 12/13 на x86_64.
После установки откройте адрес панели: мастер создаст учётку панели, найдёт BMC и проверит доступ к нему.
Одна панель — один сервер.

## На хосте Proxmox

Скрипт спросит номер и имя контейнера, хранилище, сеть (ответы по умолчанию подходят в большинстве случаев),
скачает шаблон Debian, создаст непривилегированный контейнер (2 ядра, 1 ГБ, 8 ГБ диска) и поставит в него панель.

```bash
bash -c "$(curl -fsSL https://gitlab.jeekkaaaa.com/root/bmc-panel/-/raw/main/deploy/install/proxmox-lxc.sh)"
```

Из скачанного выпуска — то же без интернета для самой панели:

```bash
tar -xzf bmc-panel-linux-amd64.tar.gz && bash bmc-panel/proxmox-lxc.sh
```

Без вопросов: `BMC_PANEL_YES=1 CT_IP=10.0.0.50/24 CT_GW=10.0.0.1 bash proxmox-lxc.sh`.
Все переменные перечислены в начале скрипта.

Контейнеру нужен доступ к BMC: UDP 623 (IPMI), TCP 443 (веб) и 7578/7582 (экран KVM).
Удобнее всего поставить контейнер в ту же сеть, что и BMC. Тогда поиск увидит и MAC-адрес BMC.

## В готовом Debian

```bash
curl -fsSL https://gitlab.jeekkaaaa.com/root/bmc-panel/-/raw/main/deploy/install/install.sh | bash
```

или из распакованного выпуска: `BMC_PANEL_TARBALL=bmc-panel-linux-amd64.tar.gz bash bmc-panel/install.sh`.

Установщик ставит `ipmitool`, для экрана KVM — Java, Xvfb, x11vnc и xdotool (`BMC_PANEL_KVM=0` — без экрана),
кладёт панель в `/opt/bmc-panel`, данные — в `/var/lib/bmc-panel`, настройки — в `/etc/bmc-panel.env`,
включает службу `bmc-panel`. Сети для поиска BMC берутся из адресов машины (`BMC_PANEL_SUBNETS` — задать свои).

## После установки

- Пройдите мастер сразу: пока учётки панели нет, его может пройти любой, кто откроет адрес.
- Панель слушает http на порту 8095. Наружу её стоит выпускать только через обратный прокси с HTTPS;
  тогда в `/etc/bmc-panel.env` поставьте `COOKIE_SECURE=1`, а для пути вроде `/bmc/` — `BASE_PATH=/bmc`.
- Обновление — запустить `install.sh` ещё раз: настройки и данные останутся.
- Удаление: `systemctl disable --now bmc-panel`, удалить `/opt/bmc-panel`, `/var/lib/bmc-panel`, `/etc/bmc-panel.env`
  и `/etc/systemd/system/bmc-panel.service` — или удалить контейнер целиком.

## Выпуск (для разработчика)

`scripts/release.sh v1.2.3` собирает архив и выкладывает выпуск в GitLab; `--local` — только архив в `dist/`.
Установщик качает архив по постоянной ссылке последнего выпуска, поэтому новых действий после выпуска не нужно.
