# API панели

**Русский** · [English](api.md)

HTTP + JSON, всё под `/api`. Вход — cookie `bmcpanel_session` (HttpOnly, SameSite=Strict). Без входа любой адрес, кроме `/api/session`, `/api/login`, `/api/setup` и `/api/setup/account`, отвечает 401.

Ошибки: код 4xx/5xx и тело `{"error": "текст для человека"}`. Действия, которые меняют сервер или BMC, пишутся в журнал панели.

## Вход

| Метод | Адрес | Тело | Ответ |
|---|---|---|---|
| GET | `/api/session` | — | `{"user": "admin", "totp": true}` или 401 `{"totp": true, "setup": false}` |
| POST | `/api/login` | `{"password": "…", "code": "123456", "user": "admin"}` | 204, ставит cookie. `user` необязателен. 409 — учётки ещё нет. 429 после 5 ошибок за 10 минут |
| POST | `/api/logout` | — | 204 |

`totp` — нужен ли одноразовый код (задан `PANEL_TOTP_SECRET` или включён в мастере либо на странице «Учётка»). `setup: true` — учётки панели нет, открыть мастер.

## Учётка панели

| Метод | Адрес | Тело | Ответ |
|---|---|---|---|
| GET | `/api/account` | — | `{"user", "env", "totp", "totpEnv", "minLen", "sessions": [{"id", "current", "created", "ip", "agent"}]}` |
| PUT | `/api/account/password` | `{"current", "password"}` | 204, остальные сеансы завершены; 400 — текущий пароль не подошёл; 409 — учётка из окружения |
| PUT | `/api/account/user` | `{"name"}` | 204; 409 — учётка из окружения |
| POST | `/api/account/totp` | `{"password"}` | `{"secret", "otpauth", "qr"}` (`qr` — PNG в data:); коды ещё не включены |
| POST | `/api/account/totp/confirm` | `{"code"}` | 204 — коды включены; 400 — код не подошёл |
| DELETE | `/api/account/totp` | `{"password", "code"}` | 204 — коды выключены |
| DELETE | `/api/account/sessions/{id}` | `{}` | 204; свой сеанс так не завершить (400) |
| DELETE | `/api/account/sessions` | `{}` | 204 — завершены все, кроме своего |

`env` — пароль задан в окружении (`PANEL_PASSWORD`, `PANEL_PASSWORD_HASH`), `totpEnv` — коды заданы `PANEL_TOTP_SECRET`: такие панель не меняет. Проверки пароля считаются вместе с неудачными входами (429 после 5 ошибок за 10 минут). Сеанс хранит время входа, адрес и User-Agent; `id` — начало хеша токена. Потерян телефон с кодами — на машине панели `bmc-panel totp-off` (папка данных из `DATA_DIR`, иначе `/var/lib/bmc-panel`).

## Первичная настройка

Подробно — [setup.md](setup.ru.md). Первые два адреса открыты без входа.

| Метод | Адрес | Тело | Ответ |
|---|---|---|---|
| GET | `/api/setup` | — | `{"account", "bmc", "needed", "subnets", "fake"}` |
| POST | `/api/setup/account` | `{"user", "password", "totp": bool}` | 200, ставит cookie; при `totp` — `{"totpSecret", "otpauth"}`. 409 — учётка уже есть |
| POST | `/api/setup/totp` | `{"code"}` | 204 — коды включены; 400 — код не подошёл |
| GET | `/api/setup/scan` | — | `{"running", "done", "total", "subnets", "found": [{"ip", "mac", "title", "vendor", "web", "kvm", "ms", "known"}]}` |
| POST | `/api/setup/scan` | `{}` | 204, поиск начат заново |
| DELETE | `/api/setup/scan` | — | 204, поиск остановлен |
| POST | `/api/setup/check` | `{"host", "user", "password"}` | 204, проверка начата; 409 — уже идёт |
| GET | `/api/setup/check` | — | `{"running", "host", "user", "ok", "seconds", "steps": [{"key", "title", "state", "detail", "value"}], "info": {"mac", "product", "serial"}}`; `state`: wait, run, ok, warn, fail, skip |
| GET | `/api/server` | — | `{"name", "atx": "auto\|on\|off", "atxActive", "product"}` |
| PUT | `/api/server` | `{"name", "atx"}` | 204; пустое поле не меняется |
| POST | `/api/setup/bmc` | `{"name"}` | 204 — учётка BMC сохранена и панель на неё переключилась; 409 — нет прошедшей проверки |

