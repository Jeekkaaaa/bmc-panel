# RD450x server BMC

[Русский](bmc-megarac.ru.md) · **English**

What is known about the BMC and how to talk to it. Everything was checked on a live server on 2026-12-04.

## Hardware and firmware

The data below was taken from the server the panel was built on; the serial number, MAC and addresses are replaced with examples.

- Lenovo RD450x board (ThinkServer), S/N AB12CD34. It sits in a regular ATX case with an ATX power supply and two tower coolers; it is not a rack server.
- BMC: AMI MegaRAC SP, firmware 2.36 (build of 2018-11-27), lighttpd 1.4.23 web server. **There is no Redfish.**
- 2× Xeon E5-2698 v4, 8× 16 GB DDR4-1867 (CPU1 has 7 slots populated, CPU2 only A0), drives in bays 3–6, a Kingston NVMe in PCIe, an Intel device and a GeForce GTX 1060.

## Network

- The dedicated BMC port is IPMI channel 4, MAC `00:00:5E:00:53:01`, address from DHCP (in the examples 192.0.2.107, gateway 192.0.2.1).
- The shared port is channel 1, MAC `00:00:5E:00:53:00`, VLAN 401, no address.
- Open ports: 80/443 (web), 22 (BMC SSH), 623/udp (IPMI), 7578/7582 (KVM), 5120/5124 (CD), 5122/5126 (FD), 5123/5127 (HD). Telnet is off.
- The BMC clock time zone is local (GMT+4 in the examples).
- In the examples, the Proxmox host on this board is 192.0.2.222.

## IPMI

```bash
ipmitool -I lanplus -H <address> -U "$BMC_USER" -P "$BMC_PASSWORD" <command>
```

Useful commands: `chassis status`, `chassis power on|soft|reset|cycle|off`, `chassis identify <sec>`, `chassis bootdev pxe|disk|bios|cdrom [options=persistent]`, `chassis policy always-on|previous|always-off`, `sdr elist`, `sel elist`, `sel clear`, `fru print`, `lan print 4`, `user list 1`, `sol activate`, `mc reset cold`.

RMCP+ cipher suites: 0,1,2,3,6,7,8,11,12,15,16,17.

## Web API

This is the internal API of the web UI. The BMC page itself uses it; there is no documentation.

1. Login: `POST /rpc/WEBSES/create.asp` with the fields `WEBVAR_USERNAME`, `WEBVAR_PASSWORD`. The response (JS-like text) contains `SESSION_COOKIE` and `CSRFTOKEN`.
2. Calls: `POST /rpc/<method>.asp`, cookie `SessionCookie=<SESSION_COOKIE>`, header `CSRFTOKEN: <token>`. A body is required, even an empty one (`-d ''`), otherwise 411.
3. The response is between `//Dynamic Data Begin` and `//Dynamic data end`, in the form `WEBVAR_JSONVAR_X = { WEBVAR_STRUCTNAME_X : [ {…}, {…}, {} ], HAPI_STATUS:0 }`. Strings use single quotes, and the last array element is empty.
4. Logout: `POST /rpc/WEBSES/logout.asp`.

The method list comes from the page scripts: the sections are listed in `/nav/navobj.js`, and each page has a script `/impl/<page>_imp.js`.

Read methods that are known to respond: `getfwinfo`, `getallcpuinfo`, `getalldimminfo`, `getallhddinfo`, `getallpcieinfo`, `getalllancfg`, `getallservicescfg`, `getdnscfg`, `getntpcfg`, `getncsicfg`, `getnwbondcfg`, `getlicenseinfo`, `hoststatus`, `getsessioninfo`, `getdatetime`, `getbiosfwcfg`, `getvideoinfo`.

Write methods (not tested): `setservicecfg`, `setnwconfig`, `setntpcfg`, `setdnscfg`, `setthreshold`, `setselcfg`, `clearsel`, `addmoduser`, `deluser`, `hostctl`, `setmediaimage`, `startredirection`, `ipmirestartservice` and others. Dangerous ones are not part of the panel: `startflash`, `startbiosflash`, `setfactorydefaults`, `prepflash`.

## Quirks of this build

- The `PSU1_*` and `PSU2_*` sensors are meant for server power supplies with PMBus. With an ATX power supply they mean nothing: PSU1 is "absent", and PSU2 shows 0 V voltages.
- An empty fan header shows 0 rpm, and because of this "Cooling/Fan Fault" is lit. Which headers are used depends on the build, so the panel recognises an empty header by behaviour: the fan on it did not spin during the history retention period.
- `Inlet Amb Temp` has no readings: there is no sensor.
- On every boot the log has "Unrecoverable video controller failure", most likely because of the external video card.
- KVM is only the Java client `/Java/jviewer.jnlp`; this firmware has no HTML5 console.

## Pitfalls (found while developing the panel)

- **TLS.** The web server offers only TLS 1.2 with the `AES256-GCM-SHA384` cipher on RSA key exchange. Since version 1.22, Go does not offer this cipher by itself, so it has to be enabled explicitly (`internal/bmc/web/session.go`).
- **Empty body.** A call without parameters must be sent with `Content-Length: 0`. Without the header it is 411, and a body of a single space makes the handler hang. If there are several such requests, the BMC web server stops responding entirely (the port accepts the connection, but there is no response), while IPMI keeps working. This happened on 2026-12-04, and the web UI did not recover by itself within half an hour.
- **SEL record numbers** are hexadecimal (`a`, `b`, `700`), and the log is not ordered by number: after a clear, the numbers continue from 700.
- **Dates in the log.** With a wrong clock, the BMC gave records the year 2029, so the panel keeps the log order as the BMC has it and does not sort by time.
- **Writing services: bit number.** `getallservicescfg` returns `SERVICEID` as a mask (web 1, kvm 2, cd-media 4, … ssh 32, telnet 64), while `setservicecfg` expects a bit number in `SERVICEBIT` (ssh is 5). With a mask the BMC answers `HAPI_STATUS 460` or `388`. `CURSESS` is sent as is, `MAXSESS` without bit 0x80. The request was captured from the native page on 2026-12-04 (Firefox, en-US language: with another language the BMC login script fails).
- **Firmware version** in `getfwinfo` is stored in BCD: `FirmwareRevision2 = 54` means 0x36, that is 2.36.
- **Power policy** as of 2026-12-04 is `always-on` (always power on after power loss).
- **Whether an account is enabled** is not shown by `ipmitool user list`; it comes from `getalluserinfo` (`UserStatus`).
