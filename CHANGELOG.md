# Changelog

[Русский](CHANGELOG.ru.md) · **English**

## v0.3.0 — 2026-12-10

### Changed

- A new look: graphite with hierarchy. Every page opens with the state of its section in large type ("Healthy", "Cooling is normal"), an explanation below it and key figures on the right; colour only marks deviations and actions, normal is neutral. The top bar is gone: the server name, its state and power are at the top of the side menu, the account and "Sign out" at the bottom, "Virtual console" and "Power" at the top right of every page.
- Overview: a subsystem health strip, a large CPU temperature chart with a "usually" band (10–90 % of readings over the week; drawn only when there is at least a day of history), small fan and power charts, recent events and server details.
- Cooling: fans as cards with the RPM trend over 6 hours and a scale with the BMC critical threshold; temperatures grouped (CPUs, memory, board and chassis) with thresholds, margin to the warning level and a 6-hour mini chart. The sensor closest to its threshold is named in the page header.
- CPUs and memory, Power and Storage also open with the state of the section; on Power the sensors get the same thresholds, margin and mini charts.
- The Golos Text and JetBrains Mono fonts are bundled with the panel, nothing is loaded from the network.

- The documents in `docs/` are translated into English. The Russian versions sit next to them as `*.ru.md`, with a language switch at the top of each document.
- `CHANGELOG.md` and `CONTRIBUTING.md` are translated into English; the Russian versions sit next to them as `CHANGELOG.ru.md` and `CONTRIBUTING.ru.md`.

## v0.2.23 — 2026-12-06

### Added

- A "Support the project" item in the user menu. It opens the project page on Ko-fi in a new tab.

## v0.2.22 — 2026-12-06

### Changed

- Threshold entries in the BMC log read unambiguously. The BMC also raises an alarm when the reading equals the threshold. Such an entry is now "At warning threshold: 820 RPM" instead of "below threshold: 820 at threshold 820". The return to normal states the current reading: "Back to normal: 984 RPM, warning threshold 820".
- When a reading hovers at the threshold and the BMC keeps writing "alarm, back to normal" for one sensor, the log and "Recent events" show the series as one line: the last entry and "alarm and back to normal N times since …". Click the line to expand it.

## v0.2.21 — 2026-12-05

### Added

- "Sensors and thresholds": under a changed threshold the page shows what it was ("was 103"), and such a sensor has a "Restore originals" button. The BMC does not report factory thresholds, so the panel treats the thresholds as it saw them the first time as the originals. The date of that snapshot is in the page footer.

### Changed

- Power actions have clearer names and say what they are like: "Graceful shutdown" (a short press of the power button), "Hard reset" (the Reset button), "Power cycle", "Hard power off" (a long press or a pulled cord). The beacon says what it is for. The same names are used in the action log.

## v0.2.20 — 2026-12-05

### Changed

- Reset and Power cycle, like "Remove power", ask you to type the server name: the systems do not have time to stop after them either.
- Filled blue and red buttons are darker, and the white text on them is easier to read. Small labels are 12 px instead of 10–11.
- On phones and tablets, buttons, fields and menu rows are taller and easier to hit with a finger. The screen height is calculated without the address bar of the mobile browser.
- Errors in toast messages no longer disappear on their own. Close them with the cross.

### Added

- A "Leave without saving?" question when leaving a page with unsaved changes: menu, links, header buttons. A window with entered data asks again first when you press Esc or click outside it.
- A "Show" button on password fields.
- A "Skip to content" link on the first Tab.

### Fixed

- Errors in forms (sign-in, password change, BMC network, BMC users) are shown next to the field they belong to. The "Sign in" button is no longer disabled without explanation.
- The "Power" menu, accounts and "Keys" work from the keyboard: focus moves into the menu, arrows move between items, Esc returns focus to the button.

## v0.2.19 — 2026-12-05

### Fixed

- KVM screen: letters came out capital while the person's Caps Lock was off. Pressing Caps Lock in the browser toggled it on the work computer and on the server, so the case was applied twice. Now only the person's keyboard sets the case. Caps Lock from the browser is not sent to the server, and the panel turns off Caps Lock itself if it is on at the server.

