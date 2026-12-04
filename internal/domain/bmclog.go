package domain

import (
	"regexp"
	"strconv"
	"strings"
	"time"
)

// BMCLogin — запись журнала входов BMC, разобранная для человека.
type BMCLogin struct {
	Time     time.Time `json:"time"`    // UTC
	Channel  string    `json:"channel"` // веб, SSH, IPMI, KVM — как вошли
	Action   string    `json:"action"`  // вход, выход, неудачный вход…
	IP       string    `json:"ip"`
	User     string    `json:"user"`
	Severity Status    `json:"severity"` // warn — неудачный вход
	Raw      string    `json:"raw"`
}

// «Dec  4 22:24:30 AB12CD34 lighttpd[4956]: [4956 INFO]https Login from IP:192.0.2.222 user:bmcadmin»
var (
	logHead = regexp.MustCompile(`^([A-Z][a-z]{2}) +(\d{1,2}) (\d{2}:\d{2}:\d{2}) \S+ [^:]+: (?:\[[^\]]*\])?\s*(.*)$`)
	logBody = regexp.MustCompile(`^(\S+) (.+?) from IP:(\S+?)(?: user:(\S+))?$`)
)

var channels = map[string]string{"https": "веб", "http": "веб", "sshd": "SSH", "ssh": "SSH", "ipmi": "IPMI", "kvm": "KVM", "telnet": "Telnet", "vmedia": "носители"}

// ParseBMCLog разбирает строку. offset — пояс BMC (его часы идут по местному времени),
// now — сейчас: в строке нет года, берётся год, при котором запись не оказывается в будущем.
func ParseBMCLog(line string, offset time.Duration, now time.Time) (BMCLogin, bool) {
	m := logHead.FindStringSubmatch(line)
	if m == nil {
		return BMCLogin{}, false
	}
	local := now.UTC().Add(offset)
	t, err := time.Parse("Jan 2 2006 15:04:05", m[1]+" "+m[2]+" "+strconv.Itoa(local.Year())+" "+m[3])
	if err != nil {
		return BMCLogin{}, false
	}
	if t.After(local.Add(24 * time.Hour)) {
		t = t.AddDate(-1, 0, 0)
	}
	e := BMCLogin{Time: t.Add(-offset), Raw: line, Severity: StatusOK, Action: m[4]}
	b := logBody.FindStringSubmatch(m[4])
	if b == nil {
		return e, true
	}
	e.IP, e.User = b[3], b[4]
	e.Channel = channels[strings.ToLower(b[1])]
	if e.Channel == "" {
		e.Channel = b[1]
	}
	what := strings.ToLower(b[2])
	switch {
	case strings.Contains(what, "fail") || strings.Contains(what, "invalid") || strings.Contains(what, "denied"):
		e.Action, e.Severity = "неудачный вход", StatusWarn
	case strings.Contains(what, "timeout"):
		e.Action = "сеанс истёк"
	case strings.Contains(what, "logout"):
		e.Action = "выход"
	case strings.Contains(what, "login"):
		e.Action = "вход"
	default:
		e.Action = b[2]
	}
	return e, true
}
