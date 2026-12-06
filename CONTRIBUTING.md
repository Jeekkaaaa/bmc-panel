# Development

[Русский](CONTRIBUTING.ru.md) · **English**

## Tasks

Every notable piece of work is a task on the board with a checklist. A branch from `main`, a merge request with a description.

## Commits

In Russian, with a prefix: `feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`, `chore(...)`, `test(...)`, `ci: ...`. Documentation only: `[skip ci]` in the title.

## Code

- The server is in Go, the interface is React + TypeScript (Vite), the interface build is embedded in the executable.
- Layers and the direction of dependencies are in [docs/architecture.md](docs/architecture.md). A lower layer does not know about a higher layer. On the server this is checked by `internal/archtest`, in the interface by ESLint and `web/src/__tests__/section-cycles.test.ts`. If a check fails, do not add an exception. Move the shared code lower, and when one section shows a component of another, assemble them in `web/src/app` and pass the component as a prop.
- No monoliths: everything in folders, files are small, one job per file. A file longer than ~200 lines in the interface or ~300 on the server is a reason to check whether it mixes several jobs.
- The interface is bilingual: new interface text goes through `t("…")` with a translation in the section's `i18n.ts`, and a new Russian server string comes with a translation in `internal/platform/i18n/en.go`. Details are in docs/architecture.md, the "Languages" section.
- BMC response parsing is tested on real samples in `testdata/` (without passwords).
- Checks before a commit: `go vet ./... && go test ./...`, in `web/` run `pnpm lint && pnpm test && pnpm build`.
- Accounts, passwords and tokens come only from the environment. They do not get into the repository, neither in code, nor in documentation, nor in test data.

## Server safety

The panel controls the power of a live Proxmox node. Actions that turn the server off or reboot it are checked during development on the fake BMC (`BMC_FAKE=1`), not on a real server, unless the author says otherwise. The BMC web server is weak: do not hammer it with frequent requests and do not send empty calls without `Content-Length: 0` (see docs/bmc-megarac.md).

## Documentation

A notable change gets a line in both `CHANGELOG.md` ("Unreleased") and `CHANGELOG.ru.md` («Не выкачено»); on release the section is renamed to the version and date. The GitHub release notes come from the English file. `CONTRIBUTING.md` and `CONTRIBUTING.ru.md` are also edited together. If the structure changes, `docs/` is updated: the English file and the Russian `*.ru.md` next to it, both at once.
