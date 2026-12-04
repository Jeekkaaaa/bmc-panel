package app

import (
	"context"
	"fmt"
	"net"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
)

// Первичная настройка: учётка панели, поиск BMC, проверка доступа, сохранение.
// Учётка панели и доступ к BMC из окружения (PANEL_PASSWORD*, BMC_USER/BMC_PASSWORD) важнее:
// если они заданы, мастер этот шаг не показывает.

// Ключи в базе панели.
const (
	KVPanelUser = "panel_user"
	KVPanelHash = "panel_hash"
	KVPanelTOTP = "panel_totp"
)

const panelPasswordMin = 12

// SetupCandidate — BMC, ответивший на IPMI-пинг.
type SetupCandidate struct {
	IP     string `json:"ip"`
	MAC    string `json:"mac"`    // пусто — узнаем после входа (панель за NAT не видит MAC)
	Title  string `json:"title"`  // заголовок веба, например «Megarac SP»
	Vendor string `json:"vendor"` // производитель по вебу, пусто — не понять
	Web    bool   `json:"web"`
	KVM    bool   `json:"kvm"`
	MS     int    `json:"ms"`
	Known  bool   `json:"known"` // это BMC, с которым панель уже работала
}

// SetupScan — ход поиска.
type SetupScan struct {
	Running bool             `json:"running"`
	Done    int              `json:"done"`
	Total   int              `json:"total"`
	Subnets []string         `json:"subnets"`
	Found   []SetupCandidate `json:"found"`
	Error   string           `json:"error"`
}

// CheckStep — пункт проверки доступа. State: wait, run, ok, warn, fail.
type CheckStep struct {
	Key    string `json:"key"`
	Title  string `json:"title"`
	State  string `json:"state"`
	Detail string `json:"detail"`
	Value  string `json:"value"`
}

// SetupBMC — что проверка узнала о BMC.
type SetupBMC struct {
	MAC     string `json:"mac"`
	Product string `json:"product"`
	Serial  string `json:"serial"`
}

// SetupCheck — ход проверки доступа.
type SetupCheck struct {
	Running bool        `json:"running"`
	Host    string      `json:"host"`
	User    string      `json:"user"`
	Steps   []CheckStep `json:"steps"`
	OK      bool        `json:"ok"` // проверка прошла: можно сохранять
	Seconds float64     `json:"seconds"`
	Info    SetupBMC    `json:"info"`
}

// SetupBackend — сеть и BMC для мастера; реализацию даёт cmd (настоящую или заглушку).
type SetupBackend interface {
	Subnets() []string
	// BMCConfigured — доступ к BMC уже задан (окружением или прошлой настройкой).
	BMCConfigured() bool
	Scan(ctx context.Context, progress func(done, total int), found func(SetupCandidate)) error
	// Check проверяет доступ по шагам и сообщает каждый шаг по мере хода.
	Check(ctx context.Context, host, user, pass string, step func(CheckStep)) (SetupBMC, error)
	// ApplyBMC сохраняет доступ и сразу переключает на него панель.
	ApplyBMC(host, user, pass string, info SetupBMC) error
}

// setupState — мастер в памяти: поиск и проверка идут в фоне, страница опрашивает.
type setupState struct {
	mu      sync.Mutex
	scan    SetupScan
	cancel  context.CancelFunc
	gen     int // номер поиска: старый поиск не пишет в новый
	check   SetupCheck
	checkPw string // пароль проверенной учётки: сохраняем ровно то, что проверили
	totp    []byte // секрет одноразовых кодов до подтверждения
}

// SetupStatus — что осталось настроить. Открыт без входа.
type SetupStatus struct {
	Account bool     `json:"account"` // учётка панели есть
	BMC     bool     `json:"bmc"`     // доступ к BMC задан
	Needed  bool     `json:"needed"`
	Subnets []string `json:"subnets"`
	Fake    bool     `json:"fake"`
}

// PanelAccount — учётка панели из базы (пусто — не создана).
func (p *Panel) PanelAccount() (user, hash string) {
	user, _ = p.store.Get(KVPanelUser)
	hash, _ = p.store.Get(KVPanelHash)
	return
}

func (p *Panel) SetupStatus(envAccount bool) SetupStatus {
	_, hash := p.PanelAccount()
	s := SetupStatus{Account: envAccount || hash != "", Fake: p.opt.Fake && !p.opt.Demo}
	if b := p.opt.Setup; b != nil {
		s.BMC = b.BMCConfigured()
		s.Subnets = b.Subnets()
	} else {
		s.BMC = true
	}
	s.Needed = !s.Account || !s.BMC
	return s
}

