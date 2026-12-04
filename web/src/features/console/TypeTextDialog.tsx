import { useMemo, useRef, useState } from "react";
import { Banner, Button, Dialog } from "@/shared/ui";
import { MAX_TEXT, planText, typeSeconds } from "./text";
import styles from "./TypeTextDialog.module.css";

interface Props {
  type: (keysyms: number[], onProgress: (done: number) => void, signal: AbortSignal) => Promise<number>;
  onClose: () => void;
}

/** Окно «Вставить текст»: текст печатается на сервере нажатиями клавиш. */
export function TypeTextDialog({ type, onClose }: Props) {
  const [text, setText] = useState("");
  const [done, setDone] = useState<number | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const plan = useMemo(() => planText(text), [text]);
  const typing = abort.current !== null && done !== null && result === null;
  const total = plan.keysyms.length;

  const run = async () => {
    const ctl = new AbortController();
    abort.current = ctl;
    setResult(null);
    setDone(0);
    const sent = await type(plan.keysyms, setDone, ctl.signal);
    abort.current = null;
    setResult(sent === total ? `Напечатано: ${sent} символов.` : `Остановлено на ${sent} из ${total}.`);
  };

  const close = () => {
    abort.current?.abort();
    onClose();
  };

  return (
    <Dialog
      title="Вставить текст на сервер"
      onClose={close}
      width={560}
      footer={
        <>
          {typing ? (
            <Button onClick={() => abort.current?.abort()}>Остановить</Button>
          ) : (
            <Button variant="primary" disabled={total === 0 || text.length > MAX_TEXT} onClick={() => void run()}>
              Напечатать
            </Button>
          )}
          <Button onClick={close}>{result ? "Готово" : "Отмена"}</Button>
        </>
      }
    >
      <p className={styles.note}>
        Текст печатается на сервере нажатиями клавиш, как будто набран на клавиатуре: команда в консоли, пароль, строка в
        BIOS. Перевод строки — Enter. Курсор на сервере должен стоять там, куда печатать.
      </p>
      <textarea
        className={`${styles.text} mono`}
        aria-label="Текст для ввода"
        value={text}
        disabled={typing}
        maxLength={MAX_TEXT}
        rows={7}
        spellCheck={false}
        onChange={(e) => { setText(e.target.value); setResult(null); setDone(null); }}
      />
      <div className={styles.meta}>
        <span>{total} нажатий{total > 0 && `, около ${typeSeconds(total)} с`}</span>
        <span>{text.length} / {MAX_TEXT}</span>
      </div>
      {plan.unsupported.length > 0 && (
        <Banner tone="warn">
          Эти символы не напечатаются, на сервере английская раскладка: {plan.unsupported.slice(0, 20).join(" ")}
          {plan.unsupported.length > 20 && " …"}
        </Banner>
      )}
      {typing && done !== null && (
        <progress className={styles.progress} max={total} value={done} aria-label="Печать текста">{done}</progress>
      )}
      {result && <Banner tone="info">{result}</Banner>}
    </Dialog>
  );
}
