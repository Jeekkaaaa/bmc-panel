import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SessionInfo, SetupStatus } from "@/shared/api/types";
import { api, setUnauthorizedHandler } from "@/platform/api/client";
import { apiUrl } from "@/shared/config/base";
import { t } from "./i18n";

type Phase = "loading" | "anon" | "authed";

interface SessionApi {
  phase: Phase;
  user: string;
  /** нужен ли одноразовый код при входе */
  totp: boolean;
  /** что осталось настроить; null — сервер не ответил */
  setup: SetupStatus | null;
  /** название сервера: шапка, вкладка, подтверждение опасных действий */
  serverName: string;
  setServerName: (name: string) => void;
  login: (password: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  /** мастер создал учётку и сессию: перечитать, кто вошёл */
  enter: () => Promise<void>;
  reloadSetup: () => Promise<void>;
}

const Ctx = createContext<SessionApi | null>(null);

const loadSetup = () =>
  fetch(apiUrl("/api/setup"), { credentials: "same-origin" })
    .then((r) => (r.ok ? (r.json() as Promise<SetupStatus>) : null))
    .catch(() => null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [user, setUser] = useState("");
  const [totp, setTotp] = useState(true);
  const [setup, setSetup] = useState<SetupStatus | null>(null);
  const [serverName, setServerName] = useState("");

  useEffect(() => {
    document.title = serverName ? t("{name} — панель BMC", { name: serverName }) : t("Панель BMC");
  }, [serverName]);

  useEffect(() => {
    setUnauthorizedHandler(() => setPhase("anon"));
    // 401 тоже несёт тело {"totp": bool}, поэтому читаем ответ сами.
    const session = fetch(apiUrl("/api/session"), { credentials: "same-origin" })
      .then(async (r) => ({ ok: r.ok, body: (await r.json().catch(() => ({}))) as Partial<SessionInfo> }))
      .catch(() => ({ ok: false, body: {} as Partial<SessionInfo> }));
    void Promise.all([session, loadSetup()]).then(([s, st]) => {
      setSetup(st);
      if (typeof s.body.totp === "boolean") setTotp(s.body.totp);
      if (s.body.server) setServerName(s.body.server);
      if (s.ok) { setUser(s.body.user ?? ""); setPhase("authed"); } else setPhase("anon");
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const reloadSetup = useCallback(async () => { setSetup(await loadSetup()); }, []);

  const enter = useCallback(async () => {
    const s = await api<SessionInfo>("/api/session");
    setUser(s.user ?? "");
    setTotp(s.totp);
    if (s.server) setServerName(s.server);
    setPhase("authed");
  }, []);

  const login = useCallback(async (password: string, code: string) => {
    await api("/api/login", { method: "POST", body: totp ? { password, code } : { password } });
    await enter();
    await reloadSetup();
  }, [totp, enter, reloadSetup]);

  const logout = useCallback(async () => {
    try { await api("/api/logout", { method: "POST", body: {} }); } finally { setPhase("anon"); }
  }, []);

  const value = useMemo(
    () => ({ phase, user, totp, setup, serverName, setServerName, login, logout, enter, reloadSetup }),
    [phase, user, totp, setup, serverName, login, logout, enter, reloadSetup],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession вне SessionProvider"); // i18n-ignore: ошибка разработчика
  return v;
}
