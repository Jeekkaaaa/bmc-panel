package fake

import (
	"bytes"
	"context"
	"crypto/sha1" //nolint:gosec // так считает контрольную сумму сама прошивка, здесь только формат
	"encoding/hex"
	"fmt"
	"strings"
)

// ConfigBackup собирает копию в формате MegaRAC из текущего состояния заглушки:
// смена сети, NTP или учёток в панели видна как изменение в следующей копии.
func (c *Client) ConfigBackup(ctx context.Context) ([]byte, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	var users []string
	for _, u := range c.users {
		users = append(users, fmt.Sprintf("User%d=%s,%v", u.ID, u.Name, u.Enabled))
	}
	var svc []string
	for _, s := range c.services {
		svc = append(svc, fmt.Sprintf("%s=%v", s.Name, s.Enabled))
	}
	files := [][2]string{
		{"/conf/backup_cfg_list-AMI.ini", "[KVM]\nselect=1\n[NETWORK]\nselect=1\n"},
		{"/conf/vmedia.conf", "[vmedia]\ncdrom_mode=0\n"},
		{"/conf/dns.conf", "[dns]\nhostname=AB12CD34\n"},
		{"/conf/BMC1/lancfg0.ini", fmt.Sprintf("[LAN]\nIPSource=%s\nIPAddr=%s\nSubnet=%s\nGateway=%s\n", c.lan.Source, c.lan.IP, c.lan.Mask, c.lan.Gateway)},
		{"/conf/BMC1/UserConfig.ini", strings.Join(users, "\n") + "\n"},
		{"/conf/BMC1/pefcfg.ini", "[PEF]\nControl=0\n"},
		{"/conf/BMC1/smtpcfg0.ini", "[SMTP]\nServer=\n"},
		{"/conf/ncml.conf", strings.Join(svc, "\n") + "\n"},
		{"/conf/ntp.conf", fmt.Sprintf("server %s\nserver %s\n", c.ntp.Server1, c.ntp.Server2)},
		{"/conf/ntp.stat", fmt.Sprintf("synced %d\n", c.nextID)},
	}
	var b bytes.Buffer
	b.WriteString("$$$Version=1$\n$$$CheckSumKeyIndex=1$\n\n")
	for _, f := range files {
		fmt.Fprintf(&b, "[$$$%s]\n$$$DataLength=%d$\n\n%s\n", f[0], len(f[1]), f[1])
	}
	b.WriteString("[$$$/conf/BMC1/UserEncPswd.ini]\n$$$IsEncrypted=1$\n$$$DecryptKeyIndex=0$\n$$$DataLength=16$\nZmFrZS1lbmNyeXB0ZWQ=\n")
	sum := sha1.Sum(b.Bytes()) //nolint:gosec // см. импорт
	b.WriteString(hex.EncodeToString(sum[:]))
	return b.Bytes(), nil
}

// ConfigRestore у заглушки только проверяет файл: настоящий BMC после восстановления перезапускается.
func (c *Client) ConfigRestore(ctx context.Context, data []byte) error {
	c.wait()
	if !bytes.HasPrefix(data, []byte("$$$Version=")) {
		return fmt.Errorf("BMC ответил кодом 0x01")
	}
	return nil
}
