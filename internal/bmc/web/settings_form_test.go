package web

import (
	"testing"

	"bmc-panel/internal/bmc"
)

func TestServiceForm(t *testing.T) {
	// Запись ssh из getallservicescfg живого BMC и запрос, который на неё шлёт родная страница
	// (перехвачен 04.12.2026, ответ HAPI_STATUS 0).
	raw := map[string]any{"SERVICEID": float64(32), "SERVICENAME": "ssh", "STATE": float64(1), "IFCNAME": "FFFFFFFFFFFFFFFF",
		"NSPORT": float64(na32), "SECPORT": float64(22), "SERVICE_TIMEOUT": float64(600),
		"MAXSESS": float64(255), "CURSESS": float64(128)}
	f := serviceForm(raw, bmc.Service{ID: 32, Enabled: true, Timeout: 600})
	want := map[string]string{"SERVICEBIT": "5", "STATE": "1", "IFCNAME": "FFFFFFFFFFFFFFFF", "NSPORT": "4294967295",
		"SECPORT": "22", "SERVICE_TIMEOUT": "600", "MAXSESS": "255", "CURSESS": "128"}
	for k, v := range want {
		if f.Get(k) != v {
			t.Errorf("%s = %q, ждали %q", k, f.Get(k), v)
		}
	}
}

func TestServiceFormWeb(t *testing.T) {
	raw := map[string]any{"SERVICEID": float64(1), "SERVICENAME": "web", "STATE": float64(1), "IFCNAME": "both",
		"NSPORT": float64(80), "SECPORT": float64(443), "SERVICE_TIMEOUT": float64(1800),
		"MAXSESS": float64(148), "CURSESS": float64(130)}
	f := serviceForm(raw, bmc.Service{ID: 1, Enabled: true, Timeout: 3600})
	if f.Get("SERVICEBIT") != "0" || f.Get("MAXSESS") != "20" || f.Get("CURSESS") != "130" || f.Get("SERVICE_TIMEOUT") != "3600" {
		t.Errorf("web: %v", f)
	}
}
