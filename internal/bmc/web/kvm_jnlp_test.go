package web

import "testing"

func TestValidJNLP(t *testing.T) {
	cases := map[string]bool{
		`<jnlp spec="1.0+"><resources><jar href="release/JViewer.jar"/></resources></jnlp>`: true,
		`<jnlp spec="1.0+"><resources></resources></jnlp>`:                                  false,
		`<html><body>login</body></html>`:                                                   false,
	}
	for in, want := range cases {
		if got := validJNLP([]byte(in)); got != want {
			t.Errorf("validJNLP(%q) = %v, хотели %v", in, got, want)
		}
	}
}
