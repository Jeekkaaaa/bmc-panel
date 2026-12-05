package api

import (
	"net/http"
	"strconv"

	"bmc-panel/internal/bmc"
)

func get[T any](fn func(*http.Request) (T, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		v, err := fn(r)
		if err != nil {
			writeError(w, http.StatusBadGateway, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, v)
	}
}

// fresh — ?fresh=1: перечитать у BMC, минуя кэш.
func fresh(r *http.Request) bool { return r.URL.Query().Get("fresh") == "1" }

func pathID(w http.ResponseWriter, r *http.Request) (int, bool) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "неверный номер")
		return 0, false
	}
	return id, true
}

func (s *Server) routesSettings(m *http.ServeMux) {
	p := s.panel
	m.HandleFunc("GET /api/boot", s.private(get(func(r *http.Request) (bmc.BootConfig, error) { return p.Boot(r.Context()) })))
	m.HandleFunc("PUT /api/boot", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in bmc.BootConfig
		if readJSON(w, r, &in) {
			writeResult(w, p.SetBoot(r.Context(), userOf(r), in))
		}
	}))

	m.HandleFunc("PUT /api/sensors/thresholds", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name       string         `json:"name"`
			Thresholds bmc.Thresholds `json:"thresholds"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, p.SetThresholds(r.Context(), userOf(r), in.Name, in.Thresholds))
		}
	}))
	m.HandleFunc("PUT /api/sensors/hidden", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name   string `json:"name"`
			Hidden bool   `json:"hidden"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, p.SetHidden(userOf(r), in.Name, in.Hidden))
		}
	}))

	m.HandleFunc("GET /api/network/lan", s.private(get(func(r *http.Request) (any, error) { return p.Lan(r.Context()) })))
	m.HandleFunc("GET /api/network", s.private(get(func(r *http.Request) (any, error) { return p.Network(r.Context(), fresh(r)) })))
	m.HandleFunc("PUT /api/network/lan", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			bmc.LanConfig
			Confirm string `json:"confirm"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		if in.Confirm != "yes" {
			writeError(w, http.StatusBadRequest, "смену сети нужно подтвердить")
			return
		}
		writeResult(w, p.SetLan(r.Context(), userOf(r), in.LanConfig))
	}))
	m.HandleFunc("GET /api/network/lan/change", s.private(get(func(r *http.Request) (any, error) { return p.LanChangeStatus(), nil })))
	m.HandleFunc("POST /api/network/lan/confirm", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, p.ConfirmLan(userOf(r)))
	}))
	m.HandleFunc("POST /api/network/lan/revert", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, p.RevertLan(userOf(r)))
	}))
	m.HandleFunc("PUT /api/network/ntp", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in bmc.NTP
		if readJSON(w, r, &in) {
			writeResult(w, p.SetNTP(r.Context(), userOf(r), in))
		}
	}))

	m.HandleFunc("GET /api/services", s.private(get(func(r *http.Request) (any, error) { return p.Services(r.Context(), fresh(r)) })))
	m.HandleFunc("PUT /api/services/{id}", s.private(func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		var in struct {
			Enabled bool `json:"enabled"`
			Timeout int  `json:"timeout"`
		}
		if ok && readJSON(w, r, &in) {
			writeResult(w, p.SetService(r.Context(), userOf(r), id, in.Enabled, in.Timeout))
		}
	}))

	m.HandleFunc("GET /api/users", s.private(get(func(r *http.Request) (any, error) { return p.Users(r.Context()) })))
	m.HandleFunc("PUT /api/users/{id}", s.private(func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		var in bmc.UserChange
		if ok && readJSON(w, r, &in) {
			writeResult(w, p.SetUser(r.Context(), userOf(r), id, in))
		}
	}))
}
