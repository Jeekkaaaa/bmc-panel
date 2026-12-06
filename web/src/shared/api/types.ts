// Типы ответов API. Источник правды — docs/api.md.

export type Status = "ok" | "warn" | "crit" | "off";
export type PowerState = "on" | "off" | string;

export interface SessionInfo {
  user?: string;
  totp: boolean;
  /** учётки панели ещё нет: открыть мастер настройки */
  setup?: boolean;
  /** название сервера */
  server?: string;
}

/** GET /api/server */
export interface ServerInfo {
  name: string;
  /** правила ATX-сборки RD450x: auto — если плата узнана как RD450x */
  atx: "auto" | "on" | "off";
  atxActive: boolean;
  product: string;
}

/** Что осталось настроить (GET /api/setup, без входа). */
export interface SetupStatus {
  account: boolean;
  bmc: boolean;
  needed: boolean;
  subnets: string[] | null;
  fake: boolean;
}

export interface SetupCandidate {
  ip: string;
  mac?: string;
  title?: string;
  vendor?: string;
  web: boolean;
  kvm: boolean;
  ms: number;
  known?: boolean;
}

export interface SetupScan {
  running: boolean;
  done: number;
  total: number;
  subnets: string[] | null;
  found: SetupCandidate[] | null;
  error?: string;
}

export type CheckState = "wait" | "run" | "ok" | "warn" | "fail" | "skip";

export interface CheckStep {
  key: string;
  title: string;
  state: CheckState;
  detail?: string;
  value?: string;
}

export interface SetupCheck {
  running: boolean;
  host: string;
  user: string;
  steps: CheckStep[] | null;
  ok: boolean;
  seconds: number;
  info: { mac?: string; product?: string; serial?: string };
}

export interface SetupAccountResult {
  totpSecret?: string;
  otpauth?: string;
}

export interface BmcLink {
  host: string;
  reachable: boolean;
  lastOk: string | null;
  error: string;
  fake: boolean;
}

export interface Chassis {
  powerOn: boolean;
  policy: PowerPolicy;
  lastEvent: string;
  intrusion: boolean;
  driveFault: boolean;
  fanFault: boolean;
  powerFault: boolean;
  powerOnHours: number;
}

export interface HealthItem {
  key: "cpu" | "memory" | "cooling" | "temps" | "voltages" | "disks" | "psu" | "chassis" | string;
  title: string;
  status: Status;
  text: string;
}

export interface PanelState {
  bmc: BmcLink;
  power: PowerState;
  chassis: Chassis;
  health: HealthItem[];
  overall: Status;
}

export type SensorKind = "temp" | "fan" | "volt" | "power" | "current" | "other";

export interface Thresholds {
  lnr: number | null;
  lc: number | null;
  lnc: number | null;
  unc: number | null;
  uc: number | null;
  unr: number | null;
}

export interface Sensor {
  name: string;
  kind: SensorKind;
  value: number | null;
  unit: string;
  status: Status;
  hidden: boolean;
  note: string;
  thresholds: Thresholds;
  /** Пороги, какими панель увидела их в первый раз, до правок через панель. Нет — ещё не запомнила. */
  original?: { thresholds: Thresholds; since: string };
}

export type HistoryPeriod = "1h" | "6h" | "24h" | "7d";

export interface HistorySeries {
  name: string;
  unit: string;
  /** [unix-секунды, значение], null — пропуск */
  points: Array<[number, number | null]>;
}

export interface HistoryResponse {
  series: HistorySeries[];
}

export interface Cpu {
  socket: number;
  present: boolean;
  model: string;
  mhz: number;
}

export interface Dimm {
  slot: string;
  present: boolean;
  sizeGb: number;
  vendor: string;
  mhz: number;
  temp: number | null;
}

export interface Disk {
  bay: number;
  present: boolean;
  vendor: string;
  model: string;
  serial: string;
}

export interface PcieDevice {
  slot: number;
  present: boolean;
  vendorId: number;
  deviceId: number;
  name: string;
}

export interface Inventory {
  product: string;
  serial: string;
  board: string;
  firmware: string;
  fwBuild: string;
  cpus: Cpu[];
  dimms: Dimm[];
  disks: Disk[];
  pcie: PcieDevice[];
  /** Когда состав прочитан у BMC; null — ещё не читался. */
  readAt?: string | null;
}

export type PowerAction = "on" | "soft" | "reset" | "cycle" | "off";
export type PowerPolicy = "always-on" | "previous" | "always-off";

export type BootDevice = "none" | "disk" | "pxe" | "cdrom" | "bios";

export interface BootConfig {
  device: BootDevice;
  persistent: boolean;
  uefi: boolean;
}

export type EventSeverity = "crit" | "warn" | "info" | "ok";

export interface BmcEvent {
  id: number;
  time: string | null;
  sensor: string;
  message: string;
  original: string;
  severity: EventSeverity;
  known: boolean;
  note: string;
  /** тревога (наступление события), а не возврат в норму */
  asserted?: boolean;
  /** какой порог задела запись («Lower Non-critical»); нет — запись не о пороге */
  threshold?: string;
}

export interface EventsResponse {
  used: number;
  capacity: number;
  items: BmcEvent[];
}

export interface AuditRecord {
  id: number;
  time: string;
  user: string;
  action: string;
  params: string;
  ok: boolean;
  error: string;
}

export type LanSource = "dhcp" | "static" | string;

export interface LanConfig {
  channel: number;
  source: LanSource;
  ip: string;
  mask: string;
  gateway: string;
  mac: string;
  vlan: number;
}

