package ipmitool

import (
	"strconv"
	"strings"
)

// keyValues разбирает вывод вида «Ключ   : значение».
func keyValues(out string) map[string]string {
	m := map[string]string{}
	for _, line := range strings.Split(out, "\n") {
		k, v, ok := strings.Cut(line, ":")
		if !ok {
			continue
		}
		k = strings.TrimSpace(k)
		if k == "" {
			continue
		}
		if _, dup := m[k]; !dup {
			m[k] = strings.TrimSpace(v)
		}
	}
	return m
}

// columns режет строку таблицы по «|».
func columns(line string) []string {
	parts := strings.Split(line, "|")
	for i := range parts {
		parts[i] = strings.TrimSpace(parts[i])
	}
	return parts
}

// number разбирает число; «na» и пустое дают nil.
func number(s string) *float64 {
	s = strings.TrimSpace(s)
	if s == "" || s == "na" {
		return nil
	}
	f, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return nil
	}
	return &f
}

func boolWord(s string) bool {
	s = strings.ToLower(strings.TrimSpace(s))
	return s == "true" || s == "on" || s == "active" || s == "yes"
}
