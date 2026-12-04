package ipmitool

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"bmc-panel/internal/bmc"
)

// parseAccess разбирает `channel getaccess <канал>`: блоки «User ID … Enable Status».
func parseAccess(out string) []bmc.User {
	var list []bmc.User
	for _, block := range strings.Split(out, "\n\n") {
		kv := keyValues(block)
		id, err := strconv.Atoi(kv["User ID"])
		if err != nil {
			continue
		}
		list = append(list, bmc.User{
			ID: id, Name: kv["User Name"], Enabled: kv["Enable Status"] == "enabled",
			IPMI: kv["IPMI Messaging"] == "enabled", Privilege: strings.ToLower(kv["Privilege Level"]),
		})
	}
	return list
}

func (c *Client) Users(ctx context.Context) ([]bmc.User, error) {
	out, err := c.r.Run(ctx, "channel", "getaccess", "1")
	if err != nil {
		return nil, err
	}
	return parseAccess(out), nil
}

var privLevels = map[string]string{"callback": "1", "user": "2", "operator": "3", "administrator": "4", "no access": "15"}

var userName = regexp.MustCompile(`^[A-Za-z0-9._-]{1,16}$`)

// userCommands — команды для изменения учётки. Права ставятся на оба LAN-канала.
func userCommands(id int, c bmc.UserChange, channels []int) ([][]string, error) {
	ids := strconv.Itoa(id)
	var cmds [][]string
	if c.Name != nil {
		if !userName.MatchString(*c.Name) {
			return nil, fmt.Errorf("имя: 1–16 латинских букв, цифр, точек, дефисов")
		}
		cmds = append(cmds, []string{"user", "set", "name", ids, *c.Name})
	}
	if c.Password != nil {
		if len(*c.Password) == 0 || len(*c.Password) > 16 {
			return nil, fmt.Errorf("пароль: от 1 до 16 символов")
		}
		cmds = append(cmds, []string{"user", "set", "password", ids, *c.Password, "16"})
	}
	if c.Privilege != nil {
		lvl, ok := privLevels[*c.Privilege]
		if !ok {
			return nil, fmt.Errorf("неизвестные права %q", *c.Privilege)
		}
		for _, ch := range channels {
			cmds = append(cmds, []string{"user", "priv", ids, lvl, strconv.Itoa(ch)})
		}
	}
	if c.Enabled != nil {
		verb := "disable"
		if *c.Enabled {
			verb = "enable"
		}
		cmds = append(cmds, []string{"user", verb, ids})
	}
	return cmds, nil
}

func (c *Client) SetUser(ctx context.Context, id int, ch bmc.UserChange) error {
	cmds, err := userCommands(id, ch, []int{1, c.LanChannel})
	if err != nil {
		return err
	}
	for _, args := range cmds {
		if _, err := c.r.Run(ctx, args...); err != nil {
			return err
		}
	}
	return nil
}
