// Package update — новые выпуски панели: где взять, новее ли, как скачать и проверить.
package update

import (
	"archive/tar"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// Asset — архив выпуска для Linux x86_64; рядом лежит его сумма SHA-256.
const Asset = "bmc-panel-linux-amd64.tar.gz"

// MaxSize — больше выпуск панели не бывает (сейчас около 11 МБ).
const MaxSize = 64 << 20

type Release struct {
	Version   string    `json:"version"`
	Notes     string    `json:"notes"`
	Published time.Time `json:"published"`
	URL       string    `json:"url"` // страница выпуска
	assetURL  string
	sumURL    string
}

// Source — откуда брать выпуски. API — адрес репозитория в API GitHub
// (https://api.github.com/repos/owner/bmc-panel) или проекта GitLab
// (https://gitlab.example.com/api/v4/projects/root%2Fbmc-panel).
type Source struct {
	API    string
	Client *http.Client
}

func (s Source) client() *http.Client {
	if s.Client != nil {
		return s.Client
	}
	// Общего тайм-аута нет: срок задаёт ctx вызывающего (проверка — 30 с, установка — 10 минут).
	// Архив около 13 МБ, а GitHub из некоторых сетей отдаёт 150–200 КБ/с: две минуты на него мало.
	t := http.DefaultTransport.(*http.Transport).Clone()
	t.ResponseHeaderTimeout = 30 * time.Second
	return &http.Client{Transport: t}
}

func (s Source) get(ctx context.Context, url string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "bmc-panel-updater")
	if s.github() && strings.HasPrefix(url, s.API) {
		req.Header.Set("Accept", "application/vnd.github+json")
	}
	resp, err := s.client().Do(req)
	if err != nil {
		return nil, fmt.Errorf("нет связи с сервером выпусков: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		resp.Body.Close()
		return nil, fmt.Errorf("сервер выпусков ответил %d", resp.StatusCode)
	}
	return resp, nil
}

// github — API GitHub; у GitLab в адресе всегда /api/v4/.
func (s Source) github() bool { return !strings.Contains(s.API, "/api/v4/") }

// Latest — последний выпуск с архивом для Linux и суммой SHA-256.
func (s Source) Latest(ctx context.Context) (Release, error) {
	resp, err := s.get(ctx, strings.TrimRight(s.API, "/")+"/releases?per_page=5")
	if err != nil {
		return Release{}, err
	}
	defer resp.Body.Close()
	body := io.LimitReader(resp.Body, 1<<20)
	var list []Release
	if s.github() {
		list, err = decodeGitHub(body)
	} else {
		list, err = decodeGitLab(body)
	}
	if err != nil {
		return Release{}, fmt.Errorf("непонятный ответ сервера выпусков: %w", err)
	}
	for _, rel := range list {
		if parse(rel.Version) != nil && rel.assetURL != "" && rel.sumURL != "" {
			return rel, nil // выпуск без архива или без суммы не ставим
		}
	}
	return Release{}, fmt.Errorf("выпусков с архивом для Linux нет")
}

func (r *Release) asset(name, url string) {
	switch name {
	case Asset:
		r.assetURL = url
	case Asset + ".sha256":
		r.sumURL = url
	}
}

func decodeGitLab(body io.Reader) ([]Release, error) {
	var list []struct {
		Tag      string    `json:"tag_name"`
		Desc     string    `json:"description"`
		Released time.Time `json:"released_at"`
		Upcoming bool      `json:"upcoming_release"`
		Links    struct {
			Self string `json:"self"`
		} `json:"_links"`
		Assets struct {
			Links []struct {
				Name string `json:"name"`
				URL  string `json:"url"`
			} `json:"links"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(body).Decode(&list); err != nil {
		return nil, err
	}
	out := []Release{}
	for _, r := range list {
		if r.Upcoming {
			continue
		}
		rel := Release{Version: r.Tag, Notes: strings.TrimSpace(r.Desc), Published: r.Released, URL: r.Links.Self}
		for _, l := range r.Assets.Links {
			rel.asset(l.Name, l.URL)
		}
		out = append(out, rel)
	}
	return out, nil
}

func decodeGitHub(body io.Reader) ([]Release, error) {
	var list []struct {
		Tag        string    `json:"tag_name"`
		Body       string    `json:"body"`
		Published  time.Time `json:"published_at"`
		Draft      bool      `json:"draft"`
		Prerelease bool      `json:"prerelease"`
		HTML       string    `json:"html_url"`
		Assets     []struct {
			Name string `json:"name"`
			URL  string `json:"browser_download_url"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(body).Decode(&list); err != nil {
		return nil, err
	}
	out := []Release{}
	for _, r := range list {
		if r.Draft || r.Prerelease {
			continue
		}
		rel := Release{Version: r.Tag, Notes: strings.TrimSpace(r.Body), Published: r.Published, URL: r.HTML}
		for _, a := range r.Assets {
			rel.asset(a.Name, a.URL)
		}
		out = append(out, rel)
	}
	return out, nil
}

// parse — «v1.2.3» → [1 2 3]; иное — nil.
func parse(v string) []int {
	p := strings.Split(strings.TrimPrefix(v, "v"), ".")
	if !strings.HasPrefix(v, "v") || len(p) != 3 {
		return nil
	}
	out := make([]int, 3)
	for i, s := range p {
		n, err := strconv.Atoi(s)
		if err != nil || n < 0 {
			return nil
		}
		out[i] = n
	}
	return out
}

// Newer — выпуск latest новее текущей версии. Сборка для разработки («dev») обновлений не получает.
func Newer(latest, current string) bool {
	a, b := parse(latest), parse(current)
	if a == nil || b == nil {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}

// Download скачивает архив выпуска, сверяет сумму и кладёт исполняемый файл в dir под именем
// .bmc-panel.new. Возвращает путь к нему. progress — сколько скачано из скольких (total может быть 0).
func (s Source) Download(ctx context.Context, rel Release, dir string, progress func(done, total int64)) (string, error) {
	want, err := s.sum(ctx, rel.sumURL)
	if err != nil {
		return "", err
	}
	resp, err := s.get(ctx, rel.assetURL)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.ContentLength > MaxSize {
		return "", fmt.Errorf("архив выпуска больше %d МБ", MaxSize>>20)
	}
	tmp, err := os.CreateTemp(dir, ".bmc-panel-*.tar.gz")
	if err != nil {
		return "", fmt.Errorf("нет места для обновления: %w", err)
	}
	defer os.Remove(tmp.Name())
	defer tmp.Close()
	h := sha256.New()
	pr := &countReader{r: io.LimitReader(resp.Body, MaxSize+1), total: resp.ContentLength, fn: progress}
	n, err := io.Copy(io.MultiWriter(tmp, h), pr)
	if err != nil {
		return "", fmt.Errorf("архив не скачался: %w", err)
	}
	if n > MaxSize {
		return "", fmt.Errorf("архив выпуска больше %d МБ", MaxSize>>20)
	}
	if got := hex.EncodeToString(h.Sum(nil)); got != want {
		return "", fmt.Errorf("сумма архива не совпала: скачалось не то или с ошибками")
	}
	if _, err := tmp.Seek(0, io.SeekStart); err != nil {
		return "", err
	}
	return extract(tmp, filepath.Join(dir, ".bmc-panel.new"))
}

func (s Source) sum(ctx context.Context, url string) (string, error) {
	resp, err := s.get(ctx, url)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	f := strings.Fields(string(b))
	if len(f) == 0 || len(f[0]) != 64 {
		return "", fmt.Errorf("в выпуске нет суммы SHA-256")
	}
	return strings.ToLower(f[0]), nil
}

// extract достаёт bmc-panel/bmc-panel из архива в dst.
func extract(r io.Reader, dst string) (string, error) {
	gz, err := gzip.NewReader(r)
	if err != nil {
		return "", fmt.Errorf("архив повреждён: %w", err)
	}
	tr := tar.NewReader(gz)
	for {
		h, err := tr.Next()
		if err == io.EOF {
			return "", fmt.Errorf("в архиве нет bmc-panel")
		}
		if err != nil {
			return "", fmt.Errorf("архив повреждён: %w", err)
		}
		if h.Typeflag != tar.TypeReg || h.Name != "bmc-panel/bmc-panel" {
			continue
		}
		f, err := os.OpenFile(dst, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
		if err != nil {
			return "", err
		}
		if _, err := io.Copy(f, io.LimitReader(tr, MaxSize)); err != nil {
			f.Close()
			os.Remove(dst)
			return "", err
		}
		if err := f.Close(); err != nil {
			os.Remove(dst)
			return "", err
		}
		return dst, nil
	}
}

type countReader struct {
	r           io.Reader
	done, total int64
	fn          func(done, total int64)
}

func (c *countReader) Read(p []byte) (int, error) {
	n, err := c.r.Read(p)
	c.done += int64(n)
	if c.fn != nil {
		c.fn(c.done, c.total)
	}
	return n, err
}
