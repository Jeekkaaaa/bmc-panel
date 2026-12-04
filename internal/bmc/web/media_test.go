package web

import "testing"

func TestParseRemoteMedia(t *testing.T) {
	cfg, err := parseRecords(`WEBVAR_JSONVAR_GETMEDIACFG = { WEBVAR_STRUCTNAME_GETMEDIACFG : [ { 'LMEDIAENABLE' : 1701668197,'RMEDIAENABLE' : 1,'IP_ADDR' : '198.51.100.10','SRC_PATH' : '/media','SHR_TYPE' : 1,'UNAME' : 'bmcmedia','PWORD' : 'x','DOMAIN_NAME' : '' },  {} ], HAPI_STATUS:0 };`)
	if err != nil {
		t.Fatal(err)
	}
	s := parseShare(cfg[0])
	if !s.Enabled || s.Type != "cifs" || s.Server != "198.51.100.10" || s.Password != "" {
		t.Fatalf("папка: %+v", s)
	}
	slots, _ := parseRecords(`X = { Y : [ { 'IMAGE_TYPE' : 1,'IMAGE_TYPE_INDEX' : 0,'IMAGE_NAME' : 'debian.iso','IMAGE_REDIRECT' : 1,'SESSION_INDEX' : 0 }, { 'IMAGE_TYPE' : 2,'IMAGE_TYPE_INDEX' : 0,'IMAGE_NAME' : '','IMAGE_REDIRECT' : 0,'SESSION_INDEX' : 255 }, { 'IMAGE_TYPE' : 4,'IMAGE_TYPE_INDEX' : 0,'IMAGE_NAME' : 'x.img','IMAGE_REDIRECT' : 5,'SESSION_INDEX' : 255 }, {} ], HAPI_STATUS:0 };`)
	sl := parseSlots(slots)
	if sl[0].State != "active" || sl[0].Image != "debian.iso" || sl[0].Kind != "cd" || sl[1].State != "idle" || sl[2].State != "error" || sl[2].Code != 5 {
		t.Fatalf("приводы: %+v", sl)
	}
	f := shareForm(s)
	if f.Get("SHR_TYPE") != "1" || f.Get("UNAME") != "bmcmedia" || f.Get("RMEDIAENABLE") != "1" {
		t.Fatalf("форма: %v", f)
	}
	s.Type = "nfs"
	if f := shareForm(s); f.Get("UNAME") != "" || f.Get("SHR_TYPE") != "0" {
		t.Fatalf("NFS без учётки: %v", f)
	}
}
