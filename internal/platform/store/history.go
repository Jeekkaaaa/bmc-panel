package store

import (
	"database/sql"
	"time"
)

// Point — [unix-секунды, значение]; nil — пропуск.
type Point [2]any

func (s *Store) AddReadings(ts time.Time, values map[string]*float64) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	stmt, err := tx.Prepare(`INSERT OR REPLACE INTO history(sensor, ts, value) VALUES(?, ?, ?)`)
	if err != nil {
		tx.Rollback()
		return err
	}
	defer stmt.Close()
	for name, v := range values {
		if _, err := stmt.Exec(name, ts.Unix(), v); err != nil {
			tx.Rollback()
			return err
		}
	}
	return tx.Commit()
}

// History отдаёт ряд с прореживанием до ~maxPoints точек (среднее по корзине).
func (s *Store) History(sensor string, since time.Time, maxPoints int) ([]Point, error) {
	span := time.Since(since).Seconds()
	bucket := int64(span / float64(maxPoints))
	if bucket < 1 {
		bucket = 1
	}
	rows, err := s.db.Query(`SELECT (ts / ?) * ? AS b, AVG(value) FROM history
		WHERE sensor = ? AND ts >= ? GROUP BY b ORDER BY b`, bucket, bucket, sensor, since.Unix())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Point{}
	for rows.Next() {
		var b int64
		var v *float64
		if err := rows.Scan(&b, &v); err != nil {
			return nil, err
		}
		out = append(out, Point{b, v})
	}
	return out, rows.Err()
}

func (s *Store) PruneHistory(before time.Time) error {
	_, err := s.db.Exec(`DELETE FROM history WHERE ts < ?`, before.Unix())
	return err
}

// LastPositive — когда датчик последний раз показывал больше нуля; нулевое время — ни разу за время хранения истории.
func (s *Store) LastPositive(sensor string) (time.Time, error) {
	var ts sql.NullInt64
	err := s.db.QueryRow(`SELECT MAX(ts) FROM history WHERE sensor = ? AND value > 0`, sensor).Scan(&ts)
	if err != nil || !ts.Valid {
		return time.Time{}, err
	}
	return time.Unix(ts.Int64, 0), nil
}