## Состояние

`GET /api/state` — опрашивается раз в 5 секунд.

```json
{
  "bmc": {"host": "192.0.2.107", "reachable": true, "lastOk": "2026-12-04T11:40:00Z", "error": "", "fake": false},
  "power": "on",
  "chassis": {"powerOn": true, "policy": "always-on", "lastEvent": "command", "intrusion": false,
              "driveFault": false, "fanFault": true, "powerFault": false, "powerOnHours": 56716},
  "health": [
    {"key": "cpu", "title": "Процессоры", "status": "ok", "text": "2 исправны"}
  ],
  "overall": "ok"
}
```

`status` везде: `ok`, `warn`, `crit`, `off` (не отслеживается / нет данных). `overall` — худший из `health`.
Ключи `health`: `cpu`, `memory`, `cooling`, `temps`, `voltages`, `disks`, `psu`, `chassis`.

## Датчики

`GET /api/sensors`

```json
[{"name": "CPU1 Temp", "kind": "temp", "value": 41, "unit": "°C", "status": "ok",
  "hidden": false, "note": "", "thresholds": {"lnr": null, "lc": null, "lnc": null, "unc": 103, "uc": 110, "unr": 115}}]
```

`kind`: `temp`, `fan`, `volt`, `power`, `current`, `other`. `hidden` — датчик скрыт в панели (ложный для ATX-сборки, пустой слот или разъём вентилятора, который не крутился за время хранения истории, или скрыт вручную), `note` — почему.

`original` — исходные пороги датчика: `{"thresholds": {…}, "since": "2026-12-05T14:37:09Z"}`. Заводские значения IPMI не отдаёт, поэтому панель запоминает пороги, какими увидела их в первый раз (при опросе или перед первой правкой), и больше их не меняет (таблица `sensor_baseline`). Поля нет, пока панель датчик ещё не опросила. Вернуть исходные — тот же `PUT /api/sensors/thresholds` с `original.thresholds`.

`GET /api/history?names=CPU1%20Temp,CPU2%20Temp&period=6h` — `period`: `1h`, `6h`, `24h`, `7d`.

```json
{"series": [{"name": "CPU1 Temp", "unit": "°C", "points": [[1796380000, 41.0]]}]}
```

`points` — `[unix-секунды, значение]`, `null` — пропуск.

`PUT /api/sensors/thresholds` — `{"name": "CPU1 Temp", "thresholds": {…}}`.
`PUT /api/sensors/hidden` — `{"name": "System Fan1", "hidden": true}` (хранится в панели, BMC не меняет).

## Состав железа

Состав читается через веб BMC и хранится в панели: у BMC он спрашивается раз в сутки или по кнопке. `readAt` — когда прочитан.

`POST /api/inventory/refresh` — перечитать сейчас.

`GET /api/inventory`

```json
{"product": "RD450x", "serial": "AB12CD34", "board": "…", "firmware": "2.36", "fwBuild": "Nov 27 2018 15:42:02",
 "cpus": [{"socket": 1, "present": true, "model": "Xeon E5-2698 v4", "mhz": 2200}],
 "dimms": [{"slot": "CPU1 A0", "present": true, "sizeGb": 16, "vendor": "Hynix", "mhz": 1867, "temp": 40}],
 "disks": [{"bay": 3, "present": true, "vendor": "Seagate", "model": "ST1000VX000-1CU162", "serial": "Z1D5NVPP"}],
 "pcie": [{"slot": 3, "present": true, "vendorId": 9798, "deviceId": 20488, "name": "Kingston NVMe"}]}
```

## Питание

`POST /api/power` — `{"action": "on|soft|reset|cycle|off", "confirm": "…"}`.
`confirm`: для `off` — имя сервера `RD450x` (без учёта регистра), для остальных — `"yes"`. Иначе 400.

`POST /api/identify` — `{"seconds": 60}`, `0` — погасить.
`PUT /api/policy` — `{"policy": "always-on|previous|always-off"}`.

## Загрузка

`GET /api/boot` → `{"device": "none|disk|pxe|cdrom|bios", "persistent": false, "uefi": false}`.
`PUT /api/boot` — то же тело.

