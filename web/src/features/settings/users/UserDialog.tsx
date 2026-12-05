import { useState } from "react";
import type { BmcUser, UserPrivilege } from "@/shared/api/types";
import { Button, Dialog, Field, ToggleGroup, PasswordInput } from "@/shared/ui";
import { apiPut } from "@/platform/api/client";
import { checkPassword, PASSWORD_HINT } from "./password";
import styles from "./Users.module.css";
import { t } from "../i18n";

export const PRIVILEGES: Array<{ value: UserPrivilege; label: string }> = [
  { value: "administrator", label: t("Администратор") },
  { value: "operator", label: t("Оператор") },
  { value: "user", label: t("Пользователь (только чтение)") },
  { value: "no access", label: t("Нет доступа") },
];

interface Props {
  /** существующий пользователь или null — тогда создаём в один из свободных номеров */
  user: BmcUser | null;
  free: number[];
  onDone: () => void;
  onCancel: () => void;
}

export function UserDialog({ user, free, onDone, onCancel }: Props) {
  const isNew = user === null;
  const locked = user?.usedByPanel ?? false;
  const [id, setId] = useState<number>(user?.id ?? free[0] ?? 0);
  const [name, setName] = useState(user?.name ?? "");
  const [enabled, setEnabled] = useState(user?.enabled ?? true);
  const [privilege, setPrivilege] = useState<UserPrivilege>(user?.privilege ?? "user");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errs, setErrs] = useState<{ name?: string; pw?: string; pw2?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const pwError = checkPassword(pw, pw2, isNew);
    if (isNew && !id) return setError(t("Нет свободных номеров"));
    // Ошибка — у того поля, которое надо поправить: несовпадение у повтора, остальное у пароля.
    const e = {
      name: isNew && !name.trim() ? t("Укажите имя") : undefined,
      pw: pwError && pwError !== t("Пароли не совпадают") ? pwError : undefined,
      pw2: pwError === t("Пароли не совпадают") ? pwError : undefined,
    };
    setErrs(e);
    if (e.name || e.pw || e.pw2) return;
    const body: Record<string, unknown> = {};
    if (isNew || name !== user.name) body.name = name.trim();
    if (isNew || enabled !== user.enabled) body.enabled = enabled;
    if (isNew || privilege !== user.privilege) body.privilege = privilege;
    if (pw) body.password = pw;
    if (Object.keys(body).length === 0) return onCancel();
    setBusy(true);
    setError(null);
    try {
      await apiPut(`/api/users/${id}`, body);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={isNew ? t("Новый пользователь BMC") : t("Пользователь {name}", { name: user.name || user.id })}
      onClose={onCancel}
      dirty={(user ? name !== user.name || enabled !== user.enabled || privilege !== user.privilege : name !== "") || pw !== "" || pw2 !== ""}
      footer={<><Button onClick={onCancel}>{t("Отмена")}</Button><Button variant="primary" disabled={busy} onClick={() => void save()}>{busy ? t("Сохраняется…") : t("Сохранить")}</Button></>}
    >
      {locked && <span className={styles.warn}>{t("Через эту учётку панель работает с BMC, поэтому её нельзя выключить или понизить в правах. Имя и пароль менять можно, но пароль придётся поменять и в настройках панели.")}</span>}
      {isNew && (
        <Field label={t("Номер (свободный слот)")}>
          <select value={id} onChange={(e) => setId(Number(e.target.value))}>
            {free.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
      )}
      <Field label={t("Имя")} error={errs.name}><input value={name} maxLength={16} autoComplete="off" onChange={(e) => { setName(e.target.value); setErrs({ ...errs, name: undefined }); }} /></Field>
      <Field label={t("Права")}>
        <select value={privilege} disabled={locked} onChange={(e) => setPrivilege(e.target.value as UserPrivilege)}>
          {PRIVILEGES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </Field>
      <div className={styles.row}>
        <span className="muted">{t("Состояние")}</span>
        <ToggleGroup label={t("Состояние учётки")} value={enabled ? "on" : "off"} disabled={locked} options={[{ value: "on", label: t("Включена") }, { value: "off", label: t("Выключена") }]} onChange={(v) => setEnabled(v === "on")} />
      </div>
      <Field label={isNew ? t("Пароль") : t("Новый пароль")} hint={isNew ? PASSWORD_HINT : t("{hint}. Пусто — не менять", { hint: PASSWORD_HINT })} error={errs.pw}>
        <PasswordInput autoComplete="new-password" maxLength={16} value={pw} onChange={(e) => { setPw(e.target.value); setErrs({ ...errs, pw: undefined }); }} />
      </Field>
      <Field label={t("Пароль ещё раз")} error={errs.pw2}>
        <PasswordInput autoComplete="new-password" maxLength={16} value={pw2} onChange={(e) => { setPw2(e.target.value); setErrs({ ...errs, pw2: undefined }); }} />
      </Field>
      {error && <span role="alert" style={{ color: "var(--crit)" }}>{error}</span>}
    </Dialog>
  );
}
