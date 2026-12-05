import { useState, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { StatusIcon } from "./StatusIcon";
import { t } from "./i18n";

interface Props {
  title: string;
  /** Что случится — основной абзац */
  text: ReactNode;
  /** Последствия — второстепенный текст */
  consequences?: ReactNode;
  okLabel: string;
  danger?: boolean;
  /** Если задано, кнопка активна только после ввода этой строки (без учёта регистра) */
  typeToConfirm?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, text, consequences, okLabel, danger, typeToConfirm, busy, error, onConfirm, onCancel }: Props) {
  const [typed, setTyped] = useState("");
  const typedOk = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.toLowerCase();
  return (
    <Dialog
      title={<><StatusIcon status={danger ? "crit" : "warn"} />{title}</>}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{t("Отмена")}</Button>
          <Button variant={danger ? "danger" : "primary"} disabled={!typedOk || busy} onClick={onConfirm}>
            {busy ? t("Выполняется…") : okLabel}
          </Button>
        </>
      }
    >
      <span>{text}</span>
      {consequences && <span className="muted">{consequences}</span>}
      {typeToConfirm && (
        <Field label={t("Для подтверждения введите имя сервера: {name}", { name: typeToConfirm })}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} className="mono" />
        </Field>
      )}
      {error && <span role="alert" style={{ color: "var(--crit)" }}>{error}</span>}
    </Dialog>
  );
}
