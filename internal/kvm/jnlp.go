// Package kvm запускает родной Java-клиент KVM от BMC (JViewer) в виртуальном экране
// и отдаёт этот экран по VNC: Xvfb → java → x11vnc. Браузер подключается к VNC через панель (noVNC).
// Сам пакет про BMC не знает: ему дают файл запуска JNLP и способ скачать файлы клиента.
package kvm

import (
	"encoding/xml"
	"fmt"
	"net/url"
	"strings"
)

// Launch — что нужно, чтобы запустить Java-клиент без Java Web Start.
type Launch struct {
	Jars      []string          // полные адреса jar с классами
	Native    []string          // jar с родными библиотеками для Linux x86-64
	MainClass string            // класс, с которого стартует клиент; пусто — из манифеста первого jar
	Args      []string          // аргументы: адрес, порт, одноразовый ключ сессии KVM
	Props     map[string]string // системные свойства из файла (-Dимя=значение)
}

type jnlpDoc struct {
	Codebase  string      `xml:"codebase,attr"`
	Resources []jnlpRes   `xml:"resources"`
	App       jnlpAppDesc `xml:"application-desc"`
}

type jnlpRes struct {
	OS   string `xml:"os,attr"`
	Arch string `xml:"arch,attr"`
	Jars []struct {
		Href string `xml:"href,attr"`
	} `xml:"jar"`
	Native []struct {
		Href string `xml:"href,attr"`
	} `xml:"nativelib"`
	Props []struct {
		Name  string `xml:"name,attr"`
		Value string `xml:"value,attr"`
	} `xml:"property"`
}

type jnlpAppDesc struct {
	MainClass string   `xml:"main-class,attr"`
	Args      []string `xml:"argument"`
}

// ParseJNLP разбирает файл запуска. Берутся общие ресурсы и ресурсы для Linux x86-64.
func ParseJNLP(b []byte) (Launch, error) {
	var d jnlpDoc
	if err := xml.Unmarshal(b, &d); err != nil {
		return Launch{}, fmt.Errorf("файл запуска KVM не разобрать: %w", err)
	}
	base, err := url.Parse(strings.TrimRight(d.Codebase, "/") + "/")
	if err != nil {
		return Launch{}, fmt.Errorf("codebase %q: %w", d.Codebase, err)
	}
	abs := func(href string) (string, error) {
		u, err := base.Parse(strings.TrimSpace(href))
		if err != nil {
			return "", fmt.Errorf("адрес %q: %w", href, err)
		}
		return u.String(), nil
	}
	l := Launch{MainClass: strings.TrimSpace(d.App.MainClass), Props: map[string]string{}}
	for _, a := range d.App.Args {
		l.Args = append(l.Args, strings.TrimSpace(a))
	}
	for _, r := range d.Resources {
		if !forLinux64(r.OS, r.Arch) {
			continue
		}
		for _, j := range r.Jars {
			u, err := abs(j.Href)
			if err != nil {
				return l, err
			}
			l.Jars = appendNew(l.Jars, u)
		}
		for _, n := range r.Native {
			u, err := abs(n.Href)
			if err != nil {
				return l, err
			}
			l.Native = appendNew(l.Native, u)
		}
		for _, p := range r.Props {
			l.Props[p.Name] = p.Value
		}
	}
	if len(l.Jars) == 0 {
		return l, fmt.Errorf("в файле запуска KVM нет jar")
	}
	return l, nil
}

// appendNew: одна и та же библиотека бывает записана и для x86_64, и для amd64.
func appendNew(list []string, s string) []string {
	for _, v := range list {
		if v == s {
			return list
		}
	}
	return append(list, s)
}

func forLinux64(os, arch string) bool {
	if os != "" && !strings.Contains(strings.ToLower(os), "linux") {
		return false
	}
	if arch == "" {
		return true
	}
	for _, a := range strings.Fields(strings.ToLower(arch)) {
		if a == "amd64" || a == "x86_64" || a == "x86-64" {
			return true
		}
	}
	return false
}
