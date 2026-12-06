# Setup wizard

[Русский](setup.ru.md) · **English**

The wizard lets you install the panel without editing the environment file: the panel and BMC accounts are set in the browser
and saved in the panel database (`DATA_DIR/panel.db`, table `kv`).

## When it opens

- There is no panel account in the environment (`PANEL_PASSWORD_HASH`, `PANEL_PASSWORD`) or in the database: the wizard starts at the first step, without login.
- There is a panel account but no BMC account (`BMC_USER`, `BMC_PASSWORD` are empty and there is nothing in the database): after login the wizard starts at the second step.
- Everything is set: there is no wizard, just the normal login. Values from the environment take priority over those saved by the wizard.

While there is no panel account, anyone who opens the panel address can create the first account. So run the wizard right after installation,
and expose the panel to the outside only after it. The account cannot be created a second time: `POST /api/setup/account` answers 409.

## Steps

1. **Account.** Name (`admin` by default), password of at least 12 characters, stored as bcrypt. Optionally, one-time codes:
   the panel shows a key and an `otpauth://` link, and the codes are enabled only after a correct code is entered.
2. **BMC discovery.** IPMI ping (RMCP, 623/udp) across `BMC_SUBNETS`; for the hosts that answer, the panel reads the web page title
   (this is how it recognises AMI MegaRAC, Supermicro, iDRAC, iLO, XClarity, OpenBMC) and the KVM port 7578. The MAC is visible only if the BMC
   is on the same network as the panel; otherwise it appears after the access check. The search starts when you enter the step or with the
   "Search again" button, runs for at most 3 minutes and can be stopped with a button; on its own, outside the wizard, it does not start. You can also enter the address manually.
3. **Access.** A BMC account with administrator rights. The check runs item by item, and progress is visible right away:
   - network: a response on 623/udp and 443/tcp;
   - IPMI: lanplus login and reading the LAN settings (also gives the MAC);
   - web: login to the BMC web UI and the privilege level;
   - board: model and serial number from FRU;
   - clock: difference from the panel; whole hours mean the BMC time zone, and the panel corrects the log time by itself.
   A network or IPMI error stops the check; the other items are only warnings. Only an account
   that passed the check is saved: the password is kept in memory until `POST /api/setup/bmc` and is not returned in responses.
4. **Done.** Server name (by default the model from FRU, `RD450x` for the RD450x), a summary, and what the panel does by itself: polling, the BMC login log, a settings copy once a day,
   searching for the BMC by MAC when the address changes.

## Installation

How to install the panel so that you reach the wizard: [deploy/install/README.md](../deploy/install/README.md).

## Where it is in the code

- `internal/app/setup.go`: wizard state, password rules, background search and check.
- `cmd/bmc-panel/setup.go`: the real search and check (`realSetup`) and the fake BMC (`fakeSetup`, the password `wrong` makes the check fail).
- `cmd/bmc-panel/creds.go`: the BMC account: environment, otherwise the database.
- `internal/api/routes_setup.go`: wizard requests, see [api.md](api.md#initial-setup).
- `web/src/features/setup`: wizard screens.

## How to check locally

```bash
cd web && pnpm build && cd ..
BMC_FAKE=1 COOKIE_SECURE=0 DATA_DIR=/tmp/bmc-setup go run ./cmd/bmc-panel
# open http://127.0.0.1:8090/ ; to start over, delete /tmp/bmc-setup
```
