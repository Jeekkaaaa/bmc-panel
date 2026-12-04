package ipmitool

// Client — часть bmc.Client, которую закрывает IPMI. Состав железа, службы и NTP
// отдаёт веб-API (пакет web), их собирает вместе пакет bmc/megarac.
type Client struct {
	r          *Runner
	LanChannel int
}

func New(r *Runner, lanChannel int) *Client {
	return &Client{r: r, LanChannel: lanChannel}
}
