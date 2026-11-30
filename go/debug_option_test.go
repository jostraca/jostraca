package jostraca

import (
	"testing"
)

// Debug holds TS's `debug` values: false switches callsite recording off,
// true or a non-empty string switches it on, and a per-call value that is
// supplied beats the global one, false included. A recorded callsite here
// is a Cmp's name on its node; TS records a stack trace on every node.
// TS twins in the `debug` block of ts/test/generate.test.ts.

// The callsite a Cmp's node recorded, or "" for none.
func recordedCallsite(t *testing.T, global []Option, call Options) string {
	t.Helper()
	var got string
	opts := append([]Option{WithFS(NewMemFS()), WithFolder("/out"),
		WithNow(func() int64 { return 1735689600000 })}, global...)
	_, err := New(opts...).Generate(call, func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.Cmp("Thing", func(j *J) {
				got, _ = j.cur.Meta["callsite"].(string)
				j.File("a.txt", func(j *J) { j.Content("A") })
			})
		})
	})
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func TestDebugValues(t *testing.T) {
	off := func(o *Options) { o.Debug = false }
	for _, c := range []struct {
		name   string
		global []Option
		call   Options
		want   string
	}{
		// Off where TS's omitted debug is on: see the Go reference.
		{"omitted", nil, Options{}, ""},
		{"false", nil, Options{Debug: false}, ""},
		{"true", nil, Options{Debug: true}, "Thing"},
		{"string", nil, Options{Debug: "trace"}, "Thing"},
		{"global-string", []Option{WithDebug("trace")}, Options{}, "Thing"},
		{"global-false", []Option{off}, Options{}, ""},
		{"call-true-over-global-false", []Option{off}, Options{Debug: true}, "Thing"},
		{"call-false-over-global-string", []Option{WithDebug("trace")}, Options{Debug: false}, ""},
		// "" is the zero value, so not supplied: the global stands.
		{"call-empty-is-unset", []Option{WithDebug("trace")}, Options{Debug: ""}, "Thing"},
	} {
		t.Run(c.name, func(t *testing.T) {
			if got := recordedCallsite(t, c.global, c.call); got != c.want {
				t.Errorf("got %q, want %q", got, c.want)
			}
		})
	}
}

// The map form keeps the value as given, a boolean included. Refusals are
// the `options-debug-*` rows of test/spec/options.tsv.
func TestDebugFromMap(t *testing.T) {
	for _, v := range []any{false, true, "info"} {
		o, err := OptionsFromMap(map[string]any{"debug": v})
		if err != nil {
			t.Fatal(err)
		}
		if o.Debug != v {
			t.Errorf("debug %v decoded as %v", v, o.Debug)
		}
	}
	o, err := OptionsFromMap(map[string]any{"debug": false})
	if err != nil {
		t.Fatal(err)
	}
	if got := recordedCallsite(t, []Option{WithDebug("trace")}, o); got != "" {
		t.Errorf("a decoded false did not switch a global debug off: %q", got)
	}
}
