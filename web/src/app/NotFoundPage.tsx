import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader, Panel } from "@/shared/ui";
import { t } from "./i18n";

/** Несуществующий адрес: говорим прямо, а не открываем главную молча. */
export function NotFoundPage() {
  return (
    <>
      <PageHeader path={t("Страница не найдена")} title={t("Страница не найдена")} />
      <Panel title={t("Такого адреса в панели нет")}>
        <p style={{ margin: 0 }}>
          {t("Возможно, ссылка устарела. Разделы есть в меню слева, или")} <Link to={ROUTES.dashboard}>{t("вернитесь на главную")}</Link>.
        </p>
      </Panel>
    </>
  );
}
