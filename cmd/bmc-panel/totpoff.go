package main

import (
	"fmt"
	"os"
	"time"

	"bmc-panel/internal/app"
	"bmc-panel/internal/platform/store"
)

// totpOff выключает одноразовые коды, включённые в панели: на случай потерянного телефона.
// Запускается на машине панели от root; папка данных — DATA_DIR, иначе /var/lib/bmc-panel, иначе ./data.
func totpOff() error {
	dir := os.Getenv("DATA_DIR")
	if dir == "" {
		dir = "./data"
		if _, err := os.Stat("/var/lib/bmc-panel/panel.db"); err == nil {
			dir = "/var/lib/bmc-panel"
		}
	}
	if _, err := os.Stat(dir + "/panel.db"); err != nil {
		return fmt.Errorf("нет базы панели в %s: укажите папку в DATA_DIR", dir)
	}
	st, err := store.Open(dir)
	if err != nil {
		return err
	}
	defer st.Close()
	if v, _ := st.Get(app.KVPanelTOTP); v == "" {
		fmt.Println("одноразовые коды в панели не включены")
		if os.Getenv("PANEL_TOTP_SECRET") != "" {
			fmt.Println("PANEL_TOTP_SECRET задан в окружении: уберите его из /etc/bmc-panel.env")
		}
		return nil
	}
	if err := st.Delete(app.KVPanelTOTP); err != nil {
		return err
	}
	_ = st.AddAudit(store.AuditEntry{Time: time.Now(), User: "root", Action: "account.totp.off", Params: `{"via":"cli"}`, OK: true})
	fmt.Println("одноразовые коды выключены: входите по паролю")
	return nil
}
