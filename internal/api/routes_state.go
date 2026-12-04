package api

import (
	"net/http"
	"strings"
)

func (s *Server) routesState(m *http.ServeMux) {
	m.HandleFunc("GET /api/state", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.State())
	}))
	m.HandleFunc("GET /api/sensors", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Sensors())
	}))
	m.HandleFunc("GET /api/history", s.private(func(w http.ResponseWriter, r *http.Request) {
		var names []string
		for _, n := range strings.Split(r.URL.Query().Get("names"), ",") {
			if n = strings.TrimSpace(n); n != "" {
				names = append(names, n)
			}
		}
		period := r.URL.Query().Get("period")
		if period == "" {
			period = "6h"
		}
		series, err := s.panel.History(names, period)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"series": series})
	}))
	m.HandleFunc("GET /api/inventory", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Inventory())
	}))
	m.HandleFunc("POST /api/inventory/refresh", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.RefreshInventory(r.Context(), userOf(r)))
	}))
	m.HandleFunc("GET /api/audit", s.private(func(w http.ResponseWriter, r *http.Request) {
		list, err := s.panel.Audit(200)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, list)
	}))
}