## События BMC

`GET /api/events`

```json
{"used": 39, "capacity": 3640, "offsetMin": 240,
 "items": [{"id": 703, "time": "2026-12-03T00:23:08Z", "sensor": "SYS PWR Status", "message": "Питание выключено",
            "original": "Power Unit SYS PWR Status | Power off/down | Asserted",
            "severity": "info", "known": false, "note": "", "asserted": true, "threshold": "Lower Non-critical"}]}
```

Время записей переведено из пояса BMC в UTC на `offsetMin`. `severity`: `crit`, `warn`, `info`, `ok`. `known` — известная безвредная запись (ошибка видео из-за GTX 1060, ложные PSU), `note` — пояснение. `time` = `null`, если запись до синхронизации часов. `asserted` — тревога (наступление события), `false` — возврат в норму. `threshold` — какой порог задела запись (`Lower Non-critical`, `Upper Critical` и т. п.), у записей не о пороге поля нет: по нему журнал склеивает идущие подряд записи одного датчика об одном пороге, от четырёх и больше, в одну строку.

`GET /api/events.csv` — выгрузка.
`POST /api/events/clear` — `{"confirm": "yes"}`. Перед очисткой копия журнала сохраняется в панели.

## Журнал панели

`GET /api/audit?limit=200` → `[{"id": 1, "time": "…", "user": "admin", "action": "power.soft", "params": "{}", "ok": true, "error": ""}]`.

## Сеть и время

`GET /api/network` → `{"lan": {"channel": 4, "source": "dhcp", "ip": "…", "mask": "…", "gateway": "…", "mac": "…", "vlan": 0}, "ntp": {"enabled": true, "server1": "…", "server2": "…"}, "clock": {"time": "…", "timezone": "UTC+4", "offsetMin": 240, "driftSec": 2}, "ntpError": ""}`. Сеть и часы читаются по IPMI, NTP — через веб BMC (кэш 10 минут, `?fresh=1` — перечитать). Если веб недоступен, остальное всё равно приходит, а в `ntpError` — причина.

`GET /api/network/lan` → `{"lan": {…}}` — только сеть порта BMC по IPMI, без входа в веб BMC; для обзора. Отдаётся из памяти (10 минут, читается при запуске панели, сбрасывается при смене сети и поиске BMC); полный `/api/network` всегда читает сеть заново и при первом запросе идёт до 15–20 секунд.

Часы: BMC держит местное время своего пояса и подписывает его как UTC. `time` — уже настоящее время по его часам, `offsetMin` — пояс (с точностью до 15 минут), `driftSec` — расхождение сверх пояса.

`PUT /api/network/lan` — `{"source": "static", "ip": "…", "mask": "…", "gateway": "…", "vlan": 0, "confirm": "yes"}`. Панель запоминает старые настройки и ищет BMC по новым; если смену не подтвердить за 2 минуты, возвращает старые. Пока смена не закрыта, вторая — 409.

`GET /api/network/lan/change` → `null` или `{"state": "waiting", "old": {…}, "new": {…}, "host": "192.0.2.50", "deadline": "…", "message": ""}`. `state`: `checking` — ищем BMC по новым настройкам, `waiting` — найден, ждём подтверждения, `reverting` — возвращаем старые, `confirmed`, `reverted`, `failed` — вернуть не получилось (BMC не найден по новым настройкам: ipmitool ходит на текущий адрес BMC, вернуть нечем).
`POST /api/network/lan/confirm` — оставить новые; только в `waiting`, иначе 409.
`POST /api/network/lan/revert` — вернуть старые сейчас.

Команды `lan set` идут так, чтобы шаги, после которых BMC уходит со старого адреса (VLAN, адрес, переход на DHCP), были последними; обрыв на таком шаге считается возможной сменой, а не ошибкой.
`PUT /api/network/ntp` — `{"enabled": true, "server1": "…", "server2": "…"}`.

## Службы

Службы читаются через веб BMC, кэш 10 минут; `?fresh=1` — перечитать.

`GET /api/services` → `[{"id": 1, "name": "web", "title": "Веб-интерфейс", "enabled": true, "nsPort": 80, "secPort": 443, "timeout": 1800, "iface": "both", "usedByPanel": false}]`.
`PUT /api/services/{id}` — `{"enabled": true, "timeout": 1800}`.

