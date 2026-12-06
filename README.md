# bmc-panel

[Русский](README.ru.md) · **English**

A clear web panel for a server's BMC. One panel, one server. Built and tested on a Lenovo ThinkServer RD450x with AMI MegaRAC SP 2.36: the stock web interface of this BMC is awkward, and its remote screen only opens in an old Java client. The panel puts everything you need on one page and needs nothing installed on your computer. With other AMI MegaRAC BMCs most features work; with any other BMC you get what plain IPMI offers: power, sensors, event log, boot device.

> The panel interface is in Russian and English: the language follows the browser and can be switched in the user menu or on the sign-in page. The detailed documents in `docs/` are in English, with Russian versions next to them (`*.ru.md`).

## Screenshots

![Dashboard: subsystem health, server details, charts](docs/screenshots/01-panel.png)

| | |
|---|---|
| ![Cooling](docs/screenshots/02-cooling.png) | ![CPUs and memory](docs/screenshots/03-cpu-memory.png) |
| ![BMC events](docs/screenshots/04-events.png) | ![BMC logins](docs/screenshots/05-bmc-logins.png) |
| ![BMC configuration backups](docs/screenshots/06-bmc-backups.png) | ![Power off confirmed by typing the server name](docs/screenshots/08-power-confirm.png) |

First-run setup wizard: panel account, BMC search, a live access check, summary.

| | |
|---|---|
| ![Panel account](docs/screenshots/10-setup-account.png) | ![BMC search](docs/screenshots/11-setup-search.png) |
| ![Access check](docs/screenshots/12-setup-check.png) | ![Done](docs/screenshots/13-setup-done.png) |

The screenshots were taken with the built-in BMC stub (`BMC_FAKE=1 BMC_FAKE_DEMO=1`); the data in them is made up.

## Installation

On a Proxmox VE host one command creates a container and installs the panel; the browser wizard does the rest:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/proxmox-lxc.sh)"
```

On an existing Linux system (Debian, Ubuntu, Fedora, Rocky/Alma/RHEL, Arch; x86_64 with systemd):

```bash
curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/install.sh | bash
```

Details, updating and removal: [deploy/install/README.md](deploy/install/README.md).

## Features

- **Dashboard.** Subsystem health, server details, temperature, fan and power charts (history is kept by the panel), latest events.
- **Power.** Power on, graceful shutdown, identify LED. Emergency actions are grouped separately: hard reset, power cycle, hard power off. Every action needs confirmation; emergency ones require typing the server name. Everything goes to the action log.
- **Hardware.** CPUs and a memory slot map, cooling, voltages and power with threshold scales, drive bays and PCIe.
- **Logs.** BMC events with filters, explanations for known entries and CSV export; clearing the log saves a copy first. BMC login history. Panel action log.
- **Settings.** Boot device, power restore policy, sensor thresholds and hiding false ones, BMC network and time, services, users, BMC configuration backups.
- **Russian and English.** The language follows the browser and is switched in the user menu or on the sign-in page; the server answers in the same language.
- **Panel account.** Change the password and login name, turn on one-time codes with a QR code for the authenticator app, see sessions with address and browser and end the ones you don't need.
- **Console.** Serial-over-LAN text console in the browser. Remote screen (KVM): the panel runs the BMC's own Java client on a virtual display and shows it in the browser via noVNC, with Ctrl+Alt+Del and full screen.
- **Disk images.** Upload ISO images to the panel and attach them to the server as a virtual drive.
- **BMC discovery** in your subnets by IPMI ping, verified by MAC and serial number: on first start, after 3 minutes without contact, and on demand.
- **Updates.** The panel checks for new releases every 6 hours and installs one when you press the button, after verifying its SHA-256 checksum.

The panel never flashes BMC or BIOS firmware and never resets the BMC to factory defaults: use the stock interface for that.

## Development

Requires Go 1.27+, Node 20+, pnpm, and `ipmitool` (for a real BMC).

```bash
# server with the BMC stub: power, sensors and the log behave like the real thing
BMC_FAKE=1 PANEL_PASSWORD=dev COOKIE_SECURE=0 go run ./cmd/bmc-panel

# same without credentials: opens the first-run setup wizard
BMC_FAKE=1 COOKIE_SECURE=0 DATA_DIR=/tmp/bmc-setup go run ./cmd/bmc-panel

