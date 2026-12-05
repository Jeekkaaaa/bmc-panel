package i18n

import "encoding/json"

// JSON переводит все строки в значении v (после json-кодирования) и возвращает новое значение для кодирования.
func JSON(l Lang, v any) any {
	if l != EN {
		return v
	}
	b, err := json.Marshal(v)
	if err != nil {
		return v
	}
	var x any
	if json.Unmarshal(b, &x) != nil {
		return v
	}
	return walk(x)
}

// userData — поля с данными человека или BMC: их не переводим, даже если текст совпал с ключом
// (имя сервера сверяется при подтверждении опасных действий).
var userData = map[string]bool{"server": true, "name": true, "user": true, "host": true, "image": true, "images": true, "files": true, "path": true, "sensor": true, "original": true}

func walk(x any) any {
	switch v := x.(type) {
	case string:
		return T(EN, v)
	case []any:
		for i := range v {
			v[i] = walk(v[i])
		}
	case map[string]any:
		for k := range v {
			if !userData[k] {
				v[k] = walk(v[k])
			}
		}
	}
	return x
}
