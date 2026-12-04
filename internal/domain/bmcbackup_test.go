package domain

import (
	"strings"
	"testing"
)

// sampleBackup — копия в формате MegaRAC: заголовок, блоки файлов, в конце SHA-1.
// Как у настоящей, у зашифрованного блока длина в заголовке не совпадает с данными.
func sampleBackup(ntp, lan string) []byte {
	return []byte("$$$Version=1$\n$$$CheckSumKeyIndex=1$\n\n" +
		"[$$$/conf/backup_cfg_list-AMI.ini]\n$$$DataLength=12$\n\n[KVM]\nselect=1\n\n" +
		"[$$$/conf/BMC1/UserEncPswd.ini]\n$$$IsEncrypted=1$\n$$$DecryptKeyIndex=0$\n$$$DataLength=3$\nQUJDREVGR0g=\n" +
		"[$$$/conf/BMC1/lancfg0.ini]\n$$$DataLength=20$\n[LAN]\nIPAddr=" + lan + "\n\n\n" +
		"[$$$/conf/ntp.stat]\n$$$DataLength=4$\n" + ntp + "\n" +
		"f9222b88865dfaf3046b7ff2a1ead23ec70d7506")
}

func TestParseBackup(t *testing.T) {
	b, err := ParseBackup(sampleBackup("ok", "192.0.2.107"))
	if err != nil {
		t.Fatal(err)
	}
	if b.Version != "1" || len(b.Files) != 4 {
		t.Fatalf("версия %q, файлов %d", b.Version, len(b.Files))
	}
	if f := b.Files[1]; f.Name != "/conf/BMC1/UserEncPswd.ini" || !f.Encrypted || f.Size != len("QUJDREVGR0g=") {
		t.Fatalf("зашифрованный блок: %+v", f)
	}
	if f := b.Files[2]; f.Section != "Сеть и службы" || strings.Contains(f.Name, "\n") {
		t.Fatalf("блок сети: %+v", f)
	}
}

func TestBackupFingerprintIgnoresVolatile(t *testing.T) {
	a, _ := ParseBackup(sampleBackup("ok", "192.0.2.107"))
	b, _ := ParseBackup(sampleBackup("synced 3", "192.0.2.107"))
	c, _ := ParseBackup(sampleBackup("ok", "192.0.2.108"))
	if a.Fingerprint != b.Fingerprint {
		t.Fatal("состояние NTP не должно менять отпечаток")
	}
	if a.Fingerprint == c.Fingerprint {
		t.Fatal("смена адреса должна менять отпечаток")
	}
	d := DiffBackups(a, c)
	if len(d) != 1 || d[0].Name != "/conf/BMC1/lancfg0.ini" || d[0].Kind != "changed" {
		t.Fatalf("разница: %+v", d)
	}
	if len(DiffBackups(a, b)) != 0 {
		t.Fatal("копии с разным NTP — без изменений")
	}
}

func TestParseBackupRejects(t *testing.T) {
	good := string(sampleBackup("ok", "1"))
	for name, in := range map[string]string{
		"пусто":      "",
		"не копия":   "<html>login</html>",
		"обрезана":   good[:len(good)-50],
		"без блоков": "$$$Version=1$\n\nf9222b88865dfaf3046b7ff2a1ead23ec70d7506",
	} {
		if _, err := ParseBackup([]byte(in)); err == nil {
			t.Errorf("%s: ждали ошибку", name)
		}
	}
}
