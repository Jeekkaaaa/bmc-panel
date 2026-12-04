package domain

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"regexp"
	"sort"
	"strings"
)

// BackupFile — один файл настроек внутри копии BMC.
type BackupFile struct {
	Name      string `json:"name"` // путь на BMC, например /conf/BMC1/lancfg0.ini
	Size      int    `json:"size"`
	Encrypted bool   `json:"encrypted"`
	Section   string `json:"section"` // человеческое название раздела
	sum       string
}

// Backup — разобранная копия настроек BMC (файл /config.bak прошивки MegaRAC).
type Backup struct {
	Version string       `json:"version"`
	Files   []BackupFile `json:"files"`
	// Fingerprint — отпечаток содержимого без меняющихся сами по себе файлов (состояние NTP,
	// служебные счётчики): две копии с одинаковым отпечатком хранят одни и те же настройки.
	Fingerprint string `json:"fingerprint"`
}

// BackupMaxSize — больше этого копия BMC не бывает (у RD450x около 200 КБ).
const BackupMaxSize = 4 << 20

var (
	backupHead  = regexp.MustCompile(`^\$\$\$Version=([^$\n]*)\$\n`)
	backupBlock = regexp.MustCompile(`(?m)^\[\$\$\$(/[^\]\n]+)\]\n((?:\$\$\$[A-Za-z]+=[^$\n]*\$\n)*)`)
	backupSum   = regexp.MustCompile(`[0-9a-f]{40}\s*$`)
)

// volatileFiles меняются без участия человека и в отпечаток не входят.
var volatileFiles = map[string]bool{
	"/conf/ntp.stat":                true,
	"/conf/BMC1/ierrlog.bin":        true,
	"/conf/BMC1/selreclaiminfo.ini": true,
	"/conf/BMC1/UserEncPswd.ini":    true, // шифруется заново при каждой копии
	"/conf/backup_cfg_list-AMI.ini": true,
}

// ParseBackup проверяет, что это копия настроек MegaRAC, и перечисляет файлы в ней.
// Длине из заголовков блока не верим: у зашифрованного файла там длина до шифрования,
// поэтому блоки режем по заголовкам.
func ParseBackup(data []byte) (Backup, error) {
	if len(data) == 0 {
		return Backup{}, fmt.Errorf("файл пустой")
	}
	if len(data) > BackupMaxSize {
		return Backup{}, fmt.Errorf("файл больше %d МБ: это не копия настроек BMC", BackupMaxSize>>20)
	}
	h := backupHead.FindSubmatch(data)
	if h == nil {
		return Backup{}, fmt.Errorf("это не копия настроек BMC: нет заголовка $$$Version")
	}
	tail := backupSum.FindIndex(data)
	if tail == nil {
		return Backup{}, fmt.Errorf("копия обрезана: в конце нет контрольной суммы")
	}
	body := data[:tail[0]]
	locs := backupBlock.FindAllSubmatchIndex(body, -1)
	if len(locs) == 0 {
		return Backup{}, fmt.Errorf("в копии нет ни одного файла настроек")
	}
	b := Backup{Version: string(h[1])}
	fp := sha256.New()
	for i, l := range locs {
		end := len(body)
		if i+1 < len(locs) {
			end = locs[i+1][0]
		}
		name := string(body[l[2]:l[3]])
		meta := string(body[l[4]:l[5]])
		content := bytes.TrimRight(body[l[1]:end], "\n")
		content = bytes.TrimLeft(content, "\n")
		s := sha256.Sum256(content)
		f := BackupFile{
			Name: name, Size: len(content), Encrypted: strings.Contains(meta, "$$$IsEncrypted=1$"),
			Section: backupSection(name), sum: hex.EncodeToString(s[:]),
		}
		b.Files = append(b.Files, f)
		if !volatileFiles[name] {
			fmt.Fprintf(fp, "%s\x00%s\n", name, f.sum)
		}
	}
	b.Fingerprint = hex.EncodeToString(fp.Sum(nil))[:16]
	return b, nil
}

// backupSection относит файл к разделу, как его показывает страница BMC.
func backupSection(name string) string {
	base := name[strings.LastIndex(name, "/")+1:]
	low := strings.ToLower(base)
	switch {
	case strings.HasPrefix(low, "user"), strings.HasPrefix(low, "loginadt"), low == "passwd", low == "shadow",
		strings.HasPrefix(low, "pam_"), strings.HasPrefix(low, "ldap"), strings.HasPrefix(low, "openldap"),
		strings.HasPrefix(low, "activedir"), strings.HasPrefix(low, "radius"), strings.HasPrefix(low, "nsswitch"):
		return "Пользователи и вход"
	case strings.HasPrefix(low, "ntp"), low == "adjtime", low == "localtime":
		return "Время (NTP)"
	case strings.HasPrefix(low, "smtp"), strings.HasPrefix(low, "pef"), strings.HasPrefix(low, "triggerevt"):
		return "Оповещения (PEF, почта)"
	case strings.HasPrefix(low, "syslog"), strings.HasPrefix(low, "rsyslog"), strings.HasPrefix(low, "rotate"),
		strings.HasPrefix(low, "sel"), strings.HasPrefix(low, "ierrlog"):
		return "Журналы"
	case strings.HasPrefix(low, "vmedia"), strings.HasPrefix(low, "adviserd"), strings.HasPrefix(low, "autorecord"),
		strings.HasPrefix(low, "kvm"):
		return "Консоль и носители"
	case strings.HasPrefix(low, "lan"), strings.HasPrefix(low, "dns"), strings.HasPrefix(low, "hostname"),
		strings.HasPrefix(low, "vlan"), strings.HasPrefix(low, "bond"), strings.HasPrefix(low, "interfaces"),
		strings.HasPrefix(low, "hosts"), strings.HasPrefix(low, "resolv"), strings.HasPrefix(low, "fwfirewall"),
		strings.HasPrefix(low, "rmcp"), strings.HasPrefix(low, "ncml"), strings.HasPrefix(low, "stunnel"):
		return "Сеть и службы"
	case strings.HasPrefix(low, "backup_cfg"):
		return "Служебное"
	default:
		return "IPMI и плата"
	}
}

// BackupChange — чем файл в одной копии отличается от другой.
type BackupChange struct {
	Name    string `json:"name"`
	Section string `json:"section"`
	Kind    string `json:"kind"` // changed | added | removed
}

// DiffBackups — какие файлы изменились от old к cur. Меняющиеся сами по себе файлы не считаются.
func DiffBackups(old, cur Backup) []BackupChange {
	was := map[string]BackupFile{}
	for _, f := range old.Files {
		was[f.Name] = f
	}
	out := []BackupChange{}
	for _, f := range cur.Files {
		o, ok := was[f.Name]
		delete(was, f.Name)
		switch {
		case volatileFiles[f.Name]:
		case !ok:
			out = append(out, BackupChange{Name: f.Name, Section: f.Section, Kind: "added"})
		case o.sum != f.sum:
			out = append(out, BackupChange{Name: f.Name, Section: f.Section, Kind: "changed"})
		}
	}
	for name, f := range was {
		if !volatileFiles[name] {
			out = append(out, BackupChange{Name: name, Section: f.Section, Kind: "removed"})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}
