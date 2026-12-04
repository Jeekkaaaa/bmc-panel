package api

import "net/http"

// routesUpdate — новые выпуски панели: проверка и установка по кнопке.
func (s *Server) routesUpdate(m *http.ServeMux) {
	m.HandleFunc("GET /api/update", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Update())
	}))
	m.HandleFunc("POST /api/update/check", s.private(func(w http.ResponseWriter, r *http.Request) {
		if err := s.panel.CheckUpdate(r.Context()); err != nil {
			writeError(w, http.StatusBadGateway, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, s.panel.Update())
	}))
	m.HandleFunc("POST /api/update/install", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Version string `json:"version"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.StartUpdate(userOf(r), in.Version))
		}
	}))
	m.HandleFunc("PUT /api/update/auto", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Auto bool `json:"auto"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.SetUpdateAuto(userOf(r), in.Auto))
		}
	}))
}