## v0.2.18 — 2026-12-05

### Fixed

- KVM screen: when Caps Lock was on at the server, letters were not typed and only digits went through, with any layout. JViewer turned Caps Lock on on the panel screen too and lost letters with it. Now the panel keeps Caps Lock off on its screen and the server applies the letter case, as with an ordinary keyboard. The Caps Lock key in the browser still toggles Caps Lock on the server.
- KVM screen: on a loaded machine the client could crash right at start ("Can't open display"). The panel waited only for the socket file of the virtual screen. Now it waits until the screen starts accepting connections.

## v0.2.17 — 2026-12-05

### Fixed

- KVM screen: with a Russian layout on the work computer only digits were typed. Now letters follow the physical keys, as with an ordinary keyboard connected to the server: "ф" is "a". There is no need to switch the layout.
- Stopping and updating the panel no longer hangs for more than 15 seconds, after which systemd killed it by force. Logging out of the BMC web session waited for the current request to the BMC web to finish (up to 30 seconds and longer). Now it waits no more than 5 seconds.

## v0.2.16 — 2026-12-05

### Changed

- Sensors are polled 15 seconds after the end of the previous poll, not every 5 seconds. On the RD450x a poll takes 8–11 seconds and the next one started right after the previous one, so the queue to the BMC was always busy and power, network and log requests waited. After the power buttons are pressed the state is still refreshed at once. The previous frequency can be restored with `POLL_INTERVAL`.

## v0.2.15 — 2026-12-05

### Fixed

- KVM screen in a container: a black screen instead of the picture. JViewer learns the address of the network card through `ifconfig` and without it does not ask the BMC for video. The installer now installs `net-tools`, and without `ifconfig` the panel does not start the client and says plainly what is missing.
- KVM screen: on a still server screen the panel no longer restarts a working client. It also recognises the first frame by the JViewer window adjusting to the server screen, not only by the frame counter in the header.

## v0.2.14 — 2026-12-05

### Fixed

- "Overview": the BMC address is shown at once. The panel remembers the BMC network for 10 minutes and reads it at start. A fresh request waited in the queue behind the sensor poll, which takes 8–11 seconds on the RD450x. After a network change and a BMC search the memory is reset.

## v0.2.13 — 2026-12-05

### Fixed

- "Overview": the fan chart shows the fans visible on "Cooling", not the hardcoded Fan2 and Fan3. A fan moved to another connector appears on the chart by itself.
- "Overview": the BMC address in the server details appears at once, not after 15–20 seconds (the panel no longer waits for the NTP settings from the BMC web for it).

## v0.2.12 — 2026-12-05

### Fixed

- KVM screen: a still picture is no longer counted as lost frames. The BMC sends frames only on changes, and the panel restarted a working client if the server screen did not change.

## v0.2.11 — 2026-12-05

### Fixed

- KVM screen: the panel closes the client so that it ends the session on the BMC itself, instead of killing it. Before, after closing, the video stream could stay hanging on the BMC.

### Changed

- KVM screen: with no frames the client is restarted up to 3 times with a 20-second pause (was up to 5 times at 5 seconds), so as not to pester the BMC.

## v0.2.10 — 2026-12-05

### Changed

- The main README and the installation guide are now in English (`README.md`, `deploy/install/README.md`), the Russian ones are `README.ru.md` and `deploy/install/README.ru.md`. The release archive still contains `INSTALL.md` and `УСТАНОВКА.md`.

## v0.2.9 — 2026-12-05

### Added

- English interface language. The language is taken from the browser and is switched in the menu under the name and on the sign-in page. The server answers in the chosen language: errors, explanations of BMC events, sensor hints, wizard steps.

## v0.2.8 — 2026-12-05

### Changed

- The side menu is hidden with a button on the left of the header. The account, panel settings, update and sign-out moved to the menu under the name on the right of the header.
- Only the work area scrolls: the menu and the header stay in place.

### Fixed

- Updating from the panel does not break on a slow network: up to 10 minutes are allowed for downloading the archive, not 2.
- "Cooling": sensors show the panel hint, and a stopped fan has a "Hide" button, so a removed fan is hidden with one press, without a trip to the settings.

## v0.2.7 — 2026-12-05

