# Installing bmc-panel

[Русский](README.ru.md) · **English**

The panel goes into its own LXC container on a Proxmox VE host, or onto an existing x86_64 Linux system with systemd.
After installation open the panel address: the wizard creates the panel account, finds the BMC and checks access to it.
One panel, one server. The interface is in Russian and English; the language is switched in the panel.

## On a Proxmox host

The script asks for the container ID and name, storage and network (the defaults suit most setups),
downloads a Debian template, creates an unprivileged container (2 cores, 1 GB RAM, 8 GB disk) and installs the panel in it.

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/proxmox-lxc.sh)"
```

From a downloaded release, without fetching the panel from the internet:

```bash
tar -xzf bmc-panel-linux-amd64.tar.gz && bash bmc-panel/proxmox-lxc.sh
```

Unattended: `BMC_PANEL_YES=1 CT_IP=192.0.2.50/24 CT_GW=192.0.2.1 bash proxmox-lxc.sh`.
All variables are listed at the top of the script.

The container needs access to the BMC: UDP 623 (IPMI), TCP 443 (web) and 7578/7582 (KVM screen).
It is easiest to put the container on the same network as the BMC; the search then sees the BMC's MAC address too.

## On an existing Linux system

Tested on Debian 12/13, Ubuntu 24.04, Fedora 44, Rocky Linux 9 and Arch Linux; related systems work as well
(AlmaLinux, RHEL, Linux Mint and so on). Packages are installed with apt, dnf or pacman, whichever the system has.

```bash
curl -fsSL https://raw.githubusercontent.com/Jeekkaaaa/bmc-panel/main/deploy/install/install.sh | bash
```

or from an extracted release: `BMC_PANEL_TARBALL=bmc-panel-linux-amd64.tar.gz bash bmc-panel/install.sh`.

The installer installs `ipmitool` and, for the KVM screen, Java, Xvfb, x11vnc, xdotool and net-tools (`BMC_PANEL_KVM=0` skips the screen;
on RHEL-like systems EPEL is enabled for them, and on Fedora without Java 21 a newer Java is used; the KVM screen was tested with Java 21).
It puts the panel in `/opt/bmc-panel`, data in `/var/lib/bmc-panel`, settings in `/etc/bmc-panel.env`,
enables the `bmc-panel` service and opens the port in firewalld or ufw if they are active. Subnets to search for the BMC
are taken from the machine's addresses (`BMC_PANEL_SUBNETS` sets your own).

## After installation

- Complete the wizard right away: until the panel account exists, anyone who opens the address can complete it.
- The panel serves plain http on port 8095. Expose it only through a reverse proxy with HTTPS;
  then set `COOKIE_SECURE=1` in `/etc/bmc-panel.env`, and for a path like `/bmc/` set `BASE_PATH=/bmc`.
- Updating: press the button on the «Обновление панели» (panel update) page; the panel checks for releases every 6 hours and shows a badge in the header. Or run `install.sh` again: settings and data are kept. If a release changes the systemd unit or packages, its notes say so, and then `install.sh` is needed.
- Removal: `systemctl disable --now bmc-panel`, delete `/opt/bmc-panel`, `/var/lib/bmc-panel`, `/etc/bmc-panel.env`
  and `/etc/systemd/system/bmc-panel.service`, or delete the whole container.

## Releasing (for developers)

`scripts/release.sh v1.2.3` builds the archive and publishes the release to GitLab and GitHub; `--local` only builds the archive in `dist/`.
Development happens in GitLab; GitHub is its mirror, the main branch and tags arrive there automatically.
The installer downloads the archive from the permanent latest-release link, so nothing else is needed after a release.
