package api

import (
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

	"bmc-panel/internal/domain"
)

func (s *Server) routesBackups(m *http.ServeMux) {
	m.HandleFunc("GET /api/bmc/backups", s.private(get(func(r *http.Request) (any, error) { return s.panel.ConfigBackups() })))
	m.HandleFunc("POST /api/bmc/backups", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.StartConfigBackup(userOf(r))) // 204: копия пошла, ход — в GET /api/bmc/backups
	}))
	m.HandleFunc("GET /api/bmc/backups/{id}", s.private(func(w http.ResponseWriter, r *http.Request) {
		id, ok := backupID(w, r)
		if !ok {
			return
		}
		d, err := s.panel.ConfigBackupDetail(id)
		if err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, d)
	}))
	m.HandleFunc("GET /api/bmc/backups/{id}/file", s.private(func(w http.ResponseWriter, r *http.Request) {
		id, ok := backupID(w, r)
		if !ok {
			return
		}
		b, err := s.panel.ConfigBackupFile(id)
		if err != nil {
			writeResult(w, err)
			return
		}
		name := fmt.Sprintf("bmc-config-%s-%d.bak", b.Time.Format("2006-01-02-1504"), b.ID)
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(b.Data)
	}))
	m.HandleFunc("DELETE /api/bmc/backups/{id}", s.private(func(w http.ResponseWriter, r *http.Request) {
		if id, ok := backupID(w, r); ok {
			writeResult(w, s.panel.DeleteConfigBackup(userOf(r), id))
		}
	}))
	m.HandleFunc("POST /api/bmc/backups/{id}/restore", s.private(func(w http.ResponseWriter, r *http.Request) {
		id, ok := backupID(w, r)
		if !ok {
			return
		}
		var in struct {
			Confirm string `json:"confirm"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		writeResult(w, s.panel.StartConfigRestore(userOf(r), id, in.Confirm))
	}))
	// Файл копии с компьютера идёт сырым телом, как образы: такой запрос чужая страница
	// без проверки CORS не пошлёт.
	m.HandleFunc("PUT /api/bmc/backups/import", func(w http.ResponseWriter, r *http.Request) {
		user := s.sessionUser(r)
		if user == "" {
			writeError(w, http.StatusUnauthorized, "нужно войти")
			return
		}
		if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/octet-stream") {
			writeError(w, http.StatusUnsupportedMediaType, "нужен Content-Type: application/octet-stream")
			return
		}
		data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, domain.BackupMaxSize+1))
		if err != nil {
			writeError(w, http.StatusBadRequest, "файл больше 4 МБ: это не копия настроек BMC")
			return
		}
		id, err := s.panel.ImportConfigBackup(user, data)
		if err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]int64{"id": id})
	})
}

func backupID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "неверный номер копии")
		return 0, false
	}
	return id, true
}
