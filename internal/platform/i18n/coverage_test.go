package i18n

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"testing"
)

// Каждая русская строка в коде сервера, кроме журнала службы (slog/log), переведена в en.go.
// Строку, которая должна остаться русской, помечайте комментарием `i18n-ignore` в той же строке.
func TestEverythingTranslated(t *testing.T) {
	root, _ := filepath.Abs("../..")
	var missing []string
	_ = filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if n := d.Name(); n == "archtest" || n == "testdata" || path == filepath.Join(root, "platform", "i18n") {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		missing = append(missing, checkFile(t, root, path)...)
		return nil
	})
	sort.Strings(missing)
	if len(missing) > 0 {
		t.Errorf("без перевода (%d):\n%s", len(missing), strings.Join(missing, "\n"))
	}
}

func checkFile(t *testing.T, root, path string) []string {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
	if err != nil {
		t.Fatal(err)
	}
	ignored := map[int]bool{}
	for _, cg := range f.Comments {
		for _, c := range cg.List {
			if strings.Contains(c.Text, "i18n-ignore") {
				ignored[fset.Position(c.Pos()).Line] = true
			}
		}
	}
	rel, _ := filepath.Rel(root, path)
	var out []string
	check := func(n ast.Node, s string) {
		if !hasCyrillic(s) || ignored[fset.Position(n.Pos()).Line] {
			return
		}
		if Has(s) || Has(strings.TrimRight(s, ": ")) || Has(strings.TrimSpace(s)) || Has(strings.TrimLeft(s, ": ")) {
			return
		}
		out = append(out, rel+":"+strconv.Itoa(fset.Position(n.Pos()).Line)+": "+strconv.Quote(s))
	}
	ast.Inspect(f, func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.Field:
			if x.Tag != nil {
				x.Tag = nil
			}
		case *ast.CallExpr:
			if isLogCall(x) {
				return false
			}
		case *ast.BinaryExpr:
			if s, ok := foldConcat(x); ok {
				check(x, s)
				return false
			}
		case *ast.BasicLit:
			if x.Kind == token.STRING {
				if s, err := strconv.Unquote(x.Value); err == nil {
					check(x, s)
				}
			}
		}
		return true
	})
	return out
}

func foldConcat(e ast.Expr) (string, bool) {
	switch x := e.(type) {
	case *ast.BasicLit:
		if x.Kind != token.STRING {
			return "", false
		}
		s, err := strconv.Unquote(x.Value)
		return s, err == nil
	case *ast.BinaryExpr:
		if x.Op != token.ADD {
			return "", false
		}
		a, ok1 := foldConcat(x.X)
		b, ok2 := foldConcat(x.Y)
		return a + b, ok1 && ok2
	case *ast.ParenExpr:
		return foldConcat(x.X)
	}
	return "", false
}

var logMethods = map[string]bool{"Info": true, "Warn": true, "Error": true, "Debug": true, "Printf": true, "Println": true, "Print": true, "Fatalf": true, "Fatal": true, "InfoContext": true, "WarnContext": true, "ErrorContext": true}

func isLogCall(c *ast.CallExpr) bool {
	sel, ok := c.Fun.(*ast.SelectorExpr)
	if !ok || !logMethods[sel.Sel.Name] {
		return false
	}
	switch x := sel.X.(type) {
	case *ast.Ident:
		n := strings.ToLower(x.Name)
		return n == "slog" || n == "log" || strings.HasSuffix(n, "log") || strings.HasSuffix(n, "logger")
	case *ast.SelectorExpr:
		n := strings.ToLower(x.Sel.Name)
		return strings.HasSuffix(n, "log") || strings.HasSuffix(n, "logger")
	}
	return false
}