# UI with hot reload: http://localhost:5190 (/api requests go to :8090)
cd web && pnpm install && pnpm dev
```

Checks before committing:

```bash
go vet ./... && go test ./...
cd web && pnpm lint && pnpm test && pnpm build
```

A single executable with the UI embedded: `cd web && pnpm build && cd .. && go build -o bmc-panel ./cmd/bmc-panel`.

## Configuration

Everything comes from the environment; on a server, from the service environment file with mode 600. Panel and BMC credentials may be left empty: the setup wizard will then ask for them on first visit and store them in the panel database. Values from the environment take precedence over what the wizard saved.

| Variable | Meaning |
|---|---|
| `BMC_USER`, `BMC_PASSWORD` | BMC account; empty means the wizard asks |
| `BMC_HOST` | BMC address; optional, the panel finds it |
| `BMC_SUBNETS` | where to look for the BMC, default `10.0.0.0/24,192.168.0.0/24` |
| `BMC_MAC` | MAC of the BMC port to verify a match; empty means remember it on first connect |
| `KVM` | `1` (default) enables the remote screen; needs `Xvfb`, `x11vnc`, `xdotool`, `ifconfig` (`net-tools`) and a Java runtime with GUI support (`openjdk-21-jre`, not headless) |
| `KVM_JAVA` | path to java for JViewer, default `java` |
| `KVM_DISPLAY`, `KVM_VNC_PORT` | virtual display number (77) and VNC port on 127.0.0.1 (5977) |
| `UPDATE_URL` | where the panel looks for its releases: default `https://api.github.com/repos/Jeekkaaaa/bmc-panel`, a GitLab project API URL also works; `off` disables update checks and in-panel updates |
| `BMC_FAKE=1` | BMC stub instead of a real BMC; `BMC_FAKE_DEMO=1` hides the stub markers, for screenshots |
| `BMC_LAN_CHANNEL` | IPMI channel of the dedicated port, default 4 |
| `PANEL_USER` | login name, default `admin` |
| `PANEL_PASSWORD_HASH` | bcrypt hash of the login password (empty together with `PANEL_PASSWORD` means the wizard creates the account): `echo 'password' \| bmc-panel hash-password` |
| `PANEL_PASSWORD` | plain password, development only |
| `PANEL_TOTP_SECRET` | one-time code secret: `bmc-panel totp-secret`, add it to an authenticator app. Codes can also be turned on in the panel, on the account page; lost the phone — run `bmc-panel totp-off` on the panel machine |
| `LISTEN` | listen address, default `127.0.0.1:8090` |
| `BASE_PATH` | prefix behind a reverse proxy, e.g. `/bmc`; empty means root |
| `DATA_DIR` | where `panel.db` lives, default `./data` |
| `COOKIE_SECURE` | `0` allows logging in over plain http (local use only) |
| `POLL_INTERVAL`, `HISTORY_DAYS` | pause between sensor polls (15s, counted from the end of the previous poll) and days of history to keep (7) |

## Documents

| File | About |
|---|---|
| [docs/architecture.md](docs/architecture.md) | layers, stack, where the panel runs |
| [docs/api.md](docs/api.md) | API between the interface and the server |
| [docs/bmc-megarac.md](docs/bmc-megarac.md) | how this BMC works: IPMI, web API, sensors, quirks of the board in an ATX case |
| [docs/design.md](docs/design.md) | look and feel, palette, mockup |
| [docs/discovery.md](docs/discovery.md) | how the panel finds the BMC on the network |
| [docs/setup.md](docs/setup.md) | initial setup wizard |
| [docs/deploy.md](docs/deploy.md) | what the installer sets up, manual update |
| [docs/kvm.md](docs/kvm.md) | server screen via JViewer and noVNC |
| [docs/media.md](docs/media.md) | ISO images from a network share without the screen |
| [CHANGELOG.md](CHANGELOG.md) | changes (in Russian) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | development rules (in Russian) |

## Repositories

Development, issues and the board live in GitLab: https://gitlab.jeekkaaaa.com/root/bmc-panel. GitHub holds a mirror and the releases: https://github.com/Jeekkaaaa/bmc-panel.

## Support

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/jeekkaaaa)

## License

All rights reserved: the source code is published for reference and for installation with the official installer; copying, modifying and redistributing it is not permitted. See [LICENSE](LICENSE).
