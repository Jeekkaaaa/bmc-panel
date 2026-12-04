// Package fake — заглушка BMC для разработки и проверки опасных действий.
// Ведёт себя как сервер RD450x: датчики плавают, питание переключается, журнал пополняется.
package fake

import (
	"sync"
	"time"

	"bmc-panel/internal/bmc"
)

type Client struct {
	mu       sync.Mutex
	start    time.Time
	chassis  bmc.Chassis
	boot     bmc.BootConfig
	lan      bmc.LanConfig
	ntp      bmc.NTP
	users    []bmc.User
	services []bmc.Service
	events   []bmc.Event
	thresh   map[string]bmc.Thresholds
	nextID   int
	share    bmc.MediaShare
	slots    []bmc.MediaSlot
	// Delay имитирует медленный BMC.
	Delay time.Duration
}

var _ bmc.Client = (*Client)(nil)

func New() *Client {
	c := &Client{
		start:   time.Now(),
		chassis: bmc.Chassis{PowerOn: true, Policy: "always-on", LastEvent: "command", FanFault: true, PowerOnHours: 56716},
		boot:    bmc.BootConfig{Device: bmc.BootNone},
		lan:     bmc.LanConfig{Channel: 4, Source: "dhcp", IP: "192.0.2.107", Mask: "255.255.255.0", Gateway: "192.0.2.1", MAC: "00:00:5E:00:53:01"},
		ntp:     bmc.NTP{Enabled: true, Server1: "192.168.0.1", Server2: "192.168.0.1"},
		thresh:  map[string]bmc.Thresholds{},
		Delay:   150 * time.Millisecond,
	}
	c.users = defaultUsers()
	c.services = defaultServices()
	c.events = defaultEvents()
	c.nextID = 0x720
	return c
}

func (c *Client) wait() { time.Sleep(c.Delay) }

func (c *Client) addEvent(sensor, msg string, asserted bool) {
	c.nextID++
	dir := "Deasserted"
	if asserted {
		dir = "Asserted"
	}
	c.events = append(c.events, bmc.Event{ID: c.nextID, Time: time.Now().UTC().Truncate(time.Second),
		Sensor: sensor, Message: msg, Asserted: asserted, Raw: sensor + " | " + msg + " | " + dir})
}
