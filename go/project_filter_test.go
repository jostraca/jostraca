package jostraca

import (
	"reflect"
	"sort"
	"strings"
	"testing"
)

// Cmp.Project.Filter is asked about each component a Project is about to
// define directly. One it answers false for is never defined: no node, no
// output, and its body does not run. TS twins in the `project-filter`
// block of ts/test/generate.test.ts.

func projectFilterGen(t *testing.T, global FilterFunc, call Options, root func(*J)) []string {
	t.Helper()
	opts := []Option{WithMem(), WithFolder("/out"),
		WithVol(map[string][]byte{"/src/c.txt": []byte("C")}),
		WithNow(func() int64 { return 1735689600000 })}
	if global != nil {
		opts = append(opts, func(o *Options) { o.Cmp.Project.Filter = global })
	}
	res, err := New(opts...).Generate(call, root)
	if err != nil {
		t.Fatal(err)
	}
	var files []string
	for k := range res.Vol() {
		if strings.HasPrefix(k, "/out/") && !strings.Contains(k, "/.jostraca/") {
			files = append(files, k)
		}
	}
	sort.Strings(files)
	return files
}

func callFilter(f FilterFunc) Options {
	return Options{Cmp: CmpOptions{Project: ProjectCmpOptions{Filter: f}}}
}

func TestProjectFilterRefusedChildIsNeverDefined(t *testing.T) {
	var ran []string
	var project *Node
	files := projectFilterGen(t, nil, callFilter(func(_, name string) bool { return name != "b" }),
		func(j *J) {
			j.Project(ProjectProps{Folder: "p"}, func(j *J) {
				project = j.cur
				j.Folder("a", func(j *J) {
					ran = append(ran, "a")
					j.File("x.txt", func(j *J) { j.Content("A") })
				})
				j.Folder("b", func(j *J) {
					ran = append(ran, "b")
					j.File("x.txt", func(j *J) { j.Content("B") })
				})
			})
		})
	expectFiles(t, ran, []string{"a"})
	expectFiles(t, files, []string{"/out/p/a/x.txt"})
	var names []string
	for _, n := range project.Children {
		names = append(names, n.Name)
	}
	expectFiles(t, names, []string{"a"})
}

func TestProjectFilterAsksDirectChildrenOnly(t *testing.T) {
	var asked []string
	projectFilterGen(t, nil, callFilter(func(kind, name string) bool {
		asked = append(asked, kind+":"+name)
		return true
	}), func(j *J) {
		j.File("top.txt", func(j *J) { j.Content("T") })
		j.Project(ProjectProps{}, func(j *J) {
			j.Folder("a", func(j *J) { j.File("x.txt", func(j *J) { j.Content("X") }) })
			j.File("y.txt", func(j *J) { j.Content("Y") })
		})
	})
	expectFiles(t, asked, []string{"folder:a", "file:y.txt"})
}

// Go's form of TS's call: the kind and the name, where a Cmp passes the
// name it was given.
func TestProjectFilterIsToldKindAndName(t *testing.T) {
	var asked []string
	files := projectFilterGen(t, nil, callFilter(func(kind, name string) bool {
		asked = append(asked, kind+":"+name)
		return true
	}), func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.File("a.txt", func(j *J) { j.Content("A") })
			j.Cmp("Target", func(j *J) { j.File("go.txt", func(j *J) { j.Content("go") }) })
			j.CopyFiles(CopyFilesProps{From: "/src/c.txt", To: "c.txt"})
			j.LineP(ContentProps{Src: "x", Name: "line"})
			j.ListItems([]any{1}, func(j *J, _ ListItemProps) {})
		})
	})
	expectFiles(t, asked, []string{
		"file:a.txt", "none:Target", "copy:c.txt", "content:line", "none:"})
	expectFiles(t, files, []string{"/out/a.txt", "/out/c.txt", "/out/go.txt"})
}

// A refused child is never checked either, since TS's cmp() asks the
// filter before the component body validates its props: a refused Inject
// with half a marker pair, or a refused Fragment or CopyFiles with no
// source, cannot fail the run. And each child is asked about once.
func TestProjectFilterRefusedChildIsNotChecked(t *testing.T) {
	asked := map[string]int{}
	mem := NewMemFS()
	_ = mem.WriteFile("/out/ok.txt", []byte("a\n#--START--#\nold\n#--END--#\nz\n"))
	_, err := New(WithFS(mem), WithFolder("/out"),
		WithNow(func() int64 { return 1735689600000 })).Generate(
		callFilter(func(kind, name string) bool {
			asked[kind+":"+name]++
			return kind == "file" || name == "ok.txt"
		}), func(j *J) {
			j.Project(ProjectProps{}, func(j *J) {
				j.InjectP(InjectProps{Name: "bad.txt", Markers: [2]string{"x", ""}}, nil)
				j.Fragment(FragmentProps{From: "/nope.txt"}, nil)
				j.CopyFiles(CopyFilesProps{From: "/nope.txt", To: "c.txt"})
				j.Inject("ok.txt", func(j *J) { j.Content("NEW") })
				j.File("a.txt", func(j *J) { j.Content("A") })
			})
		})
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]int{
		"inject:bad.txt": 1, "fragment:": 1, "copy:c.txt": 1, "inject:ok.txt": 1, "file:a.txt": 1}
	if !reflect.DeepEqual(asked, want) {
		t.Errorf("asked %v\nwant  %v", asked, want)
	}
	if got, _ := mem.ReadFile("/out/ok.txt"); string(got) != "a\n#--START--#\nNEW\n#--END--#\nz\n" {
		t.Errorf("ok.txt: %q", got)
	}
}

