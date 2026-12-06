# Panel API

[Русский](api.ru.md) · **English**

HTTP + JSON, everything under `/api`. Login uses the `bmcpanel_session` cookie (HttpOnly, SameSite=Strict). Without a login, every address except `/api/session`, `/api/login`, `/api/setup` and `/api/setup/account` returns 401.

Errors: a 4xx/5xx code and the body `{"error": "human-readable text"}`. Actions that change the server or the BMC are written to the panel audit log.

## Login

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/session` | — | `{"user": "admin", "totp": true}` or 401 `{"totp": true, "setup": false}` |
| POST | `/api/login` | `{"password": "…", "code": "123456", "user": "admin"}` | 204, sets the cookie. `user` is optional. 409 — no account yet. 429 after 5 failures in 10 minutes |
| POST | `/api/logout` | — | 204 |

`totp` — whether a one-time code (TOTP) is required (`PANEL_TOTP_SECRET` is set, or it was enabled in the setup wizard or on the "Account" page). `setup: true` — there is no panel account, open the setup wizard.

## Panel account

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/account` | — | `{"user", "env", "totp", "totpEnv", "minLen", "sessions": [{"id", "current", "created", "ip", "agent"}]}` |
| PUT | `/api/account/password` | `{"current", "password"}` | 204, other sessions are ended; 400 — the current password was wrong; 409 — the account comes from the environment |
| PUT | `/api/account/user` | `{"name"}` | 204; 409 — the account comes from the environment |
| POST | `/api/account/totp` | `{"password"}` | `{"secret", "otpauth", "qr"}` (`qr` is a PNG in a data: URL); codes are not enabled yet |
| POST | `/api/account/totp/confirm` | `{"code"}` | 204 — codes enabled; 400 — the code was wrong |
| DELETE | `/api/account/totp` | `{"password", "code"}` | 204 — codes disabled |
| DELETE | `/api/account/sessions/{id}` | `{}` | 204; you cannot end your own session this way (400) |
| DELETE | `/api/account/sessions` | `{}` | 204 — all sessions except your own are ended |

`env` — the password is set in the environment (`PANEL_PASSWORD`, `PANEL_PASSWORD_HASH`); `totpEnv` — the codes are set by `PANEL_TOTP_SECRET`. The panel does not change these. Password checks count together with failed logins (429 after 5 failures in 10 minutes). A session stores the login time, the address and the User-Agent; `id` is the start of the token hash. If the phone with the codes is lost, run `bmc-panel totp-off` on the panel machine (data directory from `DATA_DIR`, otherwise `/var/lib/bmc-panel`).

## Initial setup

Details in [setup.md](setup.md). The first two paths are open without a login.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/setup` | — | `{"account", "bmc", "needed", "subnets", "fake"}` |
| POST | `/api/setup/account` | `{"user", "password", "totp": bool}` | 200, sets the cookie; with `totp` — `{"totpSecret", "otpauth"}`. 409 — the account already exists |
| POST | `/api/setup/totp` | `{"code"}` | 204 — codes enabled; 400 — the code was wrong |
| GET | `/api/setup/scan` | — | `{"running", "done", "total", "subnets", "found": [{"ip", "mac", "title", "vendor", "web", "kvm", "ms", "known"}]}` |
| POST | `/api/setup/scan` | `{}` | 204, the search started again |
| DELETE | `/api/setup/scan` | — | 204, the search stopped |
| POST | `/api/setup/check` | `{"host", "user", "password"}` | 204, the check started; 409 — one is already running |
| GET | `/api/setup/check` | — | `{"running", "host", "user", "ok", "seconds", "steps": [{"key", "title", "state", "detail", "value"}], "info": {"mac", "product", "serial"}}`; `state`: wait, run, ok, warn, fail, skip |
| GET | `/api/server` | — | `{"name", "atx": "auto\|on\|off", "atxActive", "product"}` |
| PUT | `/api/server` | `{"name", "atx"}` | 204; an empty field is not changed |
| POST | `/api/setup/bmc` | `{"name"}` | 204 — the BMC account is saved and the panel switched to it; 409 — there is no passed check |

## State

`GET /api/state` — polled every 5 seconds.

```json
{
  "bmc": {"host": "192.0.2.107", "reachable": true, "lastOk": "2026-12-04T11:40:00Z", "error": "", "fake": false},
  "power": "on",
  "chassis": {"powerOn": true, "policy": "always-on", "lastEvent": "command", "intrusion": false,
              "driveFault": false, "fanFault": true, "powerFault": false, "powerOnHours": 56716},
  "health": [
    {"key": "cpu", "title": "Processors", "status": "ok", "text": "2 healthy"}
  ],
  "overall": "ok"
}
```

`status` everywhere: `ok`, `warn`, `crit`, `off` (not tracked / no data). `overall` is the worst of `health`.
`health` keys: `cpu`, `memory`, `cooling`, `temps`, `voltages`, `disks`, `psu`, `chassis`.

## Sensors

`GET /api/sensors`

```json
[{"name": "CPU1 Temp", "kind": "temp", "value": 41, "unit": "°C", "status": "ok",
  "hidden": false, "note": "", "thresholds": {"lnr": null, "lc": null, "lnc": null, "unc": 103, "uc": 110, "unr": 115}}]
