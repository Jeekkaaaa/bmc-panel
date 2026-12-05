import type { AccountInfo } from "@/shared/api/types";
import { DataState, PageHeader } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { useSession } from "@/platform/session/SessionProvider";
import { NamePanel } from "./NamePanel";
import { PasswordPanel } from "./PasswordPanel";
import { SessionsPanel } from "./SessionsPanel";
import { TotpPanel } from "./TotpPanel";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Учётка панели: пароль слева, имя и коды справа, сеансы внизу. */
export function AccountPage() {
  const { enter } = useSession();
  const acc = useApiData<AccountInfo>("/api/account", { interval: 30_000 });
  const a = acc.data;
  const renamed = async () => { await enter(); acc.reload(); };
  return (
    <>
      <PageHeader path={`${t("Панель")} / ${t("Учётка")}`} title={t("Учётка")} />
      <DataState loading={acc.loading} error={acc.error} hasData={!!a} />
      {a && (
        <>
          <div className={styles.cols}>
            <PasswordPanel env={a.env} minLen={a.minLen} onChanged={acc.reload} />
            <div className={styles.stack}>
              <NamePanel key={a.user} user={a.user} env={a.env} onChanged={renamed} />
              <TotpPanel on={a.totp} fromEnv={a.totpEnv} onChanged={() => { acc.reload(); void enter(); }} />
            </div>
          </div>
          <SessionsPanel sessions={a.sessions} onChanged={acc.reload} />
        </>
      )}
    </>
  );
}
