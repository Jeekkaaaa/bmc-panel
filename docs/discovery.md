# BMC discovery on the network

[Русский](discovery.ru.md) · **English**

The BMC address is usually assigned by DHCP and can change after a router or BMC reboot. The panel should find the BMC by itself and not ask the user to type in the address.

## Methods, from reliable to fallback

1. **Through the host itself (in-band).** The Proxmox host has `/dev/ipmi0` (the `ipmi_si` module). The command `ipmitool lan print 4` on the host returns the current IP and MAC of the BMC without any network. This needs access to the host: a small agent or an allowed command over SSH.
2. **IPMI ping across subnets.** RMCP/ASF Presence Ping on UDP 623 in the subnets from `BMC_SUBNETS`. Only BMCs answer, the answer comes in milliseconds, and a whole /24 is checked in a couple of seconds.
3. **By MAC.** The known MAC `00:00:5E:00:53:01` (and the vendor prefix) in the ARP table or in the router DHCP lease.
4. **Checking the find.** We confirm the candidate: `/rpc/WEBSES/create.asp` answers, `getalllancfg` returns the same MAC, `fru print` gives S/N AB12CD34. This way the panel does not connect to someone else's BMC.

## When to search

- On first start, if the address is not set.
- When the saved address stops responding.
- With the "Find BMC" button in settings.

We do not run background scanning on a timer. The found address is saved together with the MAC and S/N.

## How it is done in the panel

Methods 2 and 4 are implemented. The code is in `internal/discovery` (ping and subnet sweep) and `cmd/bmc-panel/locate.go` (checking and storage).

- Subnets are set by `BMC_SUBNETS`, by default `10.0.0.0/24,192.168.0.0/24`. Nothing larger than a /22 is swept. Ping runs on 64 addresses in parallel, and a /24 takes 2–3 seconds.
- The saved address is checked first, and subnets are swept only if it is silent or not ours.
- The panel confirms a candidate over IPMI with its own account: the MAC from `lan print` is compared with `BMC_MAC` or the remembered one, and the serial number from `fru print` with the remembered one. On the first connection both are remembered.
- The address, MAC and serial number are stored in the `kv` table of the panel database (`bmc_host`, `bmc_mac`, `bmc_serial`). The saved address takes priority over `BMC_HOST`, and `BMC_HOST` does not need to be set at all.
- The panel searches by itself when there has been no connection for 3 minutes, and no more often than once every 10 minutes. The "Find BMC" button is in the red "No connection to the BMC" banner and on the "Maintenance / BMC" page, and calls `POST /api/bmc/discover`. Each search is written to the audit log as `bmc.discover`.

Method 1 (through the host) is not implemented: the panel has no access to the Proxmox host.

## Advice for the future

The simplest way to avoid searching is to pin the address to the MAC `00:00:5E:00:53:01` in the router DHCP. The search is still needed in case the board is moved to another network.
