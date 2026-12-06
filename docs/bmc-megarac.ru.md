# BMC сервера RD450x

**Русский** · [English](bmc-megarac.md)

Что известно о BMC и как с ним разговаривать. Всё проверено на живом сервере 04.12.2026.

## Железо и прошивка

Данные ниже сняты с сервера, на котором делалась панель; серийный номер, MAC и адреса заменены примерами.

- Плата Lenovo RD450x (ThinkServer), S/N AB12CD34. Стоит в обычном ATX-корпусе с ATX-блоком питания и двумя башенными кулерами, это не стоечный сервер.
- BMC: AMI MegaRAC SP, прошивка 2.36 (сборка 27.11.2018), веб-сервер lighttpd 1.4.23. **Redfish нет.**
- 2× Xeon E5-2698 v4, 8× 16 ГБ DDR4-1867 (у CPU1 занято 7 слотов, у CPU2 только A0), диски в отсеках 3–6, в PCIe NVMe Kingston, устройство Intel и GeForce GTX 1060.

## Сеть

- Выделенный порт BMC — IPMI-канал 4, MAC `00:00:5E:00:53:01`, адрес по DHCP (в примерах 192.0.2.107, шлюз 192.0.2.1).
- Общий порт — канал 1, MAC `00:00:5E:00:53:00`, VLAN 401, адреса нет.
- Открытые порты: 80/443 (веб), 22 (SSH BMC), 623/udp (IPMI), 7578/7582 (KVM), 5120/5124 (CD), 5122/5126 (FD), 5123/5127 (HD). Telnet выключен.
- Пояс часов BMC — местный (в примерах GMT+4).
- В примерах хост Proxmox на этой плате — 192.0.2.222.

## IPMI

```bash
ipmitool -I lanplus -H <адрес> -U "$BMC_USER" -P "$BMC_PASSWORD" <команда>
```

Полезные команды: `chassis status`, `chassis power on|soft|reset|cycle|off`, `chassis identify <сек>`, `chassis bootdev pxe|disk|bios|cdrom [options=persistent]`, `chassis policy always-on|previous|always-off`, `sdr elist`, `sel elist`, `sel clear`, `fru print`, `lan print 4`, `user list 1`, `sol activate`, `mc reset cold`.

Наборы шифров RMCP+: 0,1,2,3,6,7,8,11,12,15,16,17.

## Веб-API

Внутренний API веб-интерфейса. Им пользуется сама страница BMC, документации нет.

1. Вход: `POST /rpc/WEBSES/create.asp` с полями `WEBVAR_USERNAME`, `WEBVAR_PASSWORD`. В ответе (JS-подобный текст) — `SESSION_COOKIE` и `CSRFTOKEN`.
2. Вызовы: `POST /rpc/<метод>.asp`, cookie `SessionCookie=<SESSION_COOKIE>`, заголовок `CSRFTOKEN: <токен>`. Тело обязательно, хотя бы пустое (`-d ''`), иначе 411.
3. Ответ — между `//Dynamic Data Begin` и `//Dynamic data end`, вида `WEBVAR_JSONVAR_X = { WEBVAR_STRUCTNAME_X : [ {…}, {…}, {} ], HAPI_STATUS:0 }`. Строки в одинарных кавычках, последний элемент массива пустой.
4. Выход: `POST /rpc/WEBSES/logout.asp`.

Список методов берётся из скриптов страниц: разделы перечислены в `/nav/navobj.js`, у каждой страницы скрипт `/impl/<страница>_imp.js`.

Методы для чтения, которые точно отвечают: `getfwinfo`, `getallcpuinfo`, `getalldimminfo`, `getallhddinfo`, `getallpcieinfo`, `getalllancfg`, `getallservicescfg`, `getdnscfg`, `getntpcfg`, `getncsicfg`, `getnwbondcfg`, `getlicenseinfo`, `hoststatus`, `getsessioninfo`, `getdatetime`, `getbiosfwcfg`, `getvideoinfo`.

Методы записи (не проверялись): `setservicecfg`, `setnwconfig`, `setntpcfg`, `setdnscfg`, `setthreshold`, `setselcfg`, `clearsel`, `addmoduser`, `deluser`, `hostctl`, `setmediaimage`, `startredirection`, `ipmirestartservice` и другие. Опасные и в панель не входят: `startflash`, `startbiosflash`, `setfactorydefaults`, `prepflash`.

## Особенности этой сборки

- Датчики `PSU1_*` и `PSU2_*` рассчитаны на серверные блоки питания с PMBus. С ATX-блоком они ничего не значат: PSU1 «отсутствует», у PSU2 напряжения 0 В.
- Пустой разъём вентилятора показывает 0 об/мин, и из-за этого горит «Cooling/Fan Fault». Какие разъёмы заняты, зависит от сборки, поэтому панель узнаёт пустой разъём по поведению: вентилятор на нём не крутился за время хранения истории.
- `Inlet Amb Temp` без показаний: датчика нет.
- При каждой загрузке в журнале «Unrecoverable video controller failure», скорее всего из-за внешней видеокарты.
- KVM — только Java-клиент `/Java/jviewer.jnlp`, HTML5-консоли в этой прошивке нет.

## Подводные камни (найдено при разработке панели)

- **TLS.** Веб-сервер отдаёт только TLS 1.2 с шифром `AES256-GCM-SHA384` на обмене ключами RSA. Go с версии 1.22 такой шифр сам не предлагает, его надо включить явно (`internal/bmc/web/session.go`).
- **Пустое тело.** Вызов без параметров должен уходить с `Content-Length: 0`. Без заголовка — 411, а на тело из одного пробела обработчик зависает. Если таких запросов несколько, веб-сервер BMC перестаёт отвечать совсем (порт принимает соединение, ответа нет), IPMI при этом работает. 04.12.2026 так и случилось, и сам за полчаса веб не ожил.
- **Номера записей SEL** шестнадцатеричные (`a`, `b`, `700`), и журнал идёт не по номерам: после очистки номера продолжаются с 700.
- **Даты в журнале.** При сбитых часах BMC ставил записям 2029 год, поэтому панель держит порядок журнала как у BMC, а не сортирует по времени.
- **Запись служб: номер бита.** `getallservicescfg` отдаёт `SERVICEID` как маску (web 1, kvm 2, cd-media 4, … ssh 32, telnet 64), а `setservicecfg` ждёт в `SERVICEBIT` номер бита (ssh — 5). С маской BMC отвечает `HAPI_STATUS 460` или `388`. `CURSESS` уходит как есть, `MAXSESS` без бита 0x80. Запрос снят с родной страницы 04.12.2026 (Firefox, язык en-US: с другим языком скрипт входа BMC падает).
- **Версия прошивки** в `getfwinfo` записана в BCD: `FirmwareRevision2 = 54` означает 0x36, то есть 2.36.
- **Политика питания** на 04.12.2026 — `always-on` (всегда включаться после пропажи питания).
- **Включена ли учётка**, `ipmitool user list` не показывает, это берётся из `getalluserinfo` (`UserStatus`).
