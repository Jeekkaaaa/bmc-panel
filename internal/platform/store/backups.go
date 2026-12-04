package store

import (
	"database/sql"
	"errors"
	"time"
)

// ConfigBackup — копия настроек BMC в базе панели. Data — файл как его отдал BMC.
type ConfigBackup struct {
	ID          int64
	Time        time.Time
	User        string
	Kind        string // manual | auto | before-restore | import
	Fingerprint string
	Size        int
	Data        []byte
}

var ErrNotFound = errors.New("не найдено")

func (s *Store) AddConfigBackup(b ConfigBackup) (int64, error) {
	r, err := s.db.Exec(`INSERT INTO bmc_backups(ts, user, kind, fingerprint, size, data) VALUES(?, ?, ?, ?, ?, ?)`,
		b.Time.Unix(), b.User, b.Kind, b.Fingerprint, len(b.Data), b.Data)
	if err != nil {
		return 0, err
	}
	return r.LastInsertId()
}

// ConfigBackups — список без самих файлов, новые первыми.
func (s *Store) ConfigBackups() ([]ConfigBackup, error) {
	rows, err := s.db.Query(`SELECT id, ts, user, kind, fingerprint, size FROM bmc_backups ORDER BY ts DESC, id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []ConfigBackup
	for rows.Next() {
		var b ConfigBackup
		var ts int64
		if err := rows.Scan(&b.ID, &ts, &b.User, &b.Kind, &b.Fingerprint, &b.Size); err != nil {
			return nil, err
		}
		b.Time = time.Unix(ts, 0).UTC()
		out = append(out, b)
	}
	return out, rows.Err()
}

// ConfigBackup — копия вместе с файлом.
func (s *Store) ConfigBackup(id int64) (ConfigBackup, error) {
	var b ConfigBackup
	var ts int64
	err := s.db.QueryRow(`SELECT id, ts, user, kind, fingerprint, size, data FROM bmc_backups WHERE id = ?`, id).
		Scan(&b.ID, &ts, &b.User, &b.Kind, &b.Fingerprint, &b.Size, &b.Data)
	if errors.Is(err, sql.ErrNoRows) {
		return b, ErrNotFound
	}
	b.Time = time.Unix(ts, 0).UTC()
	return b, err
}

func (s *Store) DeleteConfigBackup(id int64) error {
	r, err := s.db.Exec(`DELETE FROM bmc_backups WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := r.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

// PruneConfigBackups оставляет keep последних копий вида kind, остальные этого вида удаляет.
func (s *Store) PruneConfigBackups(kind string, keep int) error {
	_, err := s.db.Exec(`DELETE FROM bmc_backups WHERE kind = ? AND id NOT IN
		(SELECT id FROM bmc_backups WHERE kind = ? ORDER BY ts DESC, id DESC LIMIT ?)`, kind, kind, keep)
	return err
}
