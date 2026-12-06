# Panel design

[Русский](design.ru.md) · **English**

Mockup: https://claude.ai/artifact/EtTEbH9VpDMgbuPiTzsAHX. The current direction is the boards "Dashboard", "Setup", "BMC events", "Virtual console" (top row of the canvas), each with a light and dark tone switch.

## Direction (since 2026-12-04)

After several rounds of mockups, the chosen genre is **vendor BMC panels (iDRAC 9, HPE iLO 6) and Grafana**. We do not copy the Dell and HPE look. We take the structure:

- header: server name, overall state, power, quick buttons "Virtual console" and "Power";
- on the left, a tree of sections: System, Logs, Setup, Maintenance;
- the dashboard has a "Subsystem health" grid with icons, a table of server details, a console preview with a launch button;
- charts like in Grafana: axes, grid, a "min / max / now" legend table, a choice of period and refresh rate;
- the log is a table by severity with filters;
- settings are pages with forms and the buttons "Apply" and "Cancel".

Two tones, light (like a vendor BMC) and dark (like Grafana); the author chooses. Fonts are Inter and Roboto Mono, corner radius 3 px.

Rejected options (for the record): near-black with amber is a cliché; the white "passport" is bare; warm graphite with Literata looks like the Nailhood account area, not a server panel; the directions "Rack", "Report", "Process", "Console" are kept as a source of separate ideas.

## Principles that stay

The basis is the approach of operator consoles (high-performance HMI, the ISA-101 standard), not the "dark theme and bright accent" template.

- **Colour only for deviations.** The normal state is neutral. Red and orange appear only when something is wrong, so they stand out at once.
- **Summary on top.** The "Deviations" line answers the question "is everything fine?" in a few seconds.
- **Value in context.** A sensor has a scale with the normal range and a marker for the current value, not a single number.
- **Emergency actions apart.** Forced reboot, power off and power on, and forced power off form a separate group and always need confirmation.
- **The board diagram is in the "CPUs and memory" section.** On the dashboard, the "Subsystem health" grid takes its place: it answers "where is the problem" faster.
- No rounded cards, gradients, pills or iOS-style sliders. Sections are separated by lines and background tone, and switches are ordinary two-position buttons.

## Palette of the first variant (graphite, replaced by the direction above)

| Role | Colour |
|---|---|
| background | #2E3235 |
| panel, diagram | #383D41 |
| summary strip | #34393C |
| lines | #4B5155, rows #42474B |
| text | #E6E3DB |
| secondary text | #A9ACA6 |
| inactive | #8E938D |
| alarm, dangerous action | #FF8A73 text, #E0644E border |

Medium graphite was chosen on 2026-12-04: a near-black background was rejected as a cliché, and the white "passport" as too bare.

## Fonts

- Golos Text: UI (good Cyrillic).
- JetBrains Mono: numbers, addresses, models, time.

## Mockup screens

- "Dashboard": subsystem health, details, console preview, three charts, latest events. A "Power" menu with an emergency group; emergency actions require typing the server name.
- Menu: groups "Server" (overview, hardware, boot), "Console and images", "Logs", "BMC" (network, services, users, thresholds, settings backups, identify LED and reboot). The account, panel settings, update and logout are in the menu under the name in the header, and so is the mark for a new release. The side menu is hidden with a button on the left of the header, and the browser remembers the choice. Only the work area scrolls; the menu and header stay in place (on a narrow screen the whole page scrolls). The group of the current section expands by itself, and any group collapses only on a click; the browser remembers which are expanded; a collapsed group shows the item count and a mark if something inside is not normal. The page title matches the menu item, with "Group / Item" above it. The power-loss policy is only on the "Power" page. Fake ATX sensors (PSU1, PSU2) are hidden. A fan that did not spin during the history retention period (7 days) or gives no readings is hidden as an empty header; header numbers are not hardcoded.
- "Account" (mockup of 2026-12-05, variant A, https://claude.ai/artifact/5wvXP3sofa1sCiux6a1ata): password on the left, name and one-time codes on the right, sessions at the bottom; codes are enabled in a window with a QR code and confirmed with a code from the app. An account from the settings file shows where it is defined instead of the form.
- "BMC events": filter by severity, search, "hide known", entry details on the right with an explanation and raw SEL bytes. Clearing the log first saves a copy in the panel.
- "Virtual console": KVM screen or SOL text console, mounting an ISO from Proxmox storage, booting from an image with confirmation, session details.

## Open questions

The task "Design: what is missing" on the board.
