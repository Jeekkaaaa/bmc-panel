package store

import (
	"database/sql"
	"strings"
	"time"
)

// Session — живой сеанс входа в панель. Hash — хеш токена из куки; сам токен панель не хранит.
type Session struct {
	Hash    string
	User    string
	Created time.Time // нулевое — сеанс создан до того, как панель начала это записывать
	Expires time.Time
	IP      string
	Agent   string // User-Agent браузера
}

// migrateSessions добавляет поля, которых не было в первых выпусках.
func migrateSessions(db *sql.DB) error {
	for _, col := range []string{
		`created INTEGER NOT NULL DEFAULT 0`,
		`ip TEXT NOT NULL DEFAULT ''`,
		`agent TEXT NOT NULL DEFAULT ''`,
	} {
		if _, err := db.Exec(`ALTER TABLE sessions ADD COLUMN ` + col); err != nil && !strings.Contains(err.Error(), "duplicate column") {
			return err
		}
	}
	return nil
}

func (s *Store) AddSession(tokenHash, user string, expires time.Time, ip, agent string) error {
	_, err := s.db.Exec(`INSERT INTO sessions(token_hash, user, expires, created, ip, agent) VALUES(?, ?, ?, ?, ?, ?)`,
		tokenHash, user, expires.Unix(), time.Now().Unix(), ip, agent)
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

// Sessions — живые сеансы, новые первыми.
func (s *Store) Sessions() ([]Session, error) {
	rows, err := s.db.Query(`SELECT token_hash, user, created, expires, ip, agent FROM sessions WHERE expires > ? ORDER BY created DESC`, time.Now().Unix())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Session
	for rows.Next() {
		var x Session
		var created, expires int64
		if err := rows.Scan(&x.Hash, &x.User, &created, &expires, &x.IP, &x.Agent); err != nil {
			return nil, err
		}
		if created > 0 {
			x.Created = time.Unix(created, 0)
		}
		x.Expires = time.Unix(expires, 0)
		out = append(out, x)
	}
	return out, rows.Err()
}

func (s *Store) DeleteSession(tokenHash string) error {
	_, err := s.db.Exec(`DELETE FROM sessions WHERE token_hash = ? OR expires < ?`, tokenHash, time.Now().Unix())
	return err
}

// DeleteOtherSessions завершает все сеансы, кроме keepHash (пусто — все).
func (s *Store) DeleteOtherSessions(keepHash string) error {
	_, err := s.db.Exec(`DELETE FROM sessions WHERE token_hash <> ?`, keepHash)
	return err
}

// RenameSessionsUser переписывает имя в живых сеансах после смены имени для входа.
func (s *Store) RenameSessionsUser(user string) error {
	_, err := s.db.Exec(`UPDATE sessions SET user = ?`, user)
	return err
}
