package store

import "time"

type AuditEntry struct {
	ID     int64     `json:"id"`
	Time   time.Time `json:"time"`
	User   string    `json:"user"`
	Action string    `json:"action"`
	Params string    `json:"params"`
	OK     bool      `json:"ok"`
	Error  string    `json:"error"`
}

func (s *Store) AddAudit(e AuditEntry) error {
	_, err := s.db.Exec(`INSERT INTO audit(ts, user, action, params, ok, error) VALUES(?, ?, ?, ?, ?, ?)`,
		e.Time.Unix(), e.User, e.Action, e.Params, e.OK, e.Error)
	return err
}

func (s *Store) Audit(limit int) ([]AuditEntry, error) {
	if limit <= 0 || limit > 1000 {
		limit = 200
	}
	rows, err := s.db.Query(`SELECT id, ts, user, action, params, ok, error FROM audit ORDER BY id DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []AuditEntry{}
	for rows.Next() {
		var e AuditEntry
		var ts int64
		if err := rows.Scan(&e.ID, &ts, &e.User, &e.Action, &e.Params, &e.OK, &e.Error); err != nil {
			return nil, err
		}
		e.Time = time.Unix(ts, 0).UTC()
		out = append(out, e)
	}
	return out, rows.Err()
}

func (s *Store) AddSELBackup(user, data string) error {
	_, err := s.db.Exec(`INSERT INTO sel_backups(ts, user, data) VALUES(?, ?, ?)`, time.Now().Unix(), user, data)
	return err
}