```

`kind`: `temp`, `fan`, `volt`, `power`, `current`, `other`. `hidden` — the sensor is hidden in the panel (a bogus sensor on an ATX build, an empty slot, a fan header that did not spin during the history retention period, or hidden by hand); `note` — why.

`original` — the sensor's original thresholds: `{"thresholds": {…}, "since": "2026-12-05T14:37:09Z"}`. IPMI does not return factory values, so the panel remembers the thresholds as it saw them the first time (during polling or before the first edit) and never changes them afterwards (table `sensor_baseline`). The field is absent until the panel has polled the sensor. To restore the originals, use the same `PUT /api/sensors/thresholds` with `original.thresholds`.

`GET /api/history?names=CPU1%20Temp,CPU2%20Temp&period=6h` — `period`: `1h`, `6h`, `24h`, `7d`.

```json
{"series": [{"name": "CPU1 Temp", "unit": "°C", "points": [[1796380000, 41.0]]}]}
```

`points` — `[unix seconds, value]`, `null` — a gap.

`PUT /api/sensors/thresholds` — `{"name": "CPU1 Temp", "thresholds": {…}}`.
`PUT /api/sensors/hidden` — `{"name": "System Fan1", "hidden": true}` (stored in the panel, does not change the BMC).

## Hardware inventory

The inventory is read through the BMC web interface and stored in the panel: the BMC is queried once a day or on button press. `readAt` — when it was read.

`POST /api/inventory/refresh` — read it again now.

`GET /api/inventory`

```json
{"product": "RD450x", "serial": "AB12CD34", "board": "…", "firmware": "2.36", "fwBuild": "Nov 27 2018 15:42:02",
 "cpus": [{"socket": 1, "present": true, "model": "Xeon E5-2698 v4", "mhz": 2200}],
 "dimms": [{"slot": "CPU1 A0", "present": true, "sizeGb": 16, "vendor": "Hynix", "mhz": 1867, "temp": 40}],
 "disks": [{"bay": 3, "present": true, "vendor": "Seagate", "model": "ST1000VX000-1CU162", "serial": "Z1D5NVPP"}],
 "pcie": [{"slot": 3, "present": true, "vendorId": 9798, "deviceId": 20488, "name": "Kingston NVMe"}]}
```

## Power

`POST /api/power` — `{"action": "on|soft|reset|cycle|off", "confirm": "…"}`.
`confirm`: for `off` — the server name `RD450x` (case-insensitive), for the others — `"yes"`. Otherwise 400.

`POST /api/identify` — `{"seconds": 60}`, `0` — turn it off.
`PUT /api/policy` — `{"policy": "always-on|previous|always-off"}`.

## Boot

`GET /api/boot` → `{"device": "none|disk|pxe|cdrom|bios", "persistent": false, "uefi": false}`.
`PUT /api/boot` — the same body.

## BMC events

`GET /api/events`

```json
{"used": 39, "capacity": 3640, "offsetMin": 240,
 "items": [{"id": 703, "time": "2026-12-03T00:23:08Z", "sensor": "SYS PWR Status", "message": "Power is off",
            "original": "Power Unit SYS PWR Status | Power off/down | Asserted",
            "severity": "info", "known": false, "note": "", "asserted": true, "threshold": "Lower Non-critical"}]}