// CheckPanelPassword — правила пароля панели.
func CheckPanelPassword(user, pass string) error {
	user = strings.TrimSpace(user)
	if user == "" || utf8.RuneCountInString(user) > 32 || strings.ContainsAny(user, " \t\n:") {
		return ErrInput{Msg: "имя: до 32 символов, без пробелов и двоеточий"}
	}
	if utf8.RuneCountInString(pass) < panelPasswordMin {
		return ErrInput{Msg: fmt.Sprintf("пароль не короче %d символов", panelPasswordMin)}
	}
	if utf8.RuneCountInString(pass) > 128 {
		return ErrInput{Msg: "пароль не длиннее 128 символов"}
	}
	return nil
}

// CreatePanelAccount создаёт первую учётку панели. Второй раз — отказ: дальше учётка меняется только вошедшим.
func (p *Panel) CreatePanelAccount(envAccount bool, user, pass string) error {
	if err := CheckPanelPassword(user, pass); err != nil {
		return err
	}
	p.setup.mu.Lock()
	defer p.setup.mu.Unlock()
	if _, h := p.PanelAccount(); h != "" || envAccount {
		return ErrConflict{Msg: "учётка панели уже создана, войдите"}
	}
	h, err := bcrypt.GenerateFromPassword([]byte(pass), 12)
	if err != nil {
		return err
	}
	if err := p.store.Set(KVPanelUser, strings.TrimSpace(user)); err != nil {
		return err
	}
	if err := p.store.Set(KVPanelHash, string(h)); err != nil {
		return err
	}
	return p.audit(strings.TrimSpace(user), "setup.account", nil, func() error { return nil })
}

// SetPendingTOTP запоминает секрет до подтверждения кодом; ConfirmTOTP сохраняет его.
func (p *Panel) SetPendingTOTP(secret []byte) {
	p.setup.mu.Lock()
	p.setup.totp = secret
	p.setup.mu.Unlock()
}

func (p *Panel) PendingTOTP() []byte {
	p.setup.mu.Lock()
	defer p.setup.mu.Unlock()
	return p.setup.totp
}

func (p *Panel) SaveTOTP(user, encoded string) error {
	p.setup.mu.Lock()
	p.setup.totp = nil
	p.setup.mu.Unlock()
	return p.audit(user, "setup.totp", nil, func() error { return p.store.Set(KVPanelTOTP, encoded) })
}