## Пользователи BMC

`GET /api/users` → `{"items": [{"id": 2, "name": "bmcadmin", "enabled": true, "privilege": "administrator", "ipmi": true, "usedByPanel": true}], "free": [3, 4, 5]}`. Пустые слоты в `items` не попадают, их номера — в `free`; новая учётка создаётся `PUT` в свободный номер.
`PUT /api/users/{id}` — `{"name"?, "enabled"?, "privilege"?, "password"?}`. Учётку, через которую работает панель, выключить или понизить нельзя (409).

## BMC

`GET /api/bmc/log?fresh=1` → `{"items": [{"time": "…", "channel": "веб", "action": "вход", "ip": "192.0.2.222", "user": "bmcadmin", "severity": "ok", "raw": "…"}], "syncedAt": "…", "error": ""}`. Журнал входов (`getauditlog.asp` веба BMC). BMC держит его в памяти и стирает при перезапуске, поэтому панель забирает его раз в 15 минут и перед `POST /api/bmc/reset` и копит в таблице `bmc_log`; отдаются последние 500. `channel`: веб, SSH, IPMI, KVM; `action`: вход, выход, сеанс истёк, неудачный вход (`severity: warn`). `fresh` — забрать у BMC сейчас; если не вышло, `error` с причиной, а записи — сохранённые.

`POST /api/bmc/discover` — найти BMC: проверить сохранённый адрес, при неудаче перебрать подсети. Ответ `{"host": "192.0.2.107"}`; 502 с текстом, если не нашёлся; на заглушке 409.
`POST /api/bmc/reset` — `{"confirm": "yes"}`. Перезапуск контроллера, сервер работает дальше; панель теряет связь на 1–2 минуты.

## Копии настроек BMC

Копию собирает сам BMC (страница «Backup Configuration» прошивки): `getbackupcfg` называет разделы, `setbackupcfg` отмечает все, `setbackuprestorecfg` с `CONFIG_STATUS=1` запускает сборку, `backuprestorestatus` отвечает `0x0F`, пока идёт, и `0`, когда готово; файл — `GET /config.bak` с куки сессии. Восстановление: файл уходит multipart-полем `/tmp/conf.bak` на `/page/file_upload.html?SOURCE=ConfigFile`, затем `CONFIG_STATUS=2`; после него BMC перезапускается. Формат файла и разбор — `internal/domain/bmcbackup.go`. Копии лежат в таблице `bmc_backups` базы панели; в файле есть зашифрованные пароли учёток BMC и `/conf/shadow`.

`GET /api/bmc/backups` → `{"items": [{"id": 3, "time": "…", "user": "admin", "kind": "manual", "fingerprint": "…", "size": 201584, "sameAsPrev": false}], "task": {"kind": "backup", "step": "BMC собирает копию", "started": "…", "finished": null, "error": "", "id": 0, "note": ""}, "autoChecked": "…", "autoEveryHours": 24}`. Новые первыми. `kind`: `manual`, `auto` (суточная проверка, хранится только при изменениях, последние 30), `before-restore` (последние 10), `import`. `sameAsPrev` — отпечаток тот же, что у предыдущей копии: файлы, которые BMC меняет сам (состояние NTP, служебные счётчики, заново зашифрованные пароли), в отпечаток не входят. `task` — идущая или последняя операция.
`POST /api/bmc/backups` — сделать копию; 204, ход — в `task` (BMC собирает копию 15–60 секунд). Пока идёт операция, вторая получает 409.
`GET /api/bmc/backups/{id}` → то же, что элемент списка, плюс `version`, `files` (`name`, `size`, `encrypted`, `section`), `prevId` и `changes` (`name`, `section`, `kind`: `changed`/`added`/`removed`) — отличия от предыдущей копии. Содержимое файлов не отдаётся.
`GET /api/bmc/backups/{id}/file` — файл как его отдал BMC.
`PUT /api/bmc/backups/import` — файл копии сырым телом (`application/octet-stream`, до 4 МБ), ответ `{"id": 4}`; не копия MegaRAC — 400.
`DELETE /api/bmc/backups/{id}` — удалить из панели.
`POST /api/bmc/backups/{id}/restore` — `{"confirm": "RD450x"}` (имя сервера, как при снятии питания); 204, ход — в `task`. Панель сначала сохраняет копию текущих настроек (`before-restore`; не вышло — восстановление отменяется), забирает журнал входов и только потом отправляет файл в BMC.