```

Entry times are converted from the BMC time zone to UTC using `offsetMin`. `severity`: `crit`, `warn`, `info`, `ok`. `known` — a known harmless entry (a video error caused by the GTX 1060, false PSU alerts), `note` — an explanation. `time` is `null` if the entry was written before the clock was synced. `asserted` — an alarm (the event occurred), `false` — a return to normal. `threshold` — which threshold the entry crossed (`Lower Non-critical`, `Upper Critical`, etc.); entries that are not about a threshold do not have the field. The log uses it to merge consecutive entries of the same sensor about the same threshold, four or more, into one line.

`GET /api/events.csv` — export.
`POST /api/events/clear` — `{"confirm": "yes"}`. Before clearing, a copy of the log is saved in the panel.

## Panel audit log

`GET /api/audit?limit=200` → `[{"id": 1, "time": "…", "user": "admin", "action": "power.soft", "params": "{}", "ok": true, "error": ""}]`.

## Network and time

`GET /api/network` → `{"lan": {"channel": 4, "source": "dhcp", "ip": "…", "mask": "…", "gateway": "…", "mac": "…", "vlan": 0}, "ntp": {"enabled": true, "server1": "…", "server2": "…"}, "clock": {"time": "…", "timezone": "UTC+4", "offsetMin": 240, "driftSec": 2}, "ntpError": ""}`. Network and clock are read over IPMI, NTP through the BMC web interface (cached for 10 minutes, `?fresh=1` — read again). If the web interface is unavailable, the rest still arrives, and `ntpError` holds the reason.

`GET /api/network/lan` → `{"lan": {…}}` — only the BMC port network over IPMI, without logging in to the BMC web interface; for the overview. It is served from memory (10 minutes, read when the panel starts, reset when the network changes and on BMC discovery); the full `/api/network` always reads the network again and takes up to 15–20 seconds on the first request.

Clock: the BMC keeps the local time of its time zone and labels it as UTC. `time` is already the real time by its clock, `offsetMin` is the time zone (to a precision of 15 minutes), `driftSec` is the offset beyond the time zone.

`PUT /api/network/lan` — `{"source": "static", "ip": "…", "mask": "…", "gateway": "…", "vlan": 0, "confirm": "yes"}`. The panel remembers the old settings and looks for the BMC with the new ones; if the change is not confirmed within 2 minutes, it restores the old ones. While a change is open, a second one gets 409.

`GET /api/network/lan/change` → `null` or `{"state": "waiting", "old": {…}, "new": {…}, "host": "192.0.2.50", "deadline": "…", "message": ""}`. `state`: `checking` — looking for the BMC with the new settings, `waiting` — found, waiting for confirmation, `reverting` — restoring the old ones, `confirmed`, `reverted`, `failed` — could not restore (the BMC was not found with the new settings: ipmitool goes to the current BMC address, so there is nothing to restore with).
`POST /api/network/lan/confirm` — keep the new ones; only in `waiting`, otherwise 409.
`POST /api/network/lan/revert` — restore the old ones now.

The `lan set` commands run so that the steps after which the BMC leaves its old address (VLAN, address, switch to DHCP) come last; a connection drop on such a step is treated as a possible change, not as an error.
`PUT /api/network/ntp` — `{"enabled": true, "server1": "…", "server2": "…"}`.

## Services

Services are read through the BMC web interface, cached for 10 minutes; `?fresh=1` — read again.

`GET /api/services` → `[{"id": 1, "name": "web", "title": "Web interface", "enabled": true, "nsPort": 80, "secPort": 443, "timeout": 1800, "iface": "both", "usedByPanel": false}]`.
`PUT /api/services/{id}` — `{"enabled": true, "timeout": 1800}`.

## BMC users

`GET /api/users` → `{"items": [{"id": 2, "name": "bmcadmin", "enabled": true, "privilege": "administrator", "ipmi": true, "usedByPanel": true}], "free": [3, 4, 5]}`. Empty slots do not appear in `items`; their numbers are in `free`; a new account is created with `PUT` to a free number.
`PUT /api/users/{id}` — `{"name"?, "enabled"?, "privilege"?, "password"?}`. The account the panel works through cannot be disabled or downgraded (409).

## BMC

`GET /api/bmc/log?fresh=1` → `{"items": [{"time": "…", "channel": "web", "action": "sign-in", "ip": "192.0.2.222", "user": "bmcadmin", "severity": "ok", "raw": "…"}], "syncedAt": "…", "error": ""}`. The sign-in log (`getauditlog.asp` of the BMC web interface). The BMC keeps it in memory and wipes it on restart, so the panel fetches it every 15 minutes and before `POST /api/bmc/reset` and accumulates it in the `bmc_log` table; the last 500 are returned. `channel`: web, SSH, IPMI, KVM; `action`: sign-in, sign-out, session expired, failed sign-in (`severity: warn`). `fresh` — fetch from the BMC now; if that fails, `error` holds the reason and the entries are the saved ones.

`POST /api/bmc/discover` — find the BMC: check the saved address and, if that fails, go through the subnets. Response `{"host": "192.0.2.107"}`; 502 with a message if it was not found; 409 on the fake BMC.
`POST /api/bmc/reset` — `{"confirm": "yes"}`. Restarts the controller, the server keeps running; the panel loses contact for 1–2 minutes.

## BMC configuration backups

The BMC makes the backup itself (the "Backup Configuration" page of the firmware): `getbackupcfg` names the sections, `setbackupcfg` selects all of them, `setbackuprestorecfg` with `CONFIG_STATUS=1` starts the build, `backuprestorestatus` answers `0x0F` while it runs and `0` when it is done; the file is `GET /config.bak` with the session cookie. Restore: the file is sent as the multipart field `/tmp/conf.bak` to `/page/file_upload.html?SOURCE=ConfigFile`, then `CONFIG_STATUS=2`; after that the BMC restarts. The file format and parsing are in `internal/domain/bmcbackup.go`. Backups are stored in the `bmc_backups` table of the panel database; the file contains encrypted BMC account passwords and `/conf/shadow`.

`GET /api/bmc/backups` → `{"items": [{"id": 3, "time": "…", "user": "admin", "kind": "manual", "fingerprint": "…", "size": 201584, "sameAsPrev": false}], "task": {"kind": "backup", "step": "BMC is preparing the backup", "started": "…", "finished": null, "error": "", "id": 0, "note": ""}, "autoChecked": "…", "autoEveryHours": 24}`. Newest first. `kind`: `manual`, `auto` (daily check, stored only when something changed, last 30), `before-restore` (last 10), `import`. `sameAsPrev` — the fingerprint is the same as the previous backup's: files the BMC changes itself (NTP state, internal counters, re-encrypted passwords) are not part of the fingerprint. `task` — the running or last operation.
`POST /api/bmc/backups` — make a backup; 204, progress is in `task` (the BMC takes 15–60 seconds to build it). While an operation is running, a second one gets 409.
`GET /api/bmc/backups/{id}` → the same as a list item, plus `version`, `files` (`name`, `size`, `encrypted`, `section`), `prevId` and `changes` (`name`, `section`, `kind`: `changed`/`added`/`removed`) — differences from the previous backup. File contents are not returned.
`GET /api/bmc/backups/{id}/file` — the file as the BMC returned it.
`PUT /api/bmc/backups/import` — the backup file as the raw body (`application/octet-stream`, up to 4 MB), response `{"id": 4}`; not a MegaRAC backup — 400.
`DELETE /api/bmc/backups/{id}` — delete from the panel.
`POST /api/bmc/backups/{id}/restore` — `{"confirm": "RD450x"}` (the server name, as for power off); 204, progress is in `task`. The panel first saves a backup of the current settings (`before-restore`; if that fails, the restore is cancelled), fetches the login log, and only then sends the file to the BMC.

## KVM screen

`GET /api/kvm` → `{"running": true, "demo": false, "since": "…", "error": "", "log": "", "fps": 12, "noFrames": false}`. `log` — the tail of the client output if it crashed. `fps` — frames per second from the JViewer window title (no field — unknown). `noFrames` — the client has been running for more than 25 seconds and no frames have come from the BMC. Without frames the panel restarts the client itself: `watching` — the panel is waiting for frames and will restart the client, `retry`/`retryMax` — which attempt is in progress, `retrying` — the client is restarting right now (`running` is briefly `false`), `gaveUp` — attempts are exhausted. `disabled` — the screen is turned off in the panel settings (`KVM=0`).
`POST /api/kvm/start` — turn the screen on (up to 2 minutes: the launch file and the jar are fetched from the BMC), the response is the same state.
`POST /api/kvm/stop` — turn it off.
`PUT /api/kvm/chrome` — `{"on": true}` shows the JViewer menu and buttons, `false` — only the server picture.
`GET /api/kvm/vnc` — a WebSocket with the `binary` subprotocol, carrying RFB (VNC). 409 if the screen is not on.

## Disk images

`GET /api/media` → `{"dir": "/…/data/media", "files": [{"name": "debian.iso", "size": 663748608, "modified": "…"}]}`.
`PUT /api/media/{name}` — the body is the file itself, `Content-Type: application/octet-stream`, up to 16 GB. Name: Latin letters, digits, dot, hyphen, space, extension `.iso`, `.img` or `.ima`.
`DELETE /api/media/{name}`.

Images from a shared folder that the BMC mounts itself (details in `docs/media.md`):
`GET /api/media/remote` → `{"share": {"enabled": true, "type": "cifs", "server": "…", "path": "/media", "user": "bmcmedia", "domain": ""}, "images": [{"index": 0, "name": "debian.iso", "kind": "cd"}], "slots": [{"kind": "cd", "index": 0, "image": "", "state": "idle", "code": 0}], "mountError": false, "panelShare": {…} | null, "usingPanel": true}`. `state`: `idle`, `active`, `starting`, `error` (`code` — the BMC code). `mountError` — the BMC could not open the folder. `panelShare` — the panel's own folder, if `MEDIA_SHARE_HOST` is set; the password is not returned.
`PUT /api/media/share` — `{"enabled": true, "type": "nfs"|"cifs", "server": "IP", "path": "…", "user": "…", "password": "…", "domain": ""}`; `enabled: false` turns remote media off. For Samba the password is required (the BMC does not return the saved one), except for the panel folder.
`POST /api/media/share/panel` — set up the panel folder in the BMC; without `MEDIA_SHARE_HOST` — 409.
`POST /api/media/redirect` — `{"kind": "cd", "slot": 0, "image": 1, "start": true}` attaches an image to the drive, `start: false` — detaches it. A busy drive — 409.

## Console

`GET /api/sol` — WebSocket. Server → client: binary frames with the console output. Client → server: binary or text frames with keystrokes. One session per panel: a second one gets a close with code 4409.

## Panel update

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/update` | — | `{"current", "latest": {"version", "notes", "published", "url"}, "available", "checked", "error", "auto", "dev", "state", "done", "total"}`; `state`: idle, downloading, installing, restarting, failed |
| POST | `/api/update/check` | `{}` | the same after the check; 502 — the release server did not answer |
| POST | `/api/update/install` | `{"version"}` | 204, the update started; 409 — there is no new release, the release changed, or an update is already running |
| PUT | `/api/update/auto` | `{"auto": bool}` | 204 |

After the install, the panel exits with code 75 and systemd starts it again with the new binary. The page waits until `current` becomes the new version and reloads.