### Changed

- Menu: groups no longer collapse by themselves when you go to another section, only on click. The browser remembers which groups are expanded.

## v0.2.6 — 2026-12-05

### Added

- An "Account" page (Panel → Account or the name in the header): change of password and sign-in name, one-time codes with a QR code for an app, a list of sessions with address and browser, ending extra ones. Changing the password ends the other sessions.
- The `bmc-panel totp-off` command on the panel machine turns off one-time codes if the phone is lost.

### Changed

- The menu is grouped by what a section relates to: "Server", "Console and images", "Logs", "BMC", "Panel". Only the group of the current section is open. Collapsed groups show the number of items and a mark if something inside is not normal or an update is available. Page titles match the menu items.

## v0.2.5 — 2026-12-05

### Changed

- Fans are no longer hardcoded by connector number. A fan that did not spin during the history retention period (7 days) or gives no readings is hidden as an empty connector, and its log entries are marked as known. A fan that spun and stopped is a failure with a hint: if it was removed, hide the sensor.
- Threshold entries in the log are translated: "Below critical threshold: 0 at threshold 85.40 V", "Back to normal: …".
- Settings sections are named after the menu items. The tabs at the top are removed, as they repeated the menu. "Server" appeared in the menu.
- The policy after power loss remains only on the "Power and voltages" page.
- "Sensors and thresholds": the "Save" and "Cancel" buttons are visible only in a changed row, fractional thresholds are shown with a comma in the fields.
- A non-existent address opens the "Page not found" page, not the home page.

### Fixed

- The KVM screen reconnects by itself after the panel restarts the client, instead of staying disconnected.
- "Services": a disabled port is shown with a dash, not "-1".
- The "Last cause" of a power event is translated ("IPMI command", "AC power lost").
- The scale is not drawn for sensors without thresholds: "no thresholds" is shown instead.
- "Images and drives" does not refer to the "Drives" block while it is not on the page.
- A KVM screen turned off in the panel settings shows a calm hint, and the "Turn on screen" button is inactive.
- Small things: clearer wording for the installed version on the "Update" page, the FRU model is shown as text, not as an input field.

## v0.2.4 — 2026-12-05

### Changed

- KVM screen: if the BMC sends no picture, the panel restarts the client itself, up to 5 attempts, and the screen reconnects without any clicks. During the attempts "attempt N of 5" is shown. The wrong advice about de-energising the server is removed.

## v0.2.3 — 2026-12-04

### Fixed

- On a smaller monitor, the buttons in block headers (for example, of the KVM screen) wrap to the next line instead of being squeezed with cut-off labels or going past the edge.

### Added

- The README and the installation guide in English (`README.en.md`, `deploy/install/README.en.md`, `INSTALL.md` in the release archive).

## v0.2.2 — 2026-12-04

### Changed

