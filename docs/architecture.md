# Architecture

[Русский](architecture.ru.md) · **English**

## Where it runs

In an LXC container on the same Proxmox node that the panel manages. This is a deliberate choice: it is simpler. The cost is that when the server is off, the panel is off too, and you have to power the server on through the native BMC web UI or `ipmitool`. The power-off confirmation dialog says this explicitly.

## Layers

Dependencies only go from top to bottom. Files are small and each has one job. The `internal/archtest` test checks the boundaries: if it fails, do not add an exception. Move the shared code lower instead.

```
cmd/bmc-panel/        assembly: reads settings, picks the BMC implementation, starts the server
internal/
  api/                HTTP routes, login (password + TOTP), sessions, SOL console over WebSocket
  app/                use cases: polling, summary, actions written to the panel audit log
  domain/             rules without I/O: deviations, fake ATX sensors, event severity, confirmations
  bmc/                the bmc.Client interface and types
    ipmitool/         IPMI via ipmitool: power, sensors, log, boot, network, accounts, SOL
    web/              MegaRAC web API: hardware inventory, services, NTP, KVM launch file
    megarac/          combines ipmitool and web into one bmc.Client
    fake/             fake BMC for development and for testing dangerous actions
  discovery/          BMC discovery on the network: IPMI ping across subnets
  kvm/                KVM screen: JNLP parsing, Xvfb + JViewer + x11vnc chain
  platform/
    config/           settings from the environment
    store/            SQLite: audit log, history, hidden sensors, sessions, BMC log copies
  archtest/           layer boundary test
web/                  UI (React + TypeScript), the build is embedded in the executable
  src/shared          API types, UI primitives, charts, formatting
  src/platform        API client, polling, session, server state
  src/features        sections: dashboard, hardware, logs, setup, console, power, BMC maintenance
  src/app             shell: header, menu, routes, login — puts the sections together
```

Who may import whom on the server:

| Package | May import |
|---|---|
| `platform/*` | only `platform` |
| `bmc/*` | only `bmc` |
| `domain` | `bmc` (types) |
| `discovery`, `kvm` | nothing internal |
| `app` | `domain`, `bmc`, `platform`, `kvm` |
| `api` | `app`, `domain`, `bmc`, `platform`, `kvm` |
| `cmd` | everything |

Only `cmd` knows the BMC implementations (`ipmitool`, `web`, `megarac`, `fake`). Use cases and the API work with the `bmc.Client` interface. The UI follows the same rules as Nailhood: `shared` and `platform` do not import `features`, and sections do not reference each other in cycles (ESLint and the `section-cycles` test).

The KVM screen runs as processes on the panel machine (Xvfb, java, x11vnc). Details are in [kvm.md](kvm.md). When the panel moves to an LXC container, these programs are installed next to it.

## Languages

The UI is available in Russian and English. Russian text in the code is the key: in the UI it is wrapped in `t("…")`, and the English text lives in the `i18n.ts` of the same section (`features/<section>/i18n.ts`, `shared/<section>/i18n.ts`, `app/i18n.ts`). Plural forms use `t(pluralForm(n, "файл", "файла", "файлов"))`. The core is `web/src/shared/i18n`. The language is chosen on load (the saved choice, otherwise the browser language); changing it reloads the page. The test `web/src/__tests__/i18n-coverage.test.ts` fails on Russian text outside `t()` and on a key without a translation.

The server translates on output: `writeJSON` runs all strings in the response through `internal/platform/i18n` if the UI sent `X-Panel-Lang: en` (for links and WebSockets, the `panel_lang` cookie is used). The dictionary is `internal/platform/i18n/en.go`; the key is the Russian string or an fmt format string. Error chains like "a: b" are translated part by part. The service log (slog) stays in Russian. The test `TestEverythingTranslated` finds Russian server strings without a translation. A string that must stay in Russian is marked with an `i18n-ignore` comment.

## Polling

- Power and sensors are polled over IPMI 15 seconds after the previous poll ends (`POLL_INTERVAL`). A poll on the RD450x takes 8–11 seconds, and the pause keeps the IPMI queue free for power, network and log commands. After a power action the panel polls the BMC immediately. The UI takes the ready state from memory with a `/api/state` request every 5 seconds; WebSocket is only needed for the console.
- Hardware inventory comes from the web API, is stored in the panel and is re-read once a day or on a button press. Services and NTP are cached for 10 minutes. A failed attempt is retried no more often than once every 10 minutes.
- ipmitool commands run one at a time, and there is one web session for the whole panel: the BMC has few session slots and its web server is weak.
- After a BMC web failure the panel does not contact it for a minute and answers "not responding" right away. This way pages do not wait 30 seconds, and the BMC is not hammered with retries.
- Sensor history is written to SQLite and kept for `HISTORY_DAYS` days.

## Security

- The BMC account is in the environment (`BMC_USER`, `BMC_PASSWORD`) or, if it is not there, in the panel database after the setup wizard. The BMC password is stored in the database in plain text, like in the environment file: protection comes from the permissions on `DATA_DIR`.
- While there is no panel account, the wizard is open to anyone who visits the panel address: the first visitor creates the first account. It cannot be created a second time.
- Panel login uses a password (bcrypt) and a second factor (TOTP); 5 failures in 10 minutes cause a pause. The cookie is HttpOnly, SameSite=Strict; state-changing requests accept only JSON, and WebSocket checks Origin.
- Dangerous actions need confirmation, and the audit log stores who did what, when, and the result.
- Firmware update and factory reset are absent from the panel API entirely, not just hidden.

## Stack

Decided on 2026-12-04.

- **Server: Go.** One executable without a runtime, low memory, and it is convenient to run BMC polling, WebSocket and the SOL console at the same time. It is the same language as multidash (`nailhood-panel`): login with TOTP, the audit log and charts are taken from there.
- **IPMI: the `ipmitool` utility** (lanplus). The go-ipmi library was planned first, but `ipmitool` is already proven on this firmware, supports SOL and all the needed commands, and parsing of its output is covered by tests on real responses. The password is passed through the environment (`-E`), so it is not visible in the process list.
- **Storage: SQLite** (sensor history, audit log, the discovered BMC address).
- **UI: React + TypeScript on Vite.** The build is embedded in the executable (`embed`), there is no separate web server. Charts are a small custom SVG component.
