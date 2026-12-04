package api

import (
	"net/http"

	"bmc-panel/internal/bmc"
)

// routesRemoteMedia — образы с общей папки, которые BMC подключает к серверу сам.
func (s *Server) routesRemoteMedia(m *http.ServeMux) {
	m.HandleFunc("GET /api/media/remote", s.private(get(func(r *http.Request) (any, error) { return s.panel.RemoteMedia(r.Context()) })))
	m.HandleFunc("PUT /api/media/share", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in bmc.MediaShare
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.SetMediaShare(r.Context(), userOf(r), in))
		}
	}))
	m.HandleFunc("POST /api/media/share/panel", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.UsePanelShare(r.Context(), userOf(r)))
	}))
	m.HandleFunc("POST /api/media/redirect", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Kind  string `json:"kind"`
			Slot  int    `json:"slot"`
			Image int    `json:"image"`
			Start bool   `json:"start"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.Redirect(r.Context(), userOf(r), bmc.MediaSlot{Kind: in.Kind, Index: in.Slot}, in.Image, in.Start))
		}
	}))
}
