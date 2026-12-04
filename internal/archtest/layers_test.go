// Package archtest проверяет границы слоёв: зависимости идут только сверху вниз.
// Правила — в docs/architecture.md. Если тест упал, не добавляйте исключение:
// перенесите общее ниже или передайте зависимость через интерфейс.
package archtest

import (
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
)

const module = "bmc-panel/"

// allowed: пакет (префикс пути от internal/) → какие внутренние пакеты ему можно импортировать.
var allowed = map[string][]string{
	"platform":  {"platform"},
	"bmc":       {"bmc"},
	"discovery": {},
	"kvm":       {},
	"domain":    {"bmc"},
	"app":       {"domain", "bmc", "platform", "kvm"},
	"api":       {"app", "bmc", "domain", "platform", "kvm"},
	"archtest":  {},
}

// Реализации BMC выбирает только cmd: сценарии и API знают лишь интерфейс bmc.Client.
var implementations = []string{"bmc/ipmitool", "bmc/web", "bmc/fake", "bmc/megarac"}

func layerOf(rel string) string {
	for l := range allowed {
		if rel == l || strings.HasPrefix(rel, l+"/") {
			return l
		}
	}
	return ""
}

func TestLayers(t *testing.T) {
	root := "../"
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") {
			return err
		}
		rel, _ := filepath.Rel(root, filepath.Dir(path))
		rel = filepath.ToSlash(rel)
		layer := layerOf(rel)
		if layer == "" {
			t.Errorf("%s: пакет вне известных слоёв, добавьте его в allowed и docs/architecture.md", rel)
			return nil
		}
		f, err := parser.ParseFile(token.NewFileSet(), path, nil, parser.ImportsOnly)
		if err != nil {
			return err
		}
		for _, imp := range f.Imports {
			p := strings.Trim(imp.Path.Value, `"`)
			if !strings.HasPrefix(p, module+"internal/") {
				continue
			}
			target := strings.TrimPrefix(p, module+"internal/")
			ok := false
			for _, a := range allowed[layer] {
				ok = ok || target == a || strings.HasPrefix(target, a+"/")
			}
			if layer != "bmc" && !strings.HasSuffix(path, "_test.go") {
				for _, impl := range implementations {
					if target == impl {
						ok = false
					}
				}
			}
			if !ok {
				t.Errorf("%s импортирует %s: слою %s это запрещено", path, target, layer)
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
