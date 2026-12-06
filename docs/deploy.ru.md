# Развёртывание

**Русский** · [English](deploy.md)

Обычный путь — установщик: [deploy/install/README.ru.md](../deploy/install/README.ru.md). Здесь — что он ставит
и как устроена панель на машине, если ставить или обновлять вручную.

Панель удобно держать в контейнере LXC на том же узле Proxmox, где стоит плата. Если узел выключен,
панель недоступна вместе с ним; для управления питанием в этом случае остаётся родной веб BMC.

## Контейнер

- Debian 12/13, 2 ядра, 1 ГБ памяти + 512 МБ swap, 8 ГБ диска, без привилегий, nesting, автозапуск.
- Сеть, из которой виден BMC: UDP 623, TCP 443 и 7578/7582. Лучше всего — та же сеть, что у BMC.
- Пакеты: `ipmitool`, для экрана KVM — `xvfb x11vnc xdotool net-tools openjdk-21-jre` (Java с поддержкой окон, не headless; `net-tools` даёт `ifconfig`, без него JViewer не получает видео).
  Для папки образов — `samba`, для правил доступа — `nftables`.

## Файлы

| Где | Что |
|---|---|
| `/opt/bmc-panel/bmc-panel` | исполняемый файл (интерфейс вшит) |
| `/etc/bmc-panel.env` | настройки и пароли, права 600; образец `deploy/bmc-panel.env.example` |
| `/etc/systemd/system/bmc-panel.service` | служба, `deploy/bmc-panel.service` |
| `/var/lib/bmc-panel` | база SQLite, папка экрана KVM, образы ISO |
| `/etc/nftables.conf` | по желанию: кто может открыть порт 8095 и 445, `deploy/bmc-panel.nft` |
| `/etc/samba/smb.conf` | по желанию: папка образов `[media]` только для чтения, `deploy/smb.conf`; см. `docs/media.ru.md` |

## Доступ

Панель слушает http на порту 8095. Наружу — только через обратный прокси с HTTPS: в `/etc/bmc-panel.env`
поставьте `COOKIE_SECURE=1`, а если панель открывается не с корня — `BASE_PATH`, например `/bmc`.

## Обновление

Запустить установщик ещё раз (`install.sh`) — настройки и данные останутся. Вручную, из исходников:

```bash
cd web && pnpm run build && cd ..
CGO_ENABLED=0 go build -o bmc-panel ./cmd/bmc-panel
scp bmc-panel root@<адрес панели>:/opt/bmc-panel/bmc-panel.new
ssh root@<адрес панели> 'mv /opt/bmc-panel/bmc-panel.new /opt/bmc-panel/bmc-panel && systemctl restart bmc-panel'
```

Перезапуск обрывает открытый экран KVM. BMC держит оборванный сеанс экрана; если после перезапуска экран остаётся
чёрным с «0 fps», помогает сохранить службу KVM на странице «Службы» без изменений: BMC перезапустит свой сервис экрана.
