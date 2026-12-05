// Package i18n переводит тексты сервера на английский на выходе API.
//
// Ключ — русский текст ровно как в коде (для fmt — сама строка формата с %s, %d и т. п.),
// значение — английский с теми же глаголами формата в том же порядке. Цепочки ошибок
// вида «a: b: c» переводятся по частям. Текст без кириллицы и текст без перевода
// возвращаются как есть.
package i18n

import (
	"regexp"
	"sort"
	"strings"
	"unicode"
)

// Lang — язык ответа: "ru" (по умолчанию) или "en".
type Lang string

const (
	RU Lang = "ru"
	EN Lang = "en"
)

// Parse разбирает значение заголовка или cookie; всё, кроме en, — русский.
func Parse(s string) Lang {
	if strings.HasPrefix(strings.ToLower(strings.TrimSpace(s)), "en") {
		return EN
	}
	return RU
}

// decimalComma — русская дробь «85,40» в подстановке; по-английски пишется через точку.
var decimalComma = regexp.MustCompile(`^(-?\d+),(\d+)$`)

var verb = regexp.MustCompile(`%[-+# 0]*\d*(?:\.\d+)?[sdvqwfgxX]`)

type template struct {
	re  *regexp.Regexp
	en  []string // куски английского между глаголами
	len int      // длина неизменной части ключа: длинные шаблоны точнее
}

type translator struct {
	exact     map[string]string
	templates []template
}

var tr = build(en)

func build(dict map[string]string) translator {
	t := translator{exact: make(map[string]string, len(dict))}
	for ru, e := range dict {
		if !verb.MatchString(ru) {
			t.exact[ru] = e
			continue
		}
		parts := verb.Split(ru, -1)
		verbs := verb.FindAllString(ru, -1)
		var b strings.Builder
		b.WriteString("^")
		fixed := 0
		for i, p := range parts {
			b.WriteString(regexp.QuoteMeta(p))
			fixed += len(p)
			if i < len(verbs) {
				if strings.HasSuffix(verbs[i], "d") {
					b.WriteString(`(-?\d+)`)
				} else {
					b.WriteString(`(.+?)`)
				}
			}
		}
		b.WriteString("$")
		t.templates = append(t.templates, template{re: regexp.MustCompile(b.String()), en: verb.Split(e, -1), len: fixed})
	}
	sort.SliceStable(t.templates, func(i, j int) bool { return t.templates[i].len > t.templates[j].len })
	return t
}

func hasCyrillic(s string) bool {
	for _, r := range s {
		if unicode.Is(unicode.Cyrillic, r) {
			return true
		}
	}
	return false
}

// T переводит текст на язык l.
func T(l Lang, s string) string {
	if l != EN || !hasCyrillic(s) {
		return s
	}
	return tr.translate(s, 0)
}

func (t translator) translate(s string, depth int) string {
	if !hasCyrillic(s) || depth > 8 {
		return s
	}
	if e, ok := t.whole(s, depth); ok {
		return e
	}
	for _, q := range [][2]string{{`"`, `"`}, {"«", "»"}} {
		if len(s) > len(q[0])+len(q[1]) && strings.HasPrefix(s, q[0]) && strings.HasSuffix(s, q[1]) {
			return q[0] + t.translate(s[len(q[0]):len(s)-len(q[1])], depth+1) + q[1]
		}
	}
	// «голова: хвост» — голова переводится целиком, хвост рекурсивно.
	for i := strings.Index(s, ": "); i >= 0; {
		if e, ok := t.whole(s[:i], depth); ok {
			return e + ": " + t.translate(s[i+2:], depth+1)
		}
		j := strings.Index(s[i+2:], ": ")
		if j < 0 {
			break
		}
		i += 2 + j
	}
	return s
}

func (t translator) whole(s string, depth int) (string, bool) {
	trimmed := strings.TrimSpace(s)
	if e, ok := t.exact[trimmed]; ok {
		return strings.Replace(s, trimmed, e, 1), true
	}
	if !strings.HasSuffix(trimmed, ".") {
		if e, ok := t.exact[trimmed+"."]; ok {
			return strings.TrimSuffix(e, "."), true
		}
	}
	for _, tp := range t.templates {
		m := tp.re.FindStringSubmatch(s)
		if m == nil {
			continue
		}
		var b strings.Builder
		for i, p := range tp.en {
			b.WriteString(p)
			if i+1 < len(tp.en) && i+1 < len(m) {
				b.WriteString(t.translate(decimalComma.ReplaceAllString(m[i+1], "$1.$2"), depth+1))
			}
		}
		return b.String(), true
	}
	return "", false
}

// Has сообщает, есть ли у ключа перевод (для теста полноты).
func Has(ru string) bool {
	_, ok := en[ru]
	return ok
}
