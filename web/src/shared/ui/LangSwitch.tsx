import { getLang, setLang, type Lang } from "@/shared/i18n";
import styles from "./LangSwitch.module.css";

const LANGS: { lang: Lang; label: string }[] = [
  { lang: "ru", label: "Русский" }, // i18n-ignore: название языка пишется на нём самом
  { lang: "en", label: "English" },
];
const GROUP_LABEL = "Language / Язык"; // i18n-ignore: подпись на обоих языках

/** Выбор языка интерфейса: каждый язык подписан на нём самом. Смена перезагружает страницу. */
export function LangSwitch({ className }: { className?: string }) {
  const cur = getLang();
  return (
    <span className={[styles.wrap, className ?? ""].join(" ")} role="group" aria-label={GROUP_LABEL}>
      {LANGS.map(({ lang, label }) => (
        <button key={lang} type="button" lang={lang} className={lang === cur ? styles.on : styles.off} aria-pressed={lang === cur} onClick={() => setLang(lang)}>
          {label}
        </button>
      ))}
    </span>
  );
}
