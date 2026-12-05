import { useEffect, useRef, useState } from "react";
import type { KvmStatus } from "@/shared/api/types";
import { Banner, Button, Panel, ToggleGroup } from "@/shared/ui";
import { apiPost, apiPut } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { KeysMenu } from "./KeysMenu";
import { snapshotName } from "./keys";
import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { TypeTextDialog } from "./TypeTextDialog";
import { useVnc } from "./useVnc";
import { t } from "./i18n";
import styles from "./Console.module.css";

const PHASE_TEXT = { idle: t("Отключено"), connecting: t("Подключение…"), open: t("Подключено") } as const;

export function KvmTab() {
  const [watch, setWatch] = useState(false);
  const status = useApiData<KvmStatus>("/api/kvm", { interval: watch ? 2000 : 10_000 });
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const vnc = useVnc(host);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fit, setFit] = useState("fit");
  const [typing, setTyping] = useState(false);
  const st = status.data;
  // Человек хочет видеть экран: после перезапуска клиента панелью переподключаемся сами.
  const wanted = useRef(false);
  const shownSince = useRef<string | undefined>(undefined);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/kvm/start");
      wanted.current = true;
      status.reload();
      vnc.connect();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      status.reload();
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    wanted.current = false;
    vnc.disconnect();
    setBusy(true);
    try {
      await apiPost("/api/kvm/stop");
    } finally {
      setBusy(false);
      status.reload();
    }
  };

  const takeSnapshot = async () => {
    const blob = await vnc.snapshot();
    if (!blob) {
      setError(t("Снимок не получился: экран не подключён"));
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = snapshotName("rd450x", new Date());
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const running = !!st?.running;
  const off = !!st?.disabled;
  const retrying = !!st?.retrying;
  // Пока клиент ждёт первых кадров или перезапускается, состояние нужно чаще.
  useEffect(() => { setWatch(!!st?.watching); }, [st?.watching]);
  useEffect(() => {
    if (vnc.phase === "open") { wanted.current = true; shownSince.current = st?.since; }
  }, [vnc.phase, st?.since]);
  // Клиент запущен заново (сменилось время запуска), а мы отключились: подключаемся к новому.
  // VNC нового клиента поднимается чуть позже, чем панель говорит «запущен», поэтому при отказе
  // пробуем ещё раз через 3 с, до 10 раз на один запуск.
  const autoTry = useRef<{ since?: string; n: number; at: number }>({ n: 0, at: 0 });
  useEffect(() => {
    if (!wanted.current || !running || vnc.phase !== "idle" || !st?.since || st.since === shownSince.current) return;
    const t = autoTry.current;
    if (t.since !== st.since) Object.assign(t, { since: st.since, n: 0, at: 0 });
    if (t.n >= 10 || Date.now() - t.at < 3000) return;
    t.n++;
    t.at = Date.now();
    vnc.connect();
  }, [running, vnc, st]);
  const setChrome = async (on: boolean) => {
    await apiPut("/api/kvm/chrome", { on }).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    status.reload();
  };
  return (
    <>
      <Panel
        title={t("Экран (KVM)")}
        actions={
          <>
            <span className={styles.phase} aria-live="polite">{busy ? t("Запуск клиента…") : PHASE_TEXT[vnc.phase]}
              {!busy && vnc.phase === "open" && st?.fps !== undefined && <span className="mono"> · {t("{n} кадр/с", { n: st.fps })}</span>}</span>
            {vnc.phase === "idle" && (
              <Button variant="primary" small disabled={busy || retrying || off} onClick={() => (running ? vnc.connect() : void start())}>
                {running ? t("Подключиться") : t("Включить экран")}
              </Button>
            )}
            <Button small disabled={vnc.phase !== "open"} onClick={vnc.sendCtrlAltDel}>Ctrl+Alt+Del</Button>
            <KeysMenu disabled={vnc.phase !== "open"} onSend={vnc.sendKeys} />
            <Button small disabled={vnc.phase !== "open"} onClick={() => setTyping(true)}>{t("Вставить текст")}</Button>
            <Button small disabled={vnc.phase !== "open"} onClick={() => void takeSnapshot()}>{t("Снимок")}</Button>
            <ToggleGroup
              label={t("Масштаб")}
              value={fit}
              options={[{ value: "fit", label: t("По окну") }, { value: "real", label: "1:1" }]}
              onChange={(v) => { setFit(v); vnc.setScale(v === "fit"); }}
            />
            {!st?.demo && (
              <ToggleGroup
                label={t("Меню JViewer")}
                value={st?.chrome ? "on" : "off"}
                options={[{ value: "off", label: t("Только экран") }, { value: "on", label: t("С меню JViewer") }]}
                onChange={(v) => void setChrome(v === "on")}
              />
            )}
            <Button small disabled={vnc.phase !== "open"} onClick={() => void frame.current?.requestFullscreen()}>{t("Во весь экран")}</Button>
            <Button small disabled={(!running && !retrying) || busy} onClick={() => void stop()}>{t("Выключить экран")}</Button>
          </>
        }
        footer={
          <span className="muted" style={{ fontSize: 12 }}>
            {t("Экран показывает родной клиент KVM от BMC (JViewer), запущенный на машине панели. Если пять минут никто не смотрит, панель его гасит.")}
          </span>
        }
      >
        {off && (
          <div className={styles.banner}>
            <Banner tone="info">
              {t("Экран KVM в этой панели выключен")} (<span className="mono">KVM=0</span> {t("в")} <span className="mono">/etc/bmc-panel.env</span>).
              {t("Чтобы включить, поставьте")} <span className="mono">KVM=1</span> {t("и перезапустите службу bmc-panel; для экрана нужны Java, Xvfb и x11vnc.")}
            </Banner>
          </div>
        )}
        {st?.demo && running && <div className={styles.banner}><Banner tone="info">{t("Заглушка BMC: вместо экрана сервера тестовое окно с часами.")}</Banner></div>}
        {(error || (st?.error && !running)) && (
          <div className={styles.banner}>
            <Banner tone="warn">{t("Экран не запустился: {err}", { err: error ?? st?.error ?? "" })}</Banner>
            {st?.log && <pre className={styles.log}>{st.log}</pre>}
          </div>
        )}
        {st?.watching && st.retry !== undefined && (
          <div className={styles.banner}>
            <Banner tone="info">
              {t("BMC не присылал картинку, панель перезапускает клиент: попытка {n} из {max}.", { n: st.retry, max: st.retryMax ?? "" })}{" "}
              {t("Экран переподключится сам.")}
            </Banner>
          </div>
        )}
        {running && st?.noFrames && !st.watching && (
          <div className={styles.banner}>
            <Banner tone="warn">
              {st.gaveUp ? t("BMC так и не прислал картинку за {max} попыток.", { max: st.retryMax ?? "" }) : t("BMC перестал присылать картинку.")}{" "}
              {t("Выключите экран и включите снова через пару минут.")}{" "}
              {t("Не помогло — перезапустите BMC на странице «BMC → Маяк и перезапуск», сервер это не затрагивает.")}
            </Banner>
          </div>
        )}
        {vnc.message && vnc.phase === "idle" && !error && <div className={styles.banner}><Banner tone="info">{vnc.message}</Banner></div>}
        <div ref={frame} className={styles.vnc}>
          <div ref={host} className={styles.vncHost} />
          {vnc.phase === "idle" && !off && <div className={styles.vncIdle}>{retrying ? t("Клиент перезапускается…") : running ? t("Экран запущен, нажмите «Подключиться»") : t("Экран выключен")}</div>}
        </div>
      </Panel>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>
        {t("Образ ISO можно подключить к серверу и без экрана:")} <Link to={ROUTES.media}>{t("Образы и приводы")}</Link>.
      </p>
      {typing && <TypeTextDialog type={vnc.typeKeysyms} onClose={() => setTyping(false)} />}
    </>
  );
}
