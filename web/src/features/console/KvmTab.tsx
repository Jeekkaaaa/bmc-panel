import { useRef, useState } from "react";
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
import styles from "./Console.module.css";

const PHASE_TEXT = { idle: "Отключено", connecting: "Подключение…", open: "Подключено" } as const;

export function KvmTab() {
  const status = useApiData<KvmStatus>("/api/kvm", { interval: 10_000 });
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const vnc = useVnc(host);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fit, setFit] = useState("fit");
  const [typing, setTyping] = useState(false);
  const st = status.data;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/kvm/start");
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
      setError("Снимок не получился: экран не подключён");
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
  const setChrome = async (on: boolean) => {
    await apiPut("/api/kvm/chrome", { on }).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    status.reload();
  };
  return (
    <>
      <Panel
        title="Экран (KVM)"
        actions={
          <>
            <span className={styles.phase} aria-live="polite">{busy ? "Запуск клиента…" : PHASE_TEXT[vnc.phase]}
              {!busy && vnc.phase === "open" && st?.fps !== undefined && <span className="mono"> · {st.fps} кадр/с</span>}</span>
            {vnc.phase === "idle" && (
              <Button variant="primary" small disabled={busy} onClick={() => (running ? vnc.connect() : void start())}>
                {running ? "Подключиться" : "Включить экран"}
              </Button>
            )}
            <Button small disabled={vnc.phase !== "open"} onClick={vnc.sendCtrlAltDel}>Ctrl+Alt+Del</Button>
            <KeysMenu disabled={vnc.phase !== "open"} onSend={vnc.sendKeys} />
            <Button small disabled={vnc.phase !== "open"} onClick={() => setTyping(true)}>Вставить текст</Button>
            <Button small disabled={vnc.phase !== "open"} onClick={() => void takeSnapshot()}>Снимок</Button>
            <ToggleGroup
              label="Масштаб"
              value={fit}
              options={[{ value: "fit", label: "По окну" }, { value: "real", label: "1:1" }]}
              onChange={(v) => { setFit(v); vnc.setScale(v === "fit"); }}
            />
            {!st?.demo && (
              <ToggleGroup
                label="Меню JViewer"
                value={st?.chrome ? "on" : "off"}
                options={[{ value: "off", label: "Только экран" }, { value: "on", label: "С меню JViewer" }]}
                onChange={(v) => void setChrome(v === "on")}
              />
            )}
            <Button small disabled={vnc.phase !== "open"} onClick={() => void frame.current?.requestFullscreen()}>Во весь экран</Button>
            <Button small disabled={!running || busy} onClick={() => void stop()}>Выключить экран</Button>
          </>
        }
        footer={
          <span className="muted" style={{ fontSize: 12 }}>
            Экран показывает родной клиент KVM от BMC (JViewer), запущенный на машине панели. Если пять минут никто не смотрит, панель его гасит.
          </span>
        }
      >
        {st?.demo && running && <div className={styles.banner}><Banner tone="info">Заглушка BMC: вместо экрана сервера тестовое окно с часами.</Banner></div>}
        {(error || (st?.error && !running)) && (
          <div className={styles.banner}>
            <Banner tone="warn">Экран не запустился: {error ?? st?.error}</Banner>
            {st?.log && <pre className={styles.log}>{st.log}</pre>}
          </div>
        )}
        {running && st?.noFrames && (
          <div className={styles.banner}>
            <Banner tone="warn">
              BMC не присылает картинку: клиент подключился, но кадров нет. Выключите и снова включите экран.
              Не помогло — перезапустите BMC на странице «BMC: маяк и перезапуск», сервер это не затрагивает.
              Если и это не помогает, зависла видеочасть платы: она сбрасывается только полным обесточиванием сервера.
            </Banner>
          </div>
        )}
        {vnc.message && vnc.phase === "idle" && !error && <div className={styles.banner}><Banner tone="info">{vnc.message}</Banner></div>}
        <div ref={frame} className={styles.vnc}>
          <div ref={host} className={styles.vncHost} />
          {vnc.phase === "idle" && <div className={styles.vncIdle}>{running ? "Экран запущен, нажмите «Подключиться»" : "Экран выключен"}</div>}
        </div>
      </Panel>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>
        Образ ISO можно подключить к серверу и без экрана: <Link to={ROUTES.media}>Образы и приводы</Link>.
      </p>
      {typing && <TypeTextDialog type={vnc.typeKeysyms} onClose={() => setTyping(false)} />}
    </>
  );
}
