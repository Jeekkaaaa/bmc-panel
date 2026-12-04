# Веб-интерфейс панели BMC

Vite + React + TypeScript (strict), pnpm. Без UI-библиотек: обычный CSS, токены темы в `src/shared/styles/tokens.css`, остальное — CSS-модули рядом с компонентами. Тема только тёмная.

## Запуск

```sh
pnpm install
pnpm dev        # http://localhost:5190, /api (и WebSocket) проксируется на 127.0.0.1:8090
pnpm lint       # eslint, включая запрет импортов между слоями
pnpm test       # vitest, в том числе тест на круговые зависимости
pnpm build      # tsc --noEmit и сборка в web/dist
```

`web/dist` вшивает в бинарник Go через `embed.go` (`web.Dist`). В репозитории лежит только `dist/.gitkeep`, чтобы пакет компилировался без сборки.

API описан в `docs/api.md`, типы ответов — в `src/shared/api/types.ts` строго по нему.

## Слои

```
src/
  app/        каркас: маршруты, шапка, меню, вход; собирает фичи
  features/   разделы: dashboard, hardware, events, audit, settings, console, power, bmc-maintenance
  platform/   api-клиент (401 → вход), опрос данных, сессия, общее состояние /api/state
  shared/     ui-примитивы, график на SVG, формы, форматирование, типы API, адреса и имя сервера
```

Порядок снизу вверх: `shared` → `platform` → `features` → `app`.

## Правила импортов

- `shared` не импортирует `platform`, `features`, `app`.
- `platform` не импортирует `features`, `app`.
- `features` не импортируют `app`.
- Круговых зависимостей нет ни между файлами, ни между разделами (`features/<имя>`, `shared/<имя>`, `platform/<имя>`).
- Если одна фича показывает компонент другой, их собирают в `app/AppRoutes.tsx` и передают пропом (пример: `PowerVoltagePage` получает `actions` из `features/power` и `policy` из `features/settings`). Если общее нужно двум фичам, оно уходит в `shared`.

Первые три правила закреплены в `eslint.config.js` (`no-restricted-imports`), все — в `src/__tests__/section-cycles.test.ts`. Алиас `@/` указывает на `src/`.
