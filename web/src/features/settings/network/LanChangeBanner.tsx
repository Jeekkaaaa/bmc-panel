import { useEffect, useState } from "react";
import type { LanChange } from "@/shared/api/types";
import { Banner, Button } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { isOpen, lanText, leftText } from "./lanChange";
import styles from "./Network.module.css";

/** Плашка над формой сети: идущая смена с отсчётом до отката, или итог последней. */
export function LanChangeBanner({ onSettled }: { onSettled: () => void }) {
  const ch = useApiData<LanChange | null>("/api/network/lan/change", { interval: 2000 });
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const c = ch.data;
  const open = isOpen(c);

  const deadline = c?.deadline;
  useEffect(() => {
    if (!open) return;
    setNow(Date.now()); // отсчёт от момента, когда пришла смена, а не когда открыли страницу
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [open, deadline]);

  const state = c?.state;
  useEffect(() => {
    if (state === "confirmed" || state === "reverted" || state === "failed") onSettled();
  }, [state, onSettled]);

  if (!c || hidden === c.deadline + c.state) return null;

  const act = async (path: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiPost(path);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      ch.reload();
    }
  };

  const left = leftText(c.deadline, now);
  const buttons = (
    <span className={styles.bannerActions}>
      {c.state === "waiting" && <Button variant="primary" small disabled={busy} onClick={() => void act("/api/network/lan/confirm")}>Оставить новые</Button>}
      <Button small disabled={busy} onClick={() => void act("/api/network/lan/revert")}>Вернуть старые</Button>
    </span>
  );

  let body;
  switch (c.state) {
    case "checking":
      body = (
        <Banner tone="warn">
          Ищем BMC по новым настройкам ({lanText(c.new)}). Если не подтвердить за <b className="mono">{left}</b>, панель вернёт старые ({lanText(c.old)}).
          {c.message && <> {c.message}.</>}
          {buttons}
        </Banner>
      );
      break;
    case "waiting":
      body = (
        <Banner tone="warn">
          BMC отвечает по адресу <span className="mono">{c.host}</span>. Проверьте, что всё работает, и оставьте новые настройки. Иначе через <b className="mono">{left}</b> панель вернёт старые ({lanText(c.old)}).
          {buttons}
        </Banner>
      );
      break;
    case "reverting":
      body = <Banner tone="warn">Возвращаем старые настройки сети ({lanText(c.old)})…</Banner>;
      break;
    default:
      body = (
        <Banner tone={c.state === "failed" ? "crit" : "info"}>
          {c.message.charAt(0).toUpperCase() + c.message.slice(1)}.
          <span className={styles.bannerActions}><Button small onClick={() => setHidden(c.deadline + c.state)}>Скрыть</Button></span>
        </Banner>
      );
  }
  return (
    <div className={styles.change}>
      {body}
      {error && <Banner tone="crit">{error}</Banner>}
    </div>
  );
}
