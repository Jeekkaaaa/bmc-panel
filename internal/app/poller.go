package app

import (
	"context"
	"encoding/json"
	"time"

	"bmc-panel/internal/bmc"
)

// Run опрашивает BMC: питание и датчики — каждые Poll, состав железа — раз в 10 минут,
// чистка истории и проверка суточной копии настроек — раз в час. Останавливается вместе с ctx.
func (p *Panel) Run(ctx context.Context) {
	tick := time.NewTicker(p.opt.Poll)
	defer tick.Stop()
	invEvery := time.NewTicker(time.Hour)
	defer invEvery.Stop()
	prune := time.NewTicker(time.Hour)
	defer prune.Stop()
	logEvery := time.NewTicker(bmcLogEvery)
	defer logEvery.Stop()
	// раз в час смотрим, не пора ли суточной копии настроек; при старте не трогаем BMC лишний раз
	backupEvery := time.NewTicker(time.Hour)
	defer backupEvery.Stop()
	go p.updateLoop(ctx)
	p.poll(ctx)
	go p.clock(ctx) //nolint:errcheck // сдвиг часов для журнала
	go p.Lan(ctx)   //nolint:errcheck // адрес и MAC для обзора — заранее
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			p.poll(ctx)
		case <-invEvery.C:
			if p.inventoryStale() {
				go p.refreshInventory(ctx)
			}
		case <-logEvery.C:
			go p.syncBMCLog(context.WithoutCancel(ctx)) //nolint:errcheck // ошибка видна на странице журнала
		case <-backupEvery.C:
			go p.autoBackup(context.WithoutCancel(ctx))
		case <-prune.C:
			_ = p.store.PruneHistory(time.Now().AddDate(0, 0, -p.opt.HistoryDays))
		}
	}
}

func (p *Panel) poll(ctx context.Context) {
	if s := p.opt.Setup; s != nil && !s.BMCConfigured() {
		return // учётку BMC ещё не задали в мастере: опрашивать нечем
	}
	ctx, cancel := context.WithTimeout(ctx, p.opt.Poll*6)
	defer cancel()
	ch, err := p.bmc.Chassis(ctx)
	if err != nil {
		p.fail(err)
		return
	}
	sensors, err := p.bmc.Sensors(ctx)
	if err != nil {
		p.fail(err)
		return
	}
	now := time.Now()
	p.mu.Lock()
	p.chassis, p.raw, p.lastOK, p.lastErr, p.lostAt = ch, sensors, now, "", time.Time{}
	needInv := len(p.inventory.CPUs) == 0 && time.Since(p.invTried) > 10*time.Minute
	p.mu.Unlock()
	p.noteFans(sensors, now)
	values := map[string]*float64{}
	for _, s := range sensors {
		values[s.Name] = s.Value
	}
	if err := p.store.AddReadings(now.Truncate(time.Second), values); err != nil {
		p.log.Warn("история датчиков", "err", err)
	}
	if needInv {
		go p.refreshInventory(context.WithoutCancel(ctx))
	}
}

func (p *Panel) fail(err error) {
	p.mu.Lock()
	p.lastErr = err.Error()
	if p.lostAt.IsZero() {
		p.lostAt = time.Now()
	}
	search := p.opt.Rediscover != nil && time.Since(p.lostAt) > 3*time.Minute && time.Since(p.searchedAt) > 10*time.Minute
	if search {
		p.searchedAt = time.Now()
	}
	p.mu.Unlock()
	p.log.Warn("опрос BMC", "err", err)
	if search {
		// Связи нет 3 минуты: возможно, DHCP выдал BMC другой адрес.
		go func() {
			_ = p.audit("панель", "bmc.discover", map[string]string{"why": "нет связи 3 минуты"}, p.discover)
		}()
	}
}

func (p *Panel) discover() error {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	_, err := p.opt.Rediscover(ctx)
	p.lanInfo.drop()
	return err
}

// Discover — кнопка «Найти BMC». Отдаёт найденный адрес.
func (p *Panel) Discover(user string) (string, error) {
	if p.opt.Rediscover == nil {
		return "", ErrConflict{"на заглушке искать нечего"}
	}
	p.mu.Lock()
	p.searchedAt = time.Now()
	p.mu.Unlock()
	err := p.audit(user, "bmc.discover", nil, p.discover)
	return p.opt.Host(), err
}

// refreshInventory читает состав через веб BMC и сохраняет в базе панели.
// Состав меняется только с железом, поэтому читается раз в сутки или по кнопке:
// веб-сервер этой прошивки хрупкий, частые запросы его вешают.
func (p *Panel) refreshInventory(ctx context.Context) error {
	p.mu.Lock()
	p.invTried = time.Now()
	p.mu.Unlock()
	inv, err := p.bmc.Inventory(ctx)
	if err != nil {
		p.log.Warn("состав железа", "err", err)
		return err
	}
	now := time.Now()
	p.mu.Lock()
	p.inventory, p.invAt = inv, now
	p.mu.Unlock()
	b, _ := json.Marshal(storedInventory{At: now, Inv: inv})
	if err := p.store.Set("inventory", string(b)); err != nil {
		p.log.Warn("сохранение состава", "err", err)
	}
	return nil
}

type storedInventory struct {
	At  time.Time     `json:"at"`
	Inv bmc.Inventory `json:"inv"`
}

func (p *Panel) loadInventory() {
	v, err := p.store.Get("inventory")
	if err != nil || v == "" {
		return
	}
	var s storedInventory
	if json.Unmarshal([]byte(v), &s) == nil {
		p.inventory, p.invAt = s.Inv, s.At
	}
}

func (p *Panel) inventoryStale() bool {
	p.mu.RLock()
	defer p.mu.RUnlock()
	return time.Since(p.invAt) > 24*time.Hour && time.Since(p.invTried) > 10*time.Minute
}

// RefreshInventory — кнопка «Перечитать состав».
func (p *Panel) RefreshInventory(ctx context.Context, user string) error {
	return p.audit(user, "inventory.refresh", nil, func() error { return p.refreshInventory(ctx) })
}