func TestProjectFilterEveryProjectAsks(t *testing.T) {
	var asked []string
	files := projectFilterGen(t, nil, callFilter(func(kind, name string) bool {
		asked = append(asked, kind+":"+name)
		return name != "skip.txt"
	}), func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.Project(ProjectProps{Name: "inner", Folder: "inner"}, func(j *J) {
				j.File("keep.txt", func(j *J) { j.Content("K") })
				j.File("skip.txt", func(j *J) { j.Content("S") })
			})
			j.File("skip.txt", func(j *J) { j.Content("S") })
		})
	})
	expectFiles(t, asked, []string{
		"project:inner", "file:keep.txt", "file:skip.txt", "file:skip.txt"})
	expectFiles(t, files, []string{"/out/inner/keep.txt"})
}

func TestProjectFilterPerCallReplacesGlobal(t *testing.T) {
	root := func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.File("a.txt", func(j *J) { j.Content("A") })
			j.File("b.txt", func(j *J) { j.Content("B") })
		})
	}
	global := FilterFunc(func(_, name string) bool { return name == "a.txt" })
	call := FilterFunc(func(_, name string) bool { return name == "b.txt" })
	expectFiles(t, projectFilterGen(t, nil, Options{}, root),
		[]string{"/out/a.txt", "/out/b.txt"})
	expectFiles(t, projectFilterGen(t, global, Options{}, root), []string{"/out/a.txt"})
	expectFiles(t, projectFilterGen(t, global, callFilter(call), root), []string{"/out/b.txt"})
}

func TestProjectFilterTree(t *testing.T) {
	root, err := CmpTree(map[string]any{
		"cmp": "Project", "props": map[string]any{}, "children": []any{
			map[string]any{"cmp": "Folder", "props": map[string]any{"name": "a"},
				"children": []any{map[string]any{"cmp": "File", "props": map[string]any{"name": "x.txt"}}}},
			map[string]any{"cmp": "Folder", "props": map[string]any{"name": "b"},
				"children": []any{map[string]any{"cmp": "File", "props": map[string]any{"name": "x.txt"}}}},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	files := projectFilterGen(t, nil,
		callFilter(func(_, name string) bool { return name != "b" }), root)
	expectFiles(t, files, []string{"/out/a/x.txt"})
}

// The map form takes a FilterFunc, named or not. A JSON value is refused
// by the corpus rows in test/spec/options.tsv; a Go func of another type
// is refused here, in Go's words.
func TestProjectFilterFromMap(t *testing.T) {
	root := func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.File("a.txt", func(j *J) { j.Content("A") })
			j.File("b.txt", func(j *J) { j.Content("B") })
		})
	}
	for _, f := range []any{
		FilterFunc(func(_, name string) bool { return name == "a.txt" }),
		func(_, name string) bool { return name == "a.txt" },
	} {
		o, err := OptionsFromMap(map[string]any{
			"cmp": map[string]any{"Project": map[string]any{"filter": f}},
		})
		if err != nil {
			t.Fatal(err)
		}
		expectFiles(t, projectFilterGen(t, nil, o, root), []string{"/out/a.txt"})
	}

	_, err := OptionsFromMap(map[string]any{
		"cmp": map[string]any{"Project": map[string]any{"filter": func() int64 { return 0 }}},
	})
	want := `Jostraca Options: property "cmp.Project.filter" must be a FilterFunc, got func() int64`
	if err == nil || err.Error() != want {
		t.Errorf("got %v\nwant %s", err, want)
	}
}

// A Fragment's own filter still decides its children inside a Project
// that has one: the two filters belong to two nodes.
func TestProjectFilterLeavesFragmentSlotsAlone(t *testing.T) {
	mem := NewMemFS()
	_ = mem.WriteFile("/tm/f.txt", []byte("<[SLOT:s]>|<[SLOT]>"))
	_, err := New(WithFS(mem), WithFolder("/out"),
		WithNow(func() int64 { return 1735689600000 }),
		func(o *Options) {
			o.Cmp.Project.Filter = func(kind, _ string) bool { return kind == "file" }
		}).Generate(Options{}, func(j *J) {
		j.Project(ProjectProps{}, func(j *J) {
			j.File("a.txt", func(j *J) {
				j.Fragment(FragmentProps{From: "/tm/f.txt"}, func(j *J) {
					j.Slot("s", func(j *J) { j.Content("S") })
					j.Content("D")
				})
			})
		})
	})
	if err != nil {
		t.Fatal(err)
	}
	got, _ := mem.ReadFile("/out/a.txt")
	if !reflect.DeepEqual(string(got), "S|D") {
		t.Errorf("got %q", got)
	}
}
