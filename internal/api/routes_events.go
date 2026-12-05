package api

import (
	"encoding/csv"
	"net/http"
	"strconv"
	"time"
)

func (s *Server) routesEvents(m *http.ServeMux) {
	m.HandleFunc("GET /api/events", s.private(func(w http.ResponseWriter, r *http.Request) {
		v, err := s.panel.Events(r.Context())
		if err != nil {
			writeError(w, http.StatusBadGateway, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, v)
	}))
	m.HandleFunc("GET /api/events.csv", s.private(func(w http.ResponseWriter, r *http.Request) {
		v, err := s.panel.Events(r.Context())
		if err != nil {
			writeError(w, http.StatusBadGateway, err.Error())
			return
		}
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="bmc-events-`+time.Now().Format("2006-01-02")+`.csv"`)
		_, _ = w.Write([]byte("\xEF\xBB\xBF")) // чтобы Excel понял UTF-8
		cw := csv.NewWriter(w)
		_ = cw.Write([]string{"id", tr(r, "время UTC"), tr(r, "серьёзность"), tr(r, "датчик"), tr(r, "сообщение"), tr(r, "известное"), tr(r, "пояснение"), tr(r, "исходная запись")})
		for _, e := range v.Items {
			t := ""
			if e.Time != nil {
				t = e.Time.UTC().Format("2006-01-02 15:04:05")
			}
			_ = cw.Write([]string{strconv.Itoa(e.ID), t, string(e.Severity), e.Sensor, tr(r, e.Message), strconv.FormatBool(e.Known), tr(r, e.Note), e.Original})
		}
		cw.Flush()
	}))
	m.HandleFunc("POST /api/events/clear", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Confirm string `json:"confirm"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		if in.Confirm != "yes" {
			writeError(w, http.StatusBadRequest, "действие нужно подтвердить")
			return
		}
		writeResult(w, s.panel.ClearEvents(r.Context(), userOf(r)))
	}))
}
