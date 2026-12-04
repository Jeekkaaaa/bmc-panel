// Package web — клиент внутреннего веб-API MegaRAC (/rpc/*.asp). Им пользуется сама страница BMC.
package web

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

var hapiRe = regexp.MustCompile(`HAPI_STATUS\s*:\s*(-?\d+)`)

// parseRecords достаёт массив записей из ответа вида
// WEBVAR_JSONVAR_X = { WEBVAR_STRUCTNAME_X : [ {'K' : 'v', 'N' : 1}, {} ], HAPI_STATUS:0 };
// Строки там в одинарных кавычках, последний элемент пустой.
func parseRecords(body string) ([]map[string]any, error) {
	if m := hapiRe.FindStringSubmatch(body); m != nil && m[1] != "0" {
		return nil, fmt.Errorf("BMC вернул HAPI_STATUS %s", m[1])
	}
	start := strings.Index(body, "[")
	end := strings.LastIndex(body, "]")
	if start < 0 || end <= start {
		return nil, fmt.Errorf("в ответе BMC нет данных")
	}
	js := singleToDouble(body[start : end+1])
	var raw []map[string]any
	if err := json.Unmarshal([]byte(js), &raw); err != nil {
		return nil, fmt.Errorf("разбор ответа BMC: %w", err)
	}
	out := raw[:0]
	for _, r := range raw {
		if len(r) > 0 {
			out = append(out, r)
		}
	}
	return out, nil
}

// singleToDouble переписывает строки в одинарных кавычках в строки JSON.
func singleToDouble(s string) string {
	var b strings.Builder
	in := false
	for i := 0; i < len(s); i++ {
		ch := s[i]
		switch {
		case !in && ch == '\'':
			in = true
			b.WriteByte('"')
		case in && ch == '\\' && i+1 < len(s):
			i++
			if s[i] == '\'' {
				b.WriteByte('\'')
			} else {
				b.WriteByte('\\')
				b.WriteByte(s[i])
			}
		case in && ch == '\'':
			in = false
			b.WriteByte('"')
		case in && ch == '"':
			b.WriteString(`\"`)
		case in && ch < 0x20:
			fmt.Fprintf(&b, `\u%04x`, ch)
		default:
			b.WriteByte(ch)
		}
	}
	return b.String()
}

func str(r map[string]any, k string) string {
	if v, ok := r[k].(string); ok {
		return strings.TrimSpace(v)
	}
	return ""
}

func num(r map[string]any, k string) int {
	if v, ok := r[k].(float64); ok {
		return int(v)
	}
	return 0
}

// na32 — так BMC пишет «не задано» в 32-битных полях.
const (
	na32 = 4294967295 // INT32U_NA: «нет данных»
	na8  = 0xFF       // INT8U_NA
)