## Экран KVM

`GET /api/kvm` → `{"running": true, "demo": false, "since": "…", "error": "", "log": "", "fps": 12, "noFrames": false}`. `log` — хвост вывода клиента, если он упал. `fps` — кадры в секунду по заголовку окна JViewer (нет поля — неизвестно). `noFrames` — клиент работает дольше 25 секунд, а кадров от BMC так и не было. Без кадров панель сама перезапускает клиент: `watching` — панель ждёт кадров и перезапустит клиент, `retry`/`retryMax` — какая попытка идёт, `retrying` — клиент как раз перезапускается (`running` ненадолго `false`), `gaveUp` — попытки кончились. `disabled` — экран выключен в настройках панели (`KVM=0`).
`POST /api/kvm/start` — включить экран (до 2 минут: файл запуска и jar берутся с BMC), ответ — то же состояние.
`POST /api/kvm/stop` — выключить.
`PUT /api/kvm/chrome` — `{"on": true}` показать меню и кнопки JViewer, `false` — только картинку сервера.
`GET /api/kvm/vnc` — WebSocket с подпротоколом `binary`, внутри RFB (VNC). Без включённого экрана 409.

## Образы дисков

`GET /api/media` → `{"dir": "/…/data/media", "files": [{"name": "debian.iso", "size": 663748608, "modified": "…"}]}`.
`PUT /api/media/{имя}` — тело сам файл, `Content-Type: application/octet-stream`, до 16 ГБ. Имя: латиница, цифры, точка, дефис, пробел, расширение `.iso`, `.img` или `.ima`.
`DELETE /api/media/{имя}`.

Образы с общей папки, которые BMC подключает сам (подробно — `docs/media.ru.md`):
`GET /api/media/remote` → `{"share": {"enabled": true, "type": "cifs", "server": "…", "path": "/media", "user": "bmcmedia", "domain": ""}, "images": [{"index": 0, "name": "debian.iso", "kind": "cd"}], "slots": [{"kind": "cd", "index": 0, "image": "", "state": "idle", "code": 0}], "mountError": false, "panelShare": {…} | null, "usingPanel": true}`. `state`: `idle`, `active`, `starting`, `error` (`code` — код BMC). `mountError` — BMC не смог открыть папку. `panelShare` — папка самой панели, если задан `MEDIA_SHARE_HOST`; пароль не отдаётся.
`PUT /api/media/share` — `{"enabled": true, "type": "nfs"|"cifs", "server": "IP", "path": "…", "user": "…", "password": "…", "domain": ""}`; `enabled: false` выключает удалённые носители. Для Samba пароль обязателен (BMC сохранённый не отдаёт), кроме папки панели.
`POST /api/media/share/panel` — настроить в BMC папку панели; без `MEDIA_SHARE_HOST` — 409.
`POST /api/media/redirect` — `{"kind": "cd", "slot": 0, "image": 1, "start": true}` подключить образ к приводу, `start: false` — отключить. Занятый привод — 409.

## Консоль

`GET /api/sol` — WebSocket. Сервер → клиент: двоичные кадры с выводом консоли. Клиент → сервер: двоичные или текстовые кадры с нажатиями. Один сеанс на панель: второй получает закрытие с кодом 4409.

## Обновление панели

| Метод | Адрес | Тело | Ответ |
|---|---|---|---|
| GET | `/api/update` | — | `{"current", "latest": {"version", "notes", "published", "url"}, "available", "checked", "error", "auto", "dev", "state", "done", "total"}`; `state`: idle, downloading, installing, restarting, failed |
| POST | `/api/update/check` | `{}` | то же после проверки; 502 — сервер выпусков не ответил |
| POST | `/api/update/install` | `{"version"}` | 204, обновление пошло; 409 — нет нового выпуска, выпуск сменился или уже идёт |
| PUT | `/api/update/auto` | `{"auto": bool}` | 204 |

После установки панель выходит с кодом 75, systemd поднимает её уже новым файлом. Страница ждёт, пока `current` станет новой версией, и перезагружается.
