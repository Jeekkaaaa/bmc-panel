package store

func (s *Store) HiddenSensors() (map[string]bool, error) {
	rows, err := s.db.Query(`SELECT sensor, hidden FROM hidden_sensors`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	m := map[string]bool{}
	for rows.Next() {
		var n string
		var h bool
		if err := rows.Scan(&n, &h); err != nil {
			return nil, err
		}
		m[n] = h
	}
	return m, rows.Err()
}

func (s *Store) SetHidden(sensor string, hidden bool) error {
	_, err := s.db.Exec(`INSERT INTO hidden_sensors(sensor, hidden) VALUES(?, ?)
		ON CONFLICT(sensor) DO UPDATE SET hidden = excluded.hidden`, sensor, hidden)
	return err
}
