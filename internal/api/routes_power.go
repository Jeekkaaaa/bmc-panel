package api

import (
	"net/http"

	"bmc-panel/internal/bmc"
)

func (s *Server) routesPower(m *http.ServeMux) {
	m.HandleFunc("POST /api/power", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Action  bmc.PowerAction `json:"action"`
			Confirm string          `json:"confirm"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.Power(r.Context(), userOf(r), in.Action, in.Confirm))
		}
	}))
	m.HandleFunc("POST /api/identify", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Seconds int `json:"seconds"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.Identify(r.Context(), userOf(r), in.Seconds))
		}
	}))
	m.HandleFunc("PUT /api/policy", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Policy string `json:"policy"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.SetPolicy(r.Context(), userOf(r), in.Policy))
		}
	}))
	m.HandleFunc("GET /api/bmc/log", s.private(get(func(r *http.Request) (any, error) { return s.panel.BMCLog(r.Context(), fresh(r)) })))
	m.HandleFunc("POST /api/bmc/discover", s.private(func(w http.ResponseWriter, r *http.Request) {
		host, err := s.panel.Discover(userOf(r))
		if err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"host": host})
	}))
	m.HandleFunc("POST /api/bmc/reset", s.private(func(w http.ResponseWriter, r *http.Request) {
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
		writeResult(w, s.panel.ResetBMC(r.Context(), userOf(r)))
	}))
}
