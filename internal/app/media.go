package app

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

// Образы для подключения к серверу как диск. Лежат в папке панели; клиент KVM (JViewer)
// открывает их в своём окне «Virtual Media», папка видна ему как MediaDir.

type MediaFile struct {
	Name     string    `json:"name"`
	Size     int64     `json:"size"`
	Modified time.Time `json:"modified"`
}

type MediaView struct {
	Dir   string      `json:"dir"`
	Files []MediaFile `json:"files"`
}

var mediaName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._ -]{0,120}\.(iso|img|ima)$`)

func (p *Panel) mediaPath(name string) (string, error) {
	if p.opt.MediaDir == "" {
		return "", ErrConflict{"папка образов не задана"}
	}
	if !mediaName.MatchString(strings.ToLower(name)) || strings.Contains(name, "..") {
		return "", ErrInput{"имя образа: латиница, цифры, точка, дефис, пробел; расширение .iso, .img или .ima"}
	}
	return filepath.Join(p.opt.MediaDir, name), nil
}

func (p *Panel) Media() (MediaView, error) {
	v := MediaView{Dir: p.opt.MediaDir, Files: []MediaFile{}}
	ents, err := os.ReadDir(p.opt.MediaDir)
	if errors.Is(err, os.ErrNotExist) {
		return v, nil
	}
	if err != nil {
		return v, err
	}
	for _, e := range ents {
		info, err := e.Info()
		if err != nil || e.IsDir() || strings.HasPrefix(e.Name(), ".") {
			continue
		}
		v.Files = append(v.Files, MediaFile{Name: e.Name(), Size: info.Size(), Modified: info.ModTime()})
	}
	sort.Slice(v.Files, func(i, j int) bool { return v.Files[i].Name < v.Files[j].Name })
	return v, nil
}

// UploadMedia пишет образ во временный файл и переименовывает только целиком принятый.
func (p *Panel) UploadMedia(user, name string, r io.Reader) error {
	dst, err := p.mediaPath(name)
	if err != nil {
		return err
	}
	return p.audit(user, "media.upload", map[string]string{"name": name}, func() error {
		if err := os.MkdirAll(p.opt.MediaDir, 0o700); err != nil {
			return err
		}
		f, err := os.CreateTemp(p.opt.MediaDir, ".upload-*")
		if err != nil {
			return err
		}
		defer os.Remove(f.Name())
		if _, err := io.Copy(f, r); err != nil {
			f.Close()
			return fmt.Errorf("загрузка оборвалась: %w", err)
		}
		if err := f.Close(); err != nil {
			return err
		}
		return os.Rename(f.Name(), dst)
	})
}

func (p *Panel) DeleteMedia(user, name string) error {
	path, err := p.mediaPath(name)
	if err != nil {
		return err
	}
	return p.audit(user, "media.delete", map[string]string{"name": name}, func() error {
		err := os.Remove(path)
		if errors.Is(err, os.ErrNotExist) {
			return ErrInput{"такого образа нет"}
		}
		return err
	})
}
