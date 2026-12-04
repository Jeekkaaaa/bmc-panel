package store

import (
	"database/sql"
	"time"
)

func (s *Store) AddSession(tokenHash, user string, expires time.Time) error {
	_, err := s.db.Exec(`INSERT INTO sessions(token_hash, user, expires) VALUES(?, ?, ?)`, tokenHash, user, expires.Unix())
	return err
}

// SessionUser — владелец живой сессии или "".
func (s *Store) SessionUser(tokenHash string) (string, error) {
	var user string
	err := s.db.QueryRow(`SELECT user FROM sessions WHERE token_hash = ? AND expires > ?`, tokenHash, time.Now().Unix()).Scan(&user)
	if err == sql.ErrNoRows {
		return "", nil
	}
	return user, err
}

func (s *Store) DeleteSession(tokenHash string) error {
	_, err := s.db.Exec(`DELETE FROM sessions WHERE token_hash = ? OR expires < ?`, tokenHash, time.Now().Unix())
	return err
}