export type LanChangeState = "checking" | "waiting" | "reverting" | "confirmed" | "reverted" | "failed";

/** Идущая или последняя смена сети BMC (GET /api/network/lan/change). */
export interface LanChange {
  state: LanChangeState;
  old: LanConfig;
  new: LanConfig;
  host: string;
  deadline: string;
  message: string;
}

export interface NtpConfig {
  enabled: boolean;
  server1: string;
  server2: string;
}

/** Часы BMC: time — настоящее время по его часам, offsetMin — пояс, driftSec — расхождение сверх пояса. */
export interface ClockInfo {
  time: string;
  timezone: string;
  offsetMin: number;
  driftSec: number;
}

export interface NetworkInfo {
  lan: LanConfig;
  ntp: NtpConfig;
  clock: ClockInfo;
  ntpError: string;
}

export interface BmcService {
  id: number;
  name: string;
  title: string;
  enabled: boolean;
  nsPort: number;
  secPort: number;
  timeout: number;
  iface: string;
  usedByPanel: boolean;
}

export type UserPrivilege = "administrator" | "operator" | "user" | "no access";

export interface BmcUser {
  id: number;
  name: string;
  enabled: boolean;
  privilege: UserPrivilege;
  ipmi: boolean;
  usedByPanel: boolean;
}

export interface UsersResponse {
  items: BmcUser[];
  free: number[];
}

export interface ApiErrorBody {
  error: string;
}

export interface KvmStatus {
  running: boolean;
  demo: boolean;
  chrome: boolean;
  since?: string;
  error: string;
  log: string;
  fps?: number;
  noFrames: boolean;
  /** Какая по счёту попытка перезапуска клиента идёт, из retryMax. */
  retry?: number;
  retryMax?: number;
  /** Клиент перезапускается: экран выключен ненадолго. */
  retrying?: boolean;
  /** Панель ждёт кадров и перезапустит клиент, если их не будет. */
  watching?: boolean;
  /** Все попытки кончились, кадров нет. */
  gaveUp?: boolean;
  /** Экран выключен в настройках панели (KVM=0). */
  disabled?: boolean;
}

export interface MediaFile {
  name: string;
  size: number;
  modified: string;
}

export interface MediaView {
  dir: string;
  files: MediaFile[];
}

/** Запись журнала входов в BMC (GET /api/bmc/log). */
export interface BmcLogin {
  time: string;
  channel: string;
  action: string;
  ip: string;
  user: string;
  severity: "ok" | "warn";
  raw: string;
}

export interface BmcLogView {
  items: BmcLogin[];
  syncedAt: string | null;
  error: string;
}

/** Копия настроек BMC в базе панели (GET /api/bmc/backups). */
export type ConfigBackupKind = "manual" | "auto" | "before-restore" | "import";

export interface ConfigBackupInfo {
  id: number;
  time: string;
  user: string;
  kind: ConfigBackupKind;
  fingerprint: string;
  size: number;
  /** настройки те же, что в предыдущей (более старой) копии */
  sameAsPrev: boolean;
}

export interface BackupTask {
  kind: "backup" | "restore";
  step: string;
  started: string;
  finished: string | null;
  error: string;
  id: number;
  note: string;
}

export interface ConfigBackupsView {
  items: ConfigBackupInfo[];
  task: BackupTask | null;
  autoChecked: string | null;
  autoEveryHours: number;
}

export interface BackupFile {
  name: string;
  size: number;
  encrypted: boolean;
  section: string;
}

export interface BackupChange {
  name: string;
  section: string;
  kind: "changed" | "added" | "removed";
}

export interface ConfigBackupDetail extends ConfigBackupInfo {
  version: string;
  files: BackupFile[];
  prevId: number;
  changes: BackupChange[];
  parseError: string;
}

/** Образы с общей папки, которые BMC подключает к серверу сам (GET /api/media/remote). */
export type MediaKind = "cd" | "fd" | "hd";

export interface MediaShare {
  enabled: boolean;
  type: "nfs" | "cifs";
  server: string;
  path: string;
  user: string;
  /** только на запись; пусто — оставить тот, что в BMC */
  password?: string;
  domain: string;
}

export interface MediaImage {
  index: number;
  name: string;
  kind: MediaKind;
}

export interface MediaSlot {
  kind: MediaKind;
  index: number;
  image: string;
  state: "idle" | "active" | "starting" | "error";
  code: number;
}

export interface RemoteMediaView {
  share: MediaShare;
  images: MediaImage[];
  slots: MediaSlot[];
  mountError: boolean;
  panelShare: MediaShare | null;
  usingPanel: boolean;
}

/** GET /api/update */
export interface UpdateInfo {
  current: string;
  latest: { version: string; notes: string; published: string; url: string } | null;
  available: boolean;
  checked: string | null;
  error: string;
  auto: boolean;
  /** сборка для разработки: обновлений не получает */
  dev: boolean;
  state: "idle" | "downloading" | "installing" | "restarting" | "failed";
  done: number;
  total: number;
}

export interface AccountSession {
  /** начало хеша токена: по нему сеанс завершают */
  id: string;
  current: boolean;
  /** когда вошли; null — сеанс старше записи этих сведений */
  created: string | null;
  ip: string;
  agent: string;
}

export interface AccountInfo {
  user: string;
  /** учётка задана в файле настроек службы: здесь не меняется */
  env: boolean;
  totp: boolean;
  /** коды заданы в файле настроек службы */
  totpEnv: boolean;
  minLen: number;
  sessions: AccountSession[];
}

export interface TotpStart {
  secret: string;
  otpauth: string;
  /** картинка QR (data:image/png) */
  qr?: string;
}
