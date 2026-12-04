package update

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestNewer(t *testing.T) {
	cases := []struct {
		latest, current string
		want            bool
	}{
		{"v0.2.0", "v0.1.0", true},
		{"v0.10.0", "v0.9.9", true},
		{"v1.0.0", "v1.0.0", false},
		{"v0.1.0", "v0.2.0", false},
		{"v0.2.0", "dev", false},
		{"latest", "v0.1.0", false},
	}
	for _, c := range cases {
		if got := Newer(c.latest, c.current); got != c.want {
			t.Errorf("Newer(%s, %s) = %v", c.latest, c.current, got)
		}
	}
}

func tarball(t *testing.T, body string) []byte {
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	for _, f := range []struct{ name, data string }{{"bmc-panel/install.sh", "#!/bin/sh"}, {"bmc-panel/bmc-panel", body}} {
		_ = tw.WriteHeader(&tar.Header{Name: f.name, Mode: 0o755, Size: int64(len(f.data)), Typeflag: tar.TypeReg})
		_, _ = tw.Write([]byte(f.data))
	}
	tw.Close()
	gz.Close()
	return buf.Bytes()
}

func TestLatestAndDownload(t *testing.T) {
	arc := tarball(t, "новая панель")
	sum := sha256.Sum256(arc)
	badSum := false
	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/releases":
			fmt.Fprintf(w, `[{"tag_name":"v0.3.0","upcoming_release":true},
			  {"tag_name":"v0.2.0","description":"Что нового","released_at":"2026-12-05T10:00:00Z","_links":{"self":"%[1]s/r"},
			   "assets":{"links":[{"name":"%[2]s","url":"%[1]s/a"},{"name":"%[2]s.sha256","url":"%[1]s/s"}]}}]`, srv.URL, Asset)
		case "/a":
			_, _ = w.Write(arc)
		case "/s":
			if badSum {
				fmt.Fprint(w, "0000000000000000000000000000000000000000000000000000000000000000  x")
				return
			}
			fmt.Fprintf(w, "%s  %s\n", hex.EncodeToString(sum[:]), Asset)
		}
	}))
	defer srv.Close()
	s := Source{API: srv.URL}
	rel, err := s.Latest(context.Background())
	if err != nil || rel.Version != "v0.2.0" || rel.Notes != "Что нового" {
		t.Fatalf("Latest: %+v %v", rel, err)
	}
	dir := t.TempDir()
	var last int64
	p, err := s.Download(context.Background(), rel, dir, func(d, _ int64) { last = d })
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(p); string(b) != "новая панель" || last != int64(len(arc)) || filepath.Dir(p) != dir {
		t.Fatalf("распаковано не то: %q, прогресс %d", b, last)
	}
	badSum = true
	if _, err := s.Download(context.Background(), rel, dir, nil); err == nil {
		t.Fatal("архив с чужой суммой ставить нельзя")
	}
}
