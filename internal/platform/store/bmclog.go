package store

import "time"

// BMCLogLine — строка журнала входов BMC, сохранённая панелью: BMC стирает журнал при перезапуске.
type BMCLogLine struct {
	Time time.Time
	Line string
}

// AddBMCLog дописывает строки, которых ещё нет. Возвращает, сколько новых.
func (s *Store) AddBMCLog(lines []BMCLogLine) (int, error) {
	n := 0
	for _, l := range lines {
		r, err := s.db.Exec(`INSERT OR IGNORE INTO bmc_log(ts, line) VALUES(?, ?)`, l.Time.Unix(), l.Line)
		if err != nil {
			return n, err
		}
		if k, _ := r.RowsAffected(); k > 0 {
			n++
		}
	}
	return n, nil
}

// BMCLog — последние строки, новые первыми.
func (s *Store) BMCLog(limit int) ([]BMCLogLine, error) {
	if limit <= 0 || limit > 5000 {
		limit = 500
	}
	rows, err := s.db.Query(`SELECT ts, line FROM bmc_log ORDER BY ts DESC, line DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []BMCLogLine
	for rows.Next() {
		var ts int64
		var l BMCLogLine
		if err := rows.Scan(&ts, &l.Line); err != nil {
			return nil, err
		}
		l.Time = time.Unix(ts, 0).UTC()
		out = append(out, l)
	}
	return out, rows.Err()
}
