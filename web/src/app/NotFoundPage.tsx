import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader, Panel } from "@/shared/ui";

/** Несуществующий адрес: говорим прямо, а не открываем главную молча. */
export function NotFoundPage() {
  return (
    <>
      <PageHeader path="Страница не найдена" title="Страница не найдена" />
      <Panel title="Такого адреса в панели нет">
        <p style={{ margin: 0 }}>
          Возможно, ссылка устарела. Разделы есть в меню слева, или <Link to={ROUTES.dashboard}>вернитесь на главную</Link>.
        </p>
      </Panel>
    </>
  );
}
