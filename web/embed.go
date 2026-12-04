package web

import "embed"

// Dist — собранный интерфейс (pnpm build кладёт его в dist).
//
//go:embed all:dist
var Dist embed.FS
