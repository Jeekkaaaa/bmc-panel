# ISO images without the screen

[Русский](media.ru.md) · **English**

The BMC RD450x can mount a shared folder itself (NFS or Samba) and attach an image from it to the server as a USB CD/DVD drive, floppy or disk. The KVM screen and a computer with the Java client are not needed for this. In the BMC web interface menu the "Images Redirection" item is hidden, but the firmware supports it: `getprojectcfg.asp` has `IMG_REDIRECTION` and `RMEDIA`.

The panel section "Images and drives" shows the drives, the folder and the images uploaded to the panel.

## BMC calls

- `getmediacfg` / `setmediacfg` — the folder: `RMEDIAENABLE`, `IP_ADDR`, `SRC_PATH`, `SHR_TYPE` (0 — NFS, 1 — Samba), `UNAME`, `PWORD`, `DOMAIN_NAME`. The BMC does not return the saved password (`PWORD` is empty), so for Samba the password is sent on every save; without it the reply is `HAPI_STATUS 410` (code 0x9A).
- `getrmediaimages` — images in the folder (`IMAGE_INDEX`, `IMAGE_NAME`, `IMAGE_TYPE`: 1 — CD, 2 — floppy, 4 — disk). `HAPI_STATUS -1` — the folder could not be mounted.
- `getrmediacfg` — drives: `IMAGE_TYPE`, `IMAGE_TYPE_INDEX`, `IMAGE_NAME`, `IMAGE_REDIRECT` (0 — free, 1 — attached, 100 — attaching, otherwise an error code).
- `startredirection` — `MEDIA_TYPE=1`, `IMAGE_TYPE`, `IMAGE_INDEX` (on attach — the image number, on detach — the drive number), `START_BIT` 1/0.

The code is `internal/bmc/web/media.go`, the rules are `internal/app/remotemedia.go`.

## Panel folder

The panel serves its own image folder (`DATA_DIR/media`) over Samba, read-only: `deploy/smb.conf`, account `bmcmedia` without system login, password in `MEDIA_SHARE_PASSWORD`. It is enabled by the `MEDIA_SHARE_HOST` variable, the address at which the BMC can reach the panel; then the "Panel folder" button appears in the section. Port 445 in the container is open only to the BMC network (`deploy/bmc-panel.nft`).

## Network: the BMC must reach the folder

The BMC connects to the folder itself, so it needs a route to the machine that holds it. If the panel and the BMC are on the same network, or there is a route between their networks, nothing needs to be done. If the panel is on a network the BMC does not know (for example, an internal network behind the host NAT, while the BMC gateway is a home router), packets from the BMC to the panel go nowhere, and `getrmediaimages` answers `-1`.

Options, any of them solves it:

1. Forwarding on the host: TCP 445 from the host address on the BMC network to the panel address. Then `MEDIA_SHARE_HOST` is the host address.
2. A second address for the container directly on the BMC network, free and outside the DHCP pool. Then `MEDIA_SHARE_HOST` is this address.
3. A route on the BMC network router to the panel network.

Your own NFS/Samba folder on the BMC network (for example, a NAS) works without this: you can set it with the "Custom folder…" button.