- Releases are also published on GitHub (https://github.com/Jeekkaaaa/bmc-panel, a GitLab mirror). The installers and the update check in the panel take them from there. `UPDATE_URL` and `BMC_PANEL_REPO` can still point to GitLab.

## v0.2.1 — 2026-12-04

### Added

- Installation not only on Debian: `install.sh` installs the panel on Ubuntu, Fedora, Rocky Linux / AlmaLinux / RHEL and Arch Linux (apt, dnf or pacman), opens the port in firewalld or ufw, and takes SELinux into account.

### Changed

- Examples, tests, the fake BMC and screenshots use addresses from documentation ranges (192.0.2.0/24, 198.51.100.0/24).

## v0.2.0 — 2026-12-04

### Added

- Updates from the panel: every 6 hours the panel checks for a new release, shows "Update vX" in the header and what is new on the "Panel update" page. On a button press it downloads the archive, checks SHA-256, checks that the new file starts, replaces itself and restarts. It installs nothing on its own. The check can be turned off, and `UPDATE_URL=off` turns updates off completely.
- Releases are published with a SHA-256 sum, and the installer checks it.

## v0.1.0 — 2026-12-04

First open release.

### Added

- Documentation: the structure of the RD450x BMC (IPMI, MegaRAC web API, quirks of the ATX build), BMC discovery on the network, project layers, look and feel principles and a sketch.
- The stack is chosen: Go, ipmitool, SQLite, React + TypeScript on Vite.
- The look direction is chosen: the genre of vendor BMC panels and Grafana.
- Go server: BMC polling over IPMI and the MegaRAC web API, a subsystem summary, sensor history in SQLite, an action log, sign-in with a password and a one-time code, an SOL console over WebSocket, a fake BMC for development.
- Interface: dashboard, hardware, logs, settings (boot, thresholds, network and time, services, users), console, BMC maintenance; a dark theme in the genre of vendor BMC panels.
- Sensors and log entries that are false for an ATX case (PSU1/PSU2, empty FAN1, empty memory slots, a video error because of the GTX 1060) are hidden or marked as known.
- Layer boundary tests on the server and in the interface.
- The panel works under a prefix behind a reverse proxy (`BASE_PATH`), including through the editor proxy.
- BMC discovery on the network: if the address changed, the panel finds the controller by itself and checks that it is the same one. A "Find BMC" button.
- The server screen in the browser: the native KVM client is started in the panel and shown through noVNC. Upload of ISO images to attach to the server.
- The KVM screen shows frames per second and warns if the BMC sends no picture, with a hint on what to do.
- KVM screen: a "Keys" menu with combinations the browser does not let through (Del/F2/F11/F12 at boot, Ctrl+Alt+F1…F7, Alt+Tab, Win and others) and a "Snapshot" button, a PNG of what is on the screen now.
- KVM screen: "Paste text". The text is typed on the server by key presses (Latin letters, digits, punctuation, Enter), with typing progress and a stop button. The window warns in advance about characters that cannot be typed.
- BMC network change with rollback: the panel looks for the BMC at the new settings and asks you to confirm them within 2 minutes, otherwise it restores the old ones. "Keep new" and "Restore old" buttons, everything in the action log.
- The "BMC logins" log: who, when, from where and how signed in to the BMC (web, SSH, IPMI), failed sign-ins separately. The BMC erases the log on restart, so the panel fetches it every 15 minutes and before a BMC restart, and stores it.
- "Config backups": a copy of all BMC settings into the panel with one button, automatically once a day if something changed. It shows what changed since the last copy, with file download and upload. Restore only after typing the server name, and before it the panel saves the current settings itself.
- "Images and drives": the BMC itself attaches an ISO to the server from an NFS/Samba shared folder, without the KVM screen. CD/DVD drives, a floppy and a disk with "Attach" and "Detach" buttons. The panel can serve its image folder over Samba, read-only.
- The first-run setup wizard: the panel account (optionally with one-time codes), BMC search in subnets with a choice from the found ones or a manual address, the BMC account with a live check (network, IPMI, web, board, clock), and a summary of what the panel does by itself next. It opens while the panel or BMC account is missing from the environment and the database.
- Installer: on a Proxmox host one command creates an LXC container with Debian and installs the panel. For an existing Debian, `install.sh`. A repeated run updates the panel. Releases with an archive in GitLab (`scripts/release.sh`).
- Server name: set on the last wizard step and in "Settings → Server", shown in the header and the tab, typed to remove power and to restore BMC settings.
- License: all rights reserved, the code is open for viewing and installation.

### Changed

- The RD450x build rules for an ATX case (false PSU sensors, empty FAN1, video error at boot) are enabled only if the board is recognised as an RD450x, or manually in "Settings → Server". On other servers these sensors and entries are considered real.

### Fixed

- Changing the static BMC address: the address is changed by the last command, not the second one. Before, the mask and gateway went to the old address, where the BMC no longer was.
- The KVM screen no longer turns itself off right after being turned on again: the idle timer of the previous run is reset.
- KVM screen after a BMC restart: the panel signs in to the BMC web again if an empty template without a jar came instead of the launch file.
- The KVM screen starts on a real BMC: the client class from the manifest, launch from the unpacked folder, TLS 1.0 for the KVM port.
- The KVM screen takes the whole height of the browser window, with no empty margins around the client window.
- The KVM screen shows only the server picture, without the Java client menu. The menu is enabled with a switch.
- BMC services (SSH, telnet, media, KVM) are turned on and off and their timeout is changed from the panel.
