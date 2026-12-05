// Package app — сценарии панели: опрос BMC, сводка, действия с записью в журнал.
package app

import (
	"context"
	"encoding/json"
	"log/slog"
	"sync"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/kvm"
	"bmc-panel/internal/platform/store"
)

// Options — то, что сценариям нужно знать о развёртывании.
type Options struct {
	Host         func() string                             // текущий адрес BMC
	Rediscover   func(ctx context.Context) (string, error) // найти BMC заново; nil — не умеем (заглушка)
	PanelBMCUser func() string                             // учётка, через которую работает панель: её нельзя выключить
	Fake         bool
	Demo         bool
	Version      string  // версия сборки, «dev» — для разработки
	Updates      Updater // nil — обновления выключены
	Executable   string  // какой файл подменять при обновлении; пусто — свой
	Restart      func()  // перезапуск после обновления (выход, systemd поднимет заново) // заглушка для снимков экрана: интерфейс не помечает её как заглушку
	Poll         time.Duration
	HistoryDays  int
	KVM          *kvm.Stack // nil — экран KVM выключен
	MediaDir     string     // папка образов ISO
	// PanelShare — папка образов панели по Samba для BMC; Server пустой — панель её не раздаёт.
	PanelShare bmc.MediaShare
	// Setup — сеть и BMC для мастера первичной настройки; nil — мастера нет (тесты).
	Setup SetupBackend
}

type Panel struct {
	bmc   bmc.Client
	store *store.Store
	opt   Options
	log   *slog.Logger

	mu        sync.RWMutex
	chassis   bmc.Chassis
	raw       []bmc.Sensor
	inventory bmc.Inventory
	invAt     time.Time // когда состав прочитан (хранится в базе панели)
	invTried  time.Time
	offset    time.Duration        // сдвиг часов BMC от UTC
	fanSpun   map[string]time.Time // когда вентилятор последний раз крутился; нулевое — ни разу (fans.go)

	services cached[[]bmc.Service]
	ntp      cached[bmc.NTP]
	lanInfo  cached[bmc.LanConfig] // сеть порта BMC: меняется редко, а очередь IPMI занята опросом

	baseMu   sync.Mutex
	baseSeen map[string]bool // датчики, чьи исходные пороги уже в базе (baseline.go); nil — ещё не читали
	lastOK   time.Time
	lastErr  string

	lostAt     time.Time // когда пропала связь с BMC
	searchedAt time.Time // когда последний раз искали BMC

	kvmMu       sync.Mutex
	kvmViewers  int
	kvmTimer    *time.Timer
	kvmGen      int  // номер включения экрана человеком: слежка за кадрами прошлого включения не трогает новое
	kvmTry      int  // какая по счёту попытка перезапуска клиента идёт; 0 — не было
	kvmWatching bool // панель следит за кадрами и перезапускает клиент
	kvmGaveUp   bool // все попытки исчерпаны, а кадров так и нет

	solMu   sync.Mutex
	solBusy bool

	logMu     sync.Mutex
	logSynced time.Time // когда журнал входов забрали у BMC
	logErr    string

	lanMu   sync.Mutex
	lan     *LanChange    // идущая или последняя смена сети
	lanGen  int           // номер смены: старый сторож не трогает новую
	lanKick chan struct{} // разбудить сторожа (тесты)
	lanWait time.Duration // срок подтверждения; 0 — lanWindow

	setup setupState
	upd   updateState

	bkMu   sync.Mutex
	bkTask *BackupTask // идущая или последняя операция с копиями настроек
}

func New(c bmc.Client, s *store.Store, opt Options, log *slog.Logger) *Panel {
	p := &Panel{bmc: c, store: s, opt: opt, log: log, lanKick: make(chan struct{}, 1)}
	p.loadInventory()
	return p
}

func (p *Panel) hidden() map[string]bool {
	h, err := p.store.HiddenSensors()
	if err != nil {
		p.log.Warn("скрытые датчики", "err", err)
	}
	return h
}

// audit выполняет действие и пишет результат в журнал панели.
func (p *Panel) audit(user, action string, params any, fn func() error) error {
	err := fn()
	b, _ := json.Marshal(params)
	e := store.AuditEntry{Time: time.Now(), User: user, Action: action, Params: string(b), OK: err == nil}
	if err != nil {
		e.Error = err.Error()
	}
	if aerr := p.store.AddAudit(e); aerr != nil {
		p.log.Error("журнал действий", "err", aerr)
	}
	p.log.Info("действие", "user", user, "action", action, "ok", err == nil)
	return err
}

func (p *Panel) Audit(limit int) ([]store.AuditEntry, error) { return p.store.Audit(limit) }

func ctxShort(parent context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(parent, 90*time.Second)
}
