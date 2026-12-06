# Deployment

[Русский](deploy.ru.md) · **English**

The usual way is the installer: [deploy/install/README.md](../deploy/install/README.md). This page covers what it installs
and how the panel is laid out on the machine, if you install or update by hand.

It is convenient to keep the panel in an LXC container on the same Proxmox node where the board is installed. If the node is off,
the panel is unavailable with it; for power control in that case the native BMC web interface remains.

## Container

- Debian 12/13, 2 cores, 1 GB memory + 512 MB swap, 8 GB disk, unprivileged, nesting, autostart.
- A network from which the BMC is visible: UDP 623, TCP 443 and 7578/7582. Best of all, the same network as the BMC.
- Packages: `ipmitool`, for the KVM screen — `xvfb x11vnc xdotool net-tools openjdk-21-jre` (Java with window support, not headless; `net-tools` provides `ifconfig`, without it JViewer gets no video).
  For the image folder — `samba`, for access rules — `nftables`.

## Files

| Where | What |
|---|---|
| `/opt/bmc-panel/bmc-panel` | executable (the interface is embedded) |
| `/etc/bmc-panel.env` | settings and passwords, mode 600; sample `deploy/bmc-panel.env.example` |
| `/etc/systemd/system/bmc-panel.service` | service, `deploy/bmc-panel.service` |
| `/var/lib/bmc-panel` | SQLite database, KVM screen folder, ISO images |
| `/etc/nftables.conf` | optional: who can open port 8095 and 445, `deploy/bmc-panel.nft` |
| `/etc/samba/smb.conf` | optional: read-only image share `[media]`, `deploy/smb.conf`; see `docs/media.md` |

## Access

The panel listens on http on port 8095. Expose it only through a reverse proxy with HTTPS: in `/etc/bmc-panel.env`
set `COOKIE_SECURE=1`, and if the panel is not opened from the root, set `BASE_PATH`, for example `/bmc`.

## Updating

Run the installer again (`install.sh`): settings and data stay. By hand, from source:

```bash
cd web && pnpm run build && cd ..
CGO_ENABLED=0 go build -o bmc-panel ./cmd/bmc-panel
scp bmc-panel root@<panel address>:/opt/bmc-panel/bmc-panel.new
ssh root@<panel address> 'mv /opt/bmc-panel/bmc-panel.new /opt/bmc-panel/bmc-panel && systemctl restart bmc-panel'
```

A restart cuts off an open KVM screen. The BMC keeps the cut-off screen session; if after the restart the screen stays
black with "0 fps", saving the KVM service on the "Services" page without changes helps: the BMC restarts its own screen service.
