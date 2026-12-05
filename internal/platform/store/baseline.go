package store

// Baseline — исходные пороги датчика: какими панель увидела их в первый раз.
// Thresholds — JSON порогов как его отдаёт слой bmc; хранилище его не разбирает.
type Baseline struct {
	Thresholds string
	TS         int64 // unix-секунды снимка
}

// Baselines — исходные пороги всех датчиков, которые панель уже запомнила.
func (s *Store) Baselines() (map[string]Baseline, error) {
	rows, err := s.db.Query(`SELECT sensor, thresholds, ts FROM sensor_baseline`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	m := map[string]Baseline{}
	for rows.Next() {
		var n string
		var b Baseline
		if err := rows.Scan(&n, &b.Thresholds, &b.TS); err != nil {
			return nil, err
		}
		m[n] = b
	}
	return m, rows.Err()
}

// SaveBaseline запоминает исходные пороги датчика, если их ещё нет. Уже запомненные не меняются:
// иначе после правки порогов «исходными» стали бы новые значения.
func (s *Store) SaveBaseline(sensor, thresholds string, ts int64) error {
	_, err := s.db.Exec(`INSERT INTO sensor_baseline(sensor, thresholds, ts) VALUES(?, ?, ?)
		ON CONFLICT(sensor) DO NOTHING`, sensor, thresholds, ts)
	return err
}