// StartScan ищет BMC в подсетях. Повторный вызов перезапускает поиск.
func (p *Panel) StartScan() error {
	b := p.opt.Setup
	if b == nil {
		return ErrConflict{Msg: "поиск недоступен"}
	}
	st := &p.setup
	st.mu.Lock()
	if st.cancel != nil {
		st.cancel()
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	st.cancel = cancel
	st.scan = SetupScan{Running: true, Subnets: b.Subnets(), Found: []SetupCandidate{}}
	st.gen++
	gen := st.gen
	st.mu.Unlock()

	known := p.opt.Host()
	go func() {
		defer cancel()
		err := b.Scan(ctx,
			func(done, total int) {
				st.mu.Lock()
				if gen == st.gen && done >= st.scan.Done {
					st.scan.Done, st.scan.Total = done, total
				}
				st.mu.Unlock()
			},
			func(c SetupCandidate) {
				c.Known = c.IP == known
				st.mu.Lock()
				if gen == st.gen {
					st.scan.Found = append(st.scan.Found, c)
					sortCandidates(st.scan.Found)
				}
				st.mu.Unlock()
			})
		st.mu.Lock()
		if gen == st.gen {
			st.scan.Running = false
			if err != nil && ctx.Err() == nil {
				st.scan.Error = err.Error()
			}
		}
		st.mu.Unlock()
	}()
	return nil
}

// StopScan останавливает поиск, найденное остаётся.
func (p *Panel) StopScan() {
	p.setup.mu.Lock()
	if p.setup.cancel != nil {
		p.setup.cancel()
	}
	p.setup.mu.Unlock()
}

// sortCandidates: уже знакомый BMC первым, потом опознанные по вебу, потом по адресу.
func sortCandidates(c []SetupCandidate) {
	sort.SliceStable(c, func(i, j int) bool {
		if c[i].Known != c[j].Known {
			return c[i].Known
		}
		if (c[i].Vendor != "") != (c[j].Vendor != "") {
			return c[i].Vendor != ""
		}
		a, b := net.ParseIP(c[i].IP).To4(), net.ParseIP(c[j].IP).To4()
		if a == nil || b == nil {
			return c[i].IP < c[j].IP
		}
		for k := range a {
			if a[k] != b[k] {
				return a[k] < b[k]
			}
		}
		return false
	})
}

func (p *Panel) Scan() SetupScan {
	p.setup.mu.Lock()
	defer p.setup.mu.Unlock()
	s := p.setup.scan
	s.Found = append([]SetupCandidate{}, s.Found...)
	if s.Subnets == nil && p.opt.Setup != nil {
		s.Subnets = p.opt.Setup.Subnets()
	}
	return s
}

// checkSteps — пункты проверки в порядке хода.
func checkSteps() []CheckStep {
	return []CheckStep{
		{Key: "net", Title: "Сеть", Detail: "BMC отвечает на IPMI (623/udp) и веб (443/tcp)", State: "wait"},
		{Key: "ipmi", Title: "IPMI", Detail: "вход и права администратора", State: "wait"},
		{Key: "web", Title: "Веб-интерфейс", Detail: "вход по той же учётке", State: "wait"},
		{Key: "board", Title: "Плата", Detail: "модель и серийный номер", State: "wait"},
		{Key: "clock", Title: "Часы", Detail: "расхождение с панелью", State: "wait"},
	}
}

// StartCheck проверяет доступ к BMC в фоне; ход — в Check().
func (p *Panel) StartCheck(host, user, pass string) error {
	b := p.opt.Setup
	if b == nil {
		return ErrConflict{Msg: "проверка недоступна"}
	}
	host, user = strings.TrimSpace(host), strings.TrimSpace(user)
	if net.ParseIP(host) == nil {
		return ErrInput{Msg: "адрес BMC — IP-адрес"}
	}
	if user == "" || pass == "" {
		return ErrInput{Msg: "введите пользователя и пароль BMC"}
	}
	st := &p.setup
	st.mu.Lock()
	if st.check.Running {
		st.mu.Unlock()
		return ErrConflict{Msg: "проверка уже идёт"}
	}
	st.check = SetupCheck{Running: true, Host: host, User: user, Steps: checkSteps()}
	st.checkPw = ""
	st.mu.Unlock()

	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
		defer cancel()
		start := time.Now()
		info, err := b.Check(ctx, host, user, pass, func(s CheckStep) {
			st.mu.Lock()
			for i := range st.check.Steps {
				if st.check.Steps[i].Key == s.Key {
					if s.Title == "" {
						s.Title = st.check.Steps[i].Title
					}
					if s.Detail == "" {
						s.Detail = st.check.Steps[i].Detail
					}
					st.check.Steps[i] = s
				}
			}
			st.check.Seconds = time.Since(start).Seconds()
			st.mu.Unlock()
		})
		st.mu.Lock()
		st.check.Running = false
		st.check.Seconds = time.Since(start).Seconds()
		st.check.Info = info
		st.check.OK = err == nil
		if err == nil {
			st.checkPw = pass
		}
		for i := range st.check.Steps { // что не дошло до проверки из-за ошибки раньше
			if st.check.Steps[i].State == "wait" || st.check.Steps[i].State == "run" {
				st.check.Steps[i].State = "skip"
			}
		}
		st.mu.Unlock()
	}()
	return nil
}

func (p *Panel) Check() SetupCheck {
	p.setup.mu.Lock()
	defer p.setup.mu.Unlock()
	c := p.setup.check
	c.Steps = append([]CheckStep{}, c.Steps...)
	return c
}

// SaveBMC сохраняет доступ, который только что прошёл проверку, и переключает на него панель.
func (p *Panel) SaveBMC(user, name string) error {
	b := p.opt.Setup
	if b == nil {
		return ErrConflict{Msg: "сохранение недоступно"}
	}
	p.setup.mu.Lock()
	c, pw := p.setup.check, p.setup.checkPw
	p.setup.mu.Unlock()
	if c.Running || !c.OK || pw == "" {
		return ErrConflict{Msg: "сначала проверьте доступ к BMC"}
	}
	if name = strings.TrimSpace(name); name != "" {
		if err := CheckServerName(name); err != nil {
			return err
		}
	}
	err := p.audit(user, "setup.bmc", map[string]string{"host": c.Host, "user": c.User}, func() error {
		return b.ApplyBMC(c.Host, c.User, pw, c.Info)
	})
	if err != nil {
		return err
	}
	if name != "" {
		if err := p.store.Set(KVServerName, name); err != nil {
			return err
		}
	}
	p.setup.mu.Lock()
	p.setup.checkPw = ""
	p.setup.mu.Unlock()
	p.mu.Lock() // ошибки от прежней учётки (или её отсутствия) больше не про этот BMC
	p.lastErr, p.lostAt = "", time.Time{}
	p.mu.Unlock()
	go p.poll(context.Background())
	return nil
}
