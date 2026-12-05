package api

import (
	"encoding/json"
	"errors"
	"net/http"

	"bmc-panel/internal/app"
	"bmc-panel/internal/platform/i18n"
)

func writeJSON(w http.ResponseWriter, code int, v any) {
	v = i18n.JSON(langOf(w), v)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

// writeResult: nil — 204, ошибки правил — 400/409, остальное — ответ BMC (502).
func writeResult(w http.ResponseWriter, err error) {
	var in app.ErrInput
	var cf app.ErrConflict
	switch {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.As(err, &in):
		writeError(w, http.StatusBadRequest, in.Msg)
	case errors.As(err, &cf):
		writeError(w, http.StatusConflict, cf.Msg)
	default:
		writeError(w, http.StatusBadGateway, err.Error())
	}
}

func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "неверный запрос: "+err.Error())
		return false
	}
	return true
}
