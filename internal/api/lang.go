package api

import (
	"net/http"

	"bmc-panel/internal/platform/i18n"
)

// Язык ответа выбирает интерфейс: заголовок X-Panel-Lang у запросов fetch,
// cookie panel_lang у ссылок и веб-сокетов (скачивание CSV, консоль).
const langCookie = "panel_lang"

func requestLang(r *http.Request) i18n.Lang {
	if h := r.Header.Get("X-Panel-Lang"); h != "" {
		return i18n.Parse(h)
	}
	if c, err := r.Cookie(langCookie); err == nil {
		return i18n.Parse(c.Value)
	}
	return i18n.RU
}

// langWriter несёт язык до writeJSON, не меняя сигнатуры обработчиков.
type langWriter struct {
	http.ResponseWriter
	lang i18n.Lang
}

func (w *langWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func (w *langWriter) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

// withLang оборачивает ответ для английского. Веб-сокеты не трогаем: им нужен исходный
// ResponseWriter (Hijacker), язык они берут из запроса.
func withLang(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if l := requestLang(r); l != i18n.RU && r.Header.Get("Upgrade") == "" {
			w = &langWriter{ResponseWriter: w, lang: l}
		}
		h.ServeHTTP(w, r)
	})
}

func langOf(w http.ResponseWriter) i18n.Lang {
	if lw, ok := w.(*langWriter); ok {
		return lw.lang
	}
	return i18n.RU
}

// tr переводит текст на язык запроса: для того, что уходит не через writeJSON.
func tr(r *http.Request, s string) string { return i18n.T(requestLang(r), s) }
