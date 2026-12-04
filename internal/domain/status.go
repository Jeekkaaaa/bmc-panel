// Package domain — правила панели без ввода-вывода: что считать отклонением,
// какие датчики ложные для ATX-сборки, как называть события, что подтверждать.
package domain

// Status — оценка панели. Порядок важен: чем больше, тем хуже.
type Status string

const (
	StatusOff  Status = "off" // не отслеживается или нет данных
	StatusOK   Status = "ok"
	StatusWarn Status = "warn"
	StatusCrit Status = "crit"
)

func rank(s Status) int {
	switch s {
	case StatusOK:
		return 1
	case StatusWarn:
		return 2
	case StatusCrit:
		return 3
	}
	return 0
}

// Worst — худший из статусов; «нет данных» не перекрывает норму.
func Worst(list ...Status) Status {
	w := StatusOff
	for _, s := range list {
		if rank(s) > rank(w) {
			w = s
		}
	}
	return w
}
