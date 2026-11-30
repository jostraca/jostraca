/* Copyright (c) 2026 Richard Rodger, MIT License */

// generate() itself: when it refuses, what it reports, and to whom.
//
// Each case here has a Go twin, named in the comment above it, and each
// began as a measured difference between the two ports.

import { test, describe } from 'node:test'
import * as Assert from 'node:assert'
import * as Fs from 'node:fs'
import * as Os from 'node:os'
import * as Path from 'node:path'

import { memfs } from '../dist/util/memfs'
import { getdlog } from '../dist/util/basic'

import {
  Jostraca,
  Project,
  Folder,
  File,
  Content,
  Fragment,
  CopyFiles,
  Inject,
  Copy,
  Line,
  Slot,
  cmp,
  cmpTree,
} from '../'


const START_TIME = 1735689600000


const tmpdir = () => Fs.mkdtempSync(Path.join(Os.tmpdir(), 'jostraca-generate-'))


describe('generate', () => {

  // A Fragment or CopyFiles `from` that does not exist is refused in the
  // DEFINE phase, against the filesystem the run will use, whether that
  // filesystem was supplied or defaulted. Nothing is written: no earlier
  // sibling file, no folder, no .jostraca baseline.
  //
  // A REAL FILESYSTEM with no `fs` option, because the default is the
  // point. Go twins: TestFragmentMissingFromDefaultFSWritesNothing and
  // TestCopyMissingFromDefaultFSWritesNothing.
  describe('define-time-from', () => {

    const refused = async (body: () => void) => {
      const dir = tmpdir()
      const out = Path.join(dir, 'out')
      try {
        await Assert.rejects(Jostraca({ now: () => START_TIME })
          .generate({ folder: out }, () => Project({}, () => {
            File({ name: 'ok.txt' }, () => Content('OK'))
            body()
          })))
        Assert.equal(Fs.existsSync(out), false,
          'the output folder was created before the refusal')
      }
      finally {
        Fs.rmSync(dir, { recursive: true, force: true })
      }
    }

    test('fragment-missing-from-writes-nothing', async () => {
      await refused(() => File({ name: 'b.txt' }, () => Fragment({ from: 'nope.txt' })))
    })

    test('copy-missing-from-writes-nothing', async () => {
      await refused(() => CopyFiles({ from: '/nonexistent-jostraca-define-time/x.txt' }))
    })

  })


  // The provider is chosen per call: the per-call fs, else the in-memory
  // fs when mem is on for this call, else the global fs, else node:fs.
  // vol() and fs() are present exactly when mem is on. Go twins in
  // go/mem_test.go.
  describe('provider-resolution', () => {

    const root = () => Project({}, () => File({ name: 'a.txt' }, () => Content('A')))

    // An explicit per-call `mem: false` used to write into the instance's
    // hidden global volume, which neither the disk nor vol() could reach.
    test('per-call-mem-false-writes-to-disk', async () => {
      const dir = tmpdir()
      try {
        const res: any = await Jostraca({ mem: true, now: () => START_TIME })
          .generate({ folder: dir, mem: false }, root)
        Assert.equal(Fs.readFileSync(Path.join(dir, 'a.txt'), 'utf8'), 'A')
        Assert.equal(res.vol, undefined)
        Assert.equal(res.fs, undefined)
      }
      finally {
        Fs.rmSync(dir, { recursive: true, force: true })
      }
    })

    test('global-mem-beats-global-fs', async () => {
      const own = memfs({})
      const res: any = await Jostraca({ mem: true, fs: () => own.fs, now: () => START_TIME })
        .generate({ folder: '/out' }, root)
      Assert.deepEqual(own.vol.toJSON(), {})
      Assert.equal(res.vol().toJSON()['/out/a.txt'], 'A')
      Assert.notEqual(res.fs(), own.fs)
    })

    // The instance volume is built from `mem` alone, whatever `fs` says, so
    // calls share it: a fresh volume per call would lose the first output.
    test('global-mem-beside-global-fs-is-shared-across-calls', async () => {
      const own = memfs({})
      const j = Jostraca({ mem: true, fs: () => own.fs, folder: '/out', now: () => START_TIME })
      const one: any = await j.generate({}, root)
      const two: any = await j.generate({}, () =>
        Project({}, () => File({ name: 'b.txt' }, () => Content('B'))))
      const vol = two.vol().toJSON()
      Assert.equal(vol['/out/a.txt'], 'A')
      Assert.equal(vol['/out/b.txt'], 'B')
      Assert.equal(two.fs(), one.fs())
      Assert.deepEqual(own.vol.toJSON(), {})
    })

    test('per-call-fs-beats-global-mem', async () => {
      const own = memfs({})
      const res: any = await Jostraca({ mem: true, now: () => START_TIME })
        .generate({ folder: '/out', fs: () => own.fs }, root)
      Assert.equal(own.vol.toJSON()['/out/a.txt'], 'A')
      Assert.equal(res.fs(), own.fs)
      Assert.deepEqual(res.vol().toJSON(), {})
    })

    test('a-supplied-provider-gets-no-accessors', async () => {
      const own = memfs({})
      const res: any = await Jostraca({ fs: () => own.fs, now: () => START_TIME })
        .generate({ folder: '/out' }, root)
      Assert.equal(own.vol.toJSON()['/out/a.txt'], 'A')
      Assert.equal(res.vol, undefined)
      Assert.equal(res.fs, undefined)
    })

    // Every files category is always a list, including on a run that
    // builds nothing.
    test('files-lists-are-always-lists', async () => {
      const EMPTY = {
        preserved: [], written: [], presented: [], diffed: [],
        merged: [], conflicted: [], unchanged: [], unmerged: [],
      }
      const j = Jostraca({ mem: true, folder: '/out', now: () => START_TIME })
      Assert.deepEqual((await j.generate({ build: false }, root)).files, EMPTY)
      Assert.deepEqual((await j.generate({}, () => { })).files, EMPTY)
      Assert.deepEqual((await j.generate({}, root)).files,
        { ...EMPTY, written: ['/out/a.txt'] })
    })

  })



  // After a successful generate, each non-fatal warning raised during THAT
  // call is replayed to that call's `log.debug`, one call per warning. A
  // refused run replays nothing, and a concurrent call's warnings never
  // reach this call's logger. Go twins in go/warning_replay_test.go.
  describe('warnings', () => {

    const capture = () => {
      const calls: any[][] = []
      const log: any = {}
      for (const level of ['trace', 'debug', 'info', 'warn', 'error', 'fatal']) {
        log[level] = (...args: any[]) => calls.push([level, ...args])
      }
      return { log, calls }
    }

    // [kind, text...] of each replayed warning: the dlog entry is
    // [tag, file, when, ...args, stack], and only the args are portable.
    const warned = (calls: any[][]) => calls.map(([level, payload]) => {
      Assert.equal(level, 'debug')
      Assert.equal(payload.point, 'jostraca-warning')
      Assert.equal(payload.dlogentry[0], 'jostraca')
      Assert.equal('string', typeof payload.note)
      return payload.dlogentry.slice(3, -1)
    })

    const gen = async (vol: any, root: () => void, log: any) =>
      Jostraca({ mem: true, vol, folder: '/out', now: () => START_TIME, log })
        .generate({}, root)

    test('inject-into-an-unmarked-file-warns-once', async () => {
      const { log, calls } = capture()
      await gen({ '/out/t.txt': 'no markers here\n' },
        () => Project({}, () => Inject({ name: 't.txt' }, () => Content('X'))), log)
      Assert.deepEqual(warned(calls), [[
        'inject',
        'markers not found, nothing injected: path=/out/t.txt ' +
        'markers=["#--START--#\\n","\\n#--END--#"]',
      ]])
    })

    test('an-unreadable-meta-log-warns-once', async () => {
      const { log, calls } = capture()
      await gen({ '/out/.jostraca/jostraca.meta.log': '{not json' },
        () => Project({}, () => File({ name: 'a.txt' }, () => Content('A'))), log)
      const w = warned(calls)
      Assert.equal(w.length, 1)
      Assert.equal(w[0][0], 'meta')
      // The parser's own message after the last err= is the runtime's.
      Assert.ok(w[0][1].startsWith('unreadable meta log, continuing with empty state: ' +
        '/out/.jostraca/jostraca.meta.log err=FileHandler:loadJSON: ' +
        'path=/out/.jostraca/jostraca.meta.log err='), w[0][1])
    })

    test('a-second-save-of-one-path-warns', async () => {
      const { log, calls } = capture()
      await gen({}, () => Project({}, () => {
        File({ name: 't.txt' }, () => Content('a\n#--START--#\nold\n#--END--#\nz\n'))
        Inject({ name: 't.txt' }, () => Content('NEW'))
      }), log)
      Assert.deepEqual(warned(calls), [
        ['save', 'duplicate save, later content wins: /out/t.txt'],
        ['filelog', 'written', 'duplicate: /out/t.txt'],
      ])
    })

    test('a-failed-chmod-of-an-unchanged-file-warns', async () => {
      const { fs } = memfs({})
      let fail = false
      const provider: any = {
        ...fs,
        chmodSync: (p: string, mode: number) => {
          if (fail) {
            throw new Error('EPERM')
          }
          return fs.chmodSync(p, mode)
        },
      }
      const j = Jostraca({ fs: () => provider, folder: '/out', now: () => START_TIME })
      const root = (mode: number) => () =>
        Project({}, () => File({ name: 'a.sh', mode }, () => Content('X')))

      await j.generate({}, root(0o755))
      fail = true
      const { log, calls } = capture()
      const res = await j.generate({ log }, root(0o700))
      Assert.deepEqual(res.files.unchanged, ['/out/a.sh'])
      Assert.deepEqual(warned(calls), [
        ['save', 'chmod of unchanged file failed: /out/a.sh'],
      ])
    })

    // A failed write refuses the run, so a temp file it could not remove
    // is recorded in the debug buffer and replayed to no logger. A temp
    // file that is already gone was not left behind, so is not reported.
    test('a-failed-temp-cleanup-is-recorded', async () => {
      const dlog = getdlog('jostraca')
      const fail = (code: string) => Object.assign(new Error(code), { code })
      const isTmp = (p: string) => p.includes('.jostraca-tmp-')
      const TMP = ['writeFileAtomic', 'temp cleanup failed: /out/a.txt.jostraca-tmp-*']

      const cases: [string, (fs: any) => any, any[]][] = [
        ['partial-write-unremovable', (fs) => ({
          writeFileSync: (p: string, c: any, o: any) => {
            if (isTmp(p)) {
              fs.writeFileSync(p, 'partial')
              throw fail('EIO')
            }
            return fs.writeFileSync(p, c, o)
          },
          unlinkSync: () => { throw fail('EPERM') },
        }), [TMP]],
        ['create-failed-nothing-to-remove', (fs) => ({
          writeFileSync: (p: string, c: any, o: any) => {
            if (isTmp(p)) {
              throw fail('EACCES')
            }
            return fs.writeFileSync(p, c, o)
          },
        }), []],
        ['rename-failed-unremovable', () => ({
          renameSync: () => { throw fail('EXDEV') },
          unlinkSync: () => { throw fail('EPERM') },
        }), [TMP]],
        ['rename-failed-removed', () => ({
          renameSync: () => { throw fail('EXDEV') },
        }), []],
      ]

      for (const [name, override, want] of cases) {
        const { fs, vol } = memfs({})
        const { log, calls } = capture()
        const mark = dlog.seq()
        await Assert.rejects(Jostraca({
          fs: () => ({ ...fs, ...override(fs) }), folder: '/out', now: () => START_TIME, log,
        }).generate({}, () => Project({}, () => File({ name: 'a.txt' }, () => Content('A')))),
          name)
        const got = dlog.log()
          .filter((e: any) => e.seq > mark && 'writeFileAtomic' === e[3])
          .map((e: any) => [e[3], e[4].replace(/\.jostraca-tmp-.*$/, '.jostraca-tmp-*')])
        Assert.deepEqual(got, want, name)
        Assert.deepEqual(calls, [], name)
        if (0 === want.length) {
          Assert.deepEqual(Object.keys(vol.toJSON()).filter(isTmp), [], name)
        }
      }
    })

    test('a-refused-run-replays-nothing', async () => {
      const { log, calls } = capture()
      await Assert.rejects(gen({ '/out/t.txt': 'no markers here\n' },
        () => Project({}, () => {
          Inject({ name: 't.txt' }, () => Content('X'))
          Inject({ name: 'missing.txt' }, () => Content('X'))
        }), log))
      Assert.deepEqual(calls, [])
    })

    test('a-concurrent-call-keeps-its-own-warnings', async () => {
      const one = capture()
      const two = capture()
      const j = Jostraca({
        mem: true, vol: { '/one/t.txt': 'no markers\n' }, now: () => START_TIME
      })
      await Promise.all([
        j.generate({ folder: '/one', log: one.log }, () => Project({}, () => {
          File({ name: 'x.txt' }, () => Content('x'))
          Inject({ name: 't.txt' }, () => Content('X'))
        })),
        j.generate({ folder: '/two', log: two.log }, () => Project({}, () => {
          for (let i = 0; i < 5; i++) {
            File({ name: 'f' + i + '.txt' }, () => Content('y'))
          }
        })),
      ])
      Assert.equal(warned(one.calls).length, 1)
      Assert.deepEqual(two.calls, [])
    })

    // With no log, the console logger prints `<ISO time> DEBUG <payload>`
    // through console.log; warn, error and fatal go to console.warn and
    // console.error.
    test('with-no-log-a-warning-prints-to-stdout', async () => {
      const printed: any[][] = []
      const saved = { log: console.log, warn: console.warn, error: console.error }
      for (const name of ['log', 'warn', 'error'] as const) {
        console[name] = (...args: any[]) => printed.push([name, ...args])
      }
      try {
        await Jostraca({
          mem: true, vol: { '/out/t.txt': 'no markers here\n' }, folder: '/out',
          now: () => START_TIME,
        }).generate({}, () => Project({}, () => Inject({ name: 't.txt' }, () => Content('X'))))
      }
      finally {
        Object.assign(console, saved)
      }
      Assert.equal(printed.length, 1)
      const [stream, when, level, payload] = printed[0]
      Assert.equal(stream, 'log')
      Assert.match(when, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
      Assert.equal(level, 'DEBUG')
      Assert.equal(payload.point, 'jostraca-warning')
      Assert.equal(payload.dlogentry[3], 'inject')
    })

  })



  // Option values the map form can carry. The refusals of a value JSON can
  // hold are corpus rows (test/spec/options.tsv); these hold what a row
  // cannot. Go twins in go/options_map_values_test.go.
  describe('option-values', () => {

    // A string `cmp.Copy.ignore` entry is a regular expression source. It
    // used to pass validation and fail with a TypeError once a Copy walk
    // reached it, after the files before it were written.
    test('a-string-ignore-entry-is-a-regexp-source', async () => {
      const res: any = await Jostraca({
        mem: true, folder: '/out', now: () => START_TIME,
        vol: { '/src/keep.txt': 'K', '/src/skip.log': 'S' },
        cmp: { Copy: { ignore: ['\\.log$'] } },
      }).generate({}, () => Project({}, () => CopyFiles({ from: '/src' })))
      const vol = res.vol().toJSON()
      Assert.equal(vol['/out/keep.txt'], 'K')
      Assert.equal(vol['/out/skip.log'], undefined)

      await Assert.rejects(Jostraca({ mem: true, cmp: { Copy: { ignore: ['['] } } })
        .generate({}, () => { }),
        (err: any) => err.message.startsWith('Jostraca Options: property "cmp.Copy.ignore": '))
    })

    // A logger is called through `debug`, so one without it was refused
    // only by the TypeError of the first warning it was sent.
    test('a-logger-needs-a-debug-function', () => {
      Assert.throws(() => Jostraca({ log: { info: () => { } } as any }),
        { message: 'Jostraca Options: Value "{info:info}" for property "log" ' +
          'is not a logger with a debug function' })
      Jostraca({ log: { debug: () => { } } as any })
    })

  })



  // `cmp.Project.filter` is asked about each component a Project is about
  // to define directly. One it answers falsy for is never defined: no
  // node, no output, and its body does not run. Go twins in
  // go/project_filter_test.go.
  describe('project-filter', () => {

    // The files a run wrote, and the tree it defined, kept by a component
    // placed after the root.
    const run = async (opts: any, root: () => void, gopts?: any) => {
      const kept: any = {}
      const Keep = cmp(function Keep(props: any) {
        kept.root = props.ctx$.root
      })
      const res: any = await Jostraca({
        mem: true, folder: '/out', now: () => START_TIME, ...(gopts || {}),
      }).generate(opts, () => {
        root()
        Keep({})
      })
      const vol = res.vol().toJSON()
      const files = Object.keys(vol)
        .filter((k: string) => k.startsWith('/out/') && !k.includes('/.jostraca/')).sort()
      return { files, vol, root: kept.root }
    }

    const filter = (fn: (call: any) => unknown) => ({ cmp: { Project: { filter: fn } } })

    test('a-refused-child-is-never-defined', async () => {
      const ran: string[] = []
      const { files, root } = await run(filter(({ props }) => 'b' !== props.name),
        () => Project({ folder: 'p' }, () => {
          Folder({ name: 'a' }, () => {
            ran.push('a')
            File({ name: 'x.txt' }, () => Content('A'))
          })
          Folder({ name: 'b' }, () => {
            ran.push('b')
            File({ name: 'x.txt' }, () => Content('B'))
          })
        }))
      Assert.deepEqual(ran, ['a'])
      Assert.deepEqual(files, ['/out/p/a/x.txt'])
      Assert.deepEqual(root.children[0].children.map((n: any) => n.name), ['a'])
    })

    test('a-falsy-answer-refuses-and-a-truthy-one-keeps', async () => {
      const root = () => Project({}, () => File({ name: 'a.txt' }, () => Content('A')))
      for (const answer of [false, undefined, null, 0, '']) {
        Assert.deepEqual((await run(filter(() => answer), root)).files, [], String(answer))
      }
      for (const answer of [true, 1, 'yes', {}]) {
        Assert.deepEqual((await run(filter(() => answer), root)).files, ['/out/a.txt'],
          String(answer))
      }
    })

    test('only-the-direct-children-of-a-project-are-asked', async () => {
      const asked: string[] = []
      await run(filter(({ component, props }) =>
        asked.push(component.name + ':' + props.name)), () => {
          File({ name: 'top.txt' }, () => Content('T'))
          Project({}, () => {
            Folder({ name: 'a' }, () => File({ name: 'x.txt' }, () => Content('X')))
            File({ name: 'y.txt' }, () => Content('Y'))
          })
        })
      Assert.deepEqual(asked, ['Folder:a', 'File:y.txt'])
    })

    test('the-filter-is-asked-with-the-call', async () => {
      const calls: any[] = []
      const Target = cmp(function Target(props: any) {
        File({ name: props.target + '.txt' }, () => Content(props.target))
      })
      const body = () => Content('A')
      const { files } = await run(filter((call) => {
        calls.push({ ...call, ctx: 'ctx$' in call.props })
        return true
      }), () => Project({}, () => {
        File({ name: 'a.txt' }, body)
        Target({ target: 'go' })
        Copy({ from: '/src/c.txt' })
        Line('x')
      }), { vol: { '/src/c.txt': 'C' } })
      Assert.deepEqual(calls.map((c) => c.component.name),
        ['File', 'Target', 'CopyFiles', 'Line'])
      Assert.equal(calls[0].props.name, 'a.txt')
      Assert.equal(calls[0].children, body)
      Assert.equal(calls[1].props.target, 'go')
      Assert.equal(calls[1].children, null)
      Assert.equal(calls[3].props.arg, 'x')
      Assert.deepEqual(calls.map((c) => c.ctx), [true, true, true, true])
      Assert.deepEqual(files, ['/out/a.txt', '/out/c.txt', '/out/go.txt'])
    })

    // A refused child is never checked either, since cmp() asks the filter
    // before the component validates its props: a refused Inject with half
    // a marker pair, or a refused Fragment or CopyFiles with no source,
    // cannot fail the run. And each child is asked about once.
    test('a-refused-child-is-not-checked', async () => {
      const asked: Record<string, number> = {}
      const { vol } = await run(filter(({ component, props }) => {
        const key = component.name + ':' + (props.name ?? props.to ?? '')
        asked[key] = (asked[key] ?? 0) + 1
        return 'File' === component.name || 'ok.txt' === props.name
      }), () => Project({}, () => {
        Inject({ name: 'bad.txt', markers: ['x', ''] }, () => Content('X'))
        Fragment({ from: '/nope.txt' })
        CopyFiles({ from: '/nope.txt', to: 'c.txt' })
        Inject({ name: 'ok.txt' }, () => Content('NEW'))
        File({ name: 'a.txt' }, () => Content('A'))
      }), { vol: { '/out/ok.txt': 'a\n#--START--#\nold\n#--END--#\nz\n' } })
      Assert.deepEqual(asked, {
        'Inject:bad.txt': 1, 'Fragment:': 1, 'CopyFiles:c.txt': 1,
        'Inject:ok.txt': 1, 'File:a.txt': 1,
      })
      Assert.equal(vol['/out/ok.txt'], 'a\n#--START--#\nNEW\n#--END--#\nz\n')
    })

    test('every-project-asks-it', async () => {
      const asked: string[] = []
      const { files } = await run(filter(({ component, props }) => {
        asked.push(component.name + ':' + (props.name ?? props.folder))
        return 'skip.txt' !== props.name
      }), () => Project({}, () => {
        Project({ folder: 'inner' }, () => {
          File({ name: 'keep.txt' }, () => Content('K'))
          File({ name: 'skip.txt' }, () => Content('S'))
        })
        File({ name: 'skip.txt' }, () => Content('S'))
      }))
      Assert.deepEqual(asked,
        ['Project:inner', 'File:keep.txt', 'File:skip.txt', 'File:skip.txt'])
      Assert.deepEqual(files, ['/out/inner/keep.txt'])
    })

    test('a-per-call-filter-replaces-the-global-one', async () => {
      const root = () => Project({}, () => {
        File({ name: 'a.txt' }, () => Content('A'))
        File({ name: 'b.txt' }, () => Content('B'))
      })
      const global = filter(({ props }) => 'a.txt' === props.name)
      const call = filter(({ props }) => 'b.txt' === props.name)
      Assert.deepEqual((await run({}, root)).files, ['/out/a.txt', '/out/b.txt'])
      Assert.deepEqual((await run({}, root, global)).files, ['/out/a.txt'])
      Assert.deepEqual((await run(call, root, global)).files, ['/out/b.txt'])
    })

    // A Fragment's own filter still decides its children inside a Project
    // that has one: the two filters belong to two nodes.
    test('a-fragment-still-fills-its-own-slots', async () => {
      const { vol } = await run(filter(({ component }) => 'File' === component.name),
        () => Project({}, () => File({ name: 'a.txt' }, () =>
          Fragment({ from: '/tm/f.txt' }, () => {
            Slot({ name: 's' }, () => Content('S'))
            Content('D')
          }))),
        { vol: { '/tm/f.txt': '<[SLOT:s]>|<[SLOT]>' } })
      Assert.equal(vol['/out/a.txt'], 'S|D')
    })

    test('a-component-tree-is-filtered-the-same-way', async () => {
      const { files } = await run(filter(({ props }) => 'b' !== props.name), cmpTree({
        cmp: 'Project', props: {}, children: [
          { cmp: 'Folder', props: { name: 'a' }, children: [{ cmp: 'File', props: { name: 'x.txt' } }] },
          { cmp: 'Folder', props: { name: 'b' }, children: [{ cmp: 'File', props: { name: 'x.txt' } }] },
        ],
      }) as () => void)
      Assert.deepEqual(files, ['/out/a/x.txt'])
    })

  })



  // `debug` decides whether each component's node records where the
  // component was called, as a stack trace in `meta.debug.callsite`.
  // Omitted, it is the string '.', so on; `false` switches it off. Go
  // twins in go/debug_option_test.go.
  describe('debug', () => {

    // The kinds of the nodes that recorded a callsite, in tree order.
    const recorded = async (opts: any, gopts?: any) => {
      const kept: any = {}
      const Keep = cmp(function Keep(props: any) {
        kept.root = props.ctx$.root
      })
      await Jostraca({ mem: true, folder: '/out', now: () => START_TIME, ...(gopts || {}) })
        .generate(opts, () => {
          Project({}, () => File({ name: 'a.txt' }, () => Content('A')))
          Keep({})
        })
      const kinds: string[] = []
      const walk = (node: any) => {
        if ('string' === typeof node.meta.debug?.callsite) {
          kinds.push(node.kind)
        }
        for (const child of node.children) {
          walk(child)
        }
      }
      walk(kept.root)
      return { kinds, root: kept.root }
    }

    const ALL = ['project', 'file', 'content', 'none']

    test('every-node-records-its-callsite-by-default', async () => {
      const { kinds, root } = await recorded({})
      Assert.deepEqual(kinds, ALL)
      Assert.ok(root.children[0].meta.debug.callsite.startsWith('Error: component: Project\n'))
    })

    test('false-records-none-and-true-or-a-string-records-all', async () => {
      Assert.deepEqual((await recorded({ debug: false })).kinds, [])
      Assert.deepEqual((await recorded({ debug: true })).kinds, ALL)
      Assert.deepEqual((await recorded({ debug: 'trace' })).kinds, ALL)
    })

    test('a-per-call-debug-beats-the-global-one', async () => {
      Assert.deepEqual((await recorded({}, { debug: false })).kinds, [])
      Assert.deepEqual((await recorded({ debug: true }, { debug: false })).kinds, ALL)
      Assert.deepEqual((await recorded({ debug: false }, { debug: 'trace' })).kinds, [])
    })

  })



  // An empty folder is refused, global or per call, and nothing is
  // written. Go's typed Options cannot tell "" from unset and falls back
  // instead (TestEmptyFolderMeansUnset); its map form refuses it as here.
  describe('empty-folder', () => {

    const MSG = 'Jostraca Options: Validation failed for property "folder" ' +
      'with string "" because an empty string is not allowed.'

    test('a-global-empty-folder-throws', () => {
      Assert.throws(() => Jostraca({ folder: '' }), { message: MSG })
    })

    test('a-per-call-empty-folder-rejects-and-writes-nothing', async () => {
      const dir = tmpdir()
      const prev = process.cwd()
      try {
        process.chdir(dir)
        await Assert.rejects(Jostraca({ now: () => START_TIME }).generate({ folder: '' },
          () => Project({}, () => File({ name: 'a.txt' }, () => Content('A')))),
          { message: MSG })
        Assert.deepEqual(Fs.readdirSync(dir), [])
      }
      finally {
        process.chdir(prev)
        Fs.rmSync(dir, { recursive: true, force: true })
      }
    })

  })



  // Every error jostraca raises itself has the same message BODY in both
  // ports: the text after TS's `<ERROR:>?<Op>:<phase>: ` prefix and after
  // Go's NodeError wrapper, `jostraca <step> @<path>: `. The wrappers
  // differ by runtime, and so does an embedded filesystem error, which is
  // the host's own text; those cases pin the step and the partial tree.
  // Go twins in go/error_text_test.go.
  describe('errors', () => {

    const body = (err: any) =>
      String(err.message).replace(/^(ERROR:)?[A-Za-z]+:[a-z]+: /, '')

    const refusal = async (root: () => void) => {
      try {
        await Jostraca({ mem: true, folder: '/out', now: () => START_TIME })
          .generate({}, root)
      }
      catch (err: any) {
        return err
      }
      throw new Error('expected a refusal')
    }

    test('duplicate-file-path', async () => {
      for (const folder of [undefined, '.']) {
        const err = await refusal(() => Project({ folder }, () => {
          File({ name: 'a.txt' }, () => Content('1'))
          File({ name: './a.txt' }, () => Content('2'))
        }))
        Assert.equal(err.step, 'file')
        Assert.equal(body(err), 'two File components resolve to the same output ' +
          'path, path=/out/a.txt, first=a.txt, second=./a.txt')
      }
    })

    test('name-traversal', async () => {
      const err = await refusal(() => Project({}, () => {
        File({ name: 'ok.txt' }, () => Content('ok'))
        File({ name: '../x.txt' }, () => Content('x'))
      }))
      Assert.equal(err.step, 'file')
      Assert.equal(body(err), 'File name must not contain a ".." path segment, name=../x.txt')
    })

    // A Copy `to` is checked as the File a single-file copy becomes, and
    // as `Copy(to)` for a directory.
    test('copy-to-traversal', async () => {
      const cases: [string, string, string][] = [
        ['/src/x.txt', '../x.txt', 'File name must not contain a ".." path segment, name=../x.txt'],
        ['/src/d', '../x', 'Copy(to) name must not contain a ".." path segment, name=../x'],
      ]
      for (const [from, to, want] of cases) {
        const err: any = await Jostraca({
          mem: true, folder: '/out', now: () => START_TIME,
          vol: { '/src/x.txt': 'X', '/src/d/a.txt': 'A' },
        }).generate({}, () => Project({}, () => {
          File({ name: 'ok.txt' }, () => Content('ok'))
          CopyFiles({ from, to })
        })).then(() => null, (e: any) => e)
        Assert.ok(err, from + ': expected a refusal')
        Assert.equal(err.step, 'copy', from)
        Assert.equal(body(err), want, from)
      }
    })

    test('inject-target-missing', async () => {
      const err = await refusal(() => Project({}, () => {
        File({ name: 'ok.txt' }, () => Content('ok'))
        Inject({ name: 'nope.txt' }, () => Content('X'))
      }))
      Assert.equal(err.step, 'inject')
      Assert.equal(body(err), 'inject target does not exist, path=/out/nope.txt ' +
        '(Inject rewrites an existing file; use File to create one)')
    })

    test('inject-one-empty-marker', async () => {
      const err = await refusal(() => Project({}, () => {
        Inject({ name: 'nope.txt', markers: ['X', ''] }, () => Content('X'))
      }))
      Assert.equal(err.message, 'Inject: both markers must be non-empty, got ["X",""]')
    })

    // The body names the kind as the step does. Go twin:
    // TestErrorBodyMissingOp.
    test('missing-op', async () => {
      const Bogus = cmp(function Bogus(props: any) {
        props.ctx$.node.kind = 'bogus'
      })
      const err = await refusal(() => Project({}, () => Bogus({})))
      Assert.equal(err.step, 'bogus')
      Assert.equal(body(err), 'missing op: ' + err.step)
    })

    test('root-not-a-function', async () => {
      await Assert.rejects(
        Jostraca({ mem: true }).generate({}, undefined as any),
        { message: 'jostraca: generate root callback is not a function' })
    })

    test('define-time-from', async () => {
      const missing = await refusal(() => File({ name: 'a.txt' }, () => Fragment({} as any)))
      Assert.equal(missing.message,
        'Fragment: Validation failed for property "from" because the property is missing.')

      const frag = await refusal(() => File({ name: 'a.txt' }, () => Fragment({ from: 'nope.txt' })))
      // A source path keeps its platform form, so shape shows the native join.
      const shown = JSON.stringify(Path.join('/out', 'nope.txt')).slice(1, -1)
      Assert.ok(frag.message.startsWith('Fragment: Validation failed for property "from" ' +
        'with string "' + shown + '" because check "From" failed (threw: '), frag.message)

      // shape clips the value at 111 UTF-16 code units, not bytes.
      for (const [from, shown] of [
        ['/' + 'é'.repeat(80) + '.txt', '/' + 'é'.repeat(80) + '.txt'],
        ['/' + 'é'.repeat(200), '/' + 'é'.repeat(107) + '...'],
      ]) {
        const err = await refusal(() => File({ name: 'a.txt' }, () => Fragment({ from })))
        Assert.ok(err.message.startsWith('Fragment: Validation failed for property "from" ' +
          'with string "' + shown + '" because check "From" failed (threw: '), err.message)
      }

      const copy = await refusal(() => CopyFiles({ from: '/nope' }))
      Assert.ok(copy.message.startsWith('CopyFiles: '), copy.message)
      Assert.ok(copy.message.includes('Validation failed for property "from" ' +
        'with string "/nope" because check "From" failed (threw: '), copy.message)
    })

    // The trees of three parity-corpus scenarios, whose corpus rows record
    // only that they fail. The body is held here, with the host's error
    // after `(threw: ` normalised, and with the decoration TS's CopyFiles
    // adds (a `(model: path): ` prefix and a call-site suffix) removed.
    // Go twin: TestParityErrorScenarioBodies, on the corpus runners.
    test('parity-error-scenarios', async () => {
      const cases: [() => void, string][] = [
        [() => Project({ folder: 'app' }, () => File({ name: 'index.html' }, () =>
          Fragment({ from: '/templates/does-not-exist.html' }))),
        'Fragment: Validation failed for property "from" with string ' +
        '"/templates/does-not-exist.html" because check "From" failed (threw: <os>)'],
        [() => Project({ folder: 'app' }, () =>
          Copy({ from: '/src/does-not-exist.txt', to: 'a.txt' })),
        'CopyFiles: Validation failed for property "from" with string ' +
        '"/src/does-not-exist.txt" because check "From" failed (threw: <os>)'],
        [() => Project({ folder: 'app' }, () =>
          Inject({ name: 'does-not-exist.txt' }, () => Content('new content'))),
        'inject target does not exist, path=/out/app/does-not-exist.txt ' +
        '(Inject rewrites an existing file; use File to create one)'],
        [() => Project({ folder: 'app' }, () => File({ name: 'n.txt' }, () =>
          Fragment({ from: '/tm/noslot.txt' }, () => Content('lost')))),
        'jostraca: Fragment has non-Slot children, but /tm/noslot.txt contains no ' +
        'unnamed <[SLOT]> marker to receive them; their output would be silently ' +
        'discarded. Add an unnamed <[SLOT]> marker to the fragment source, or wrap ' +
        'the children in a named Slot.'],
        [() => Project({ folder: 'app' }, () => File({ name: 'e.txt' }, () =>
          Fragment({ from: '/tm/model.txt', replace: { '/x*/': 'y' } }))),
        'Regular expression matches empty string: ' +
        '/(?<J_O>\\$\\$)(?<J_R>[^$]+)(?<J_C>\\$\\$)' +
        '|(?<J_K1__t_t_SLOT_t_t_>[ \\t]*[-<!/#*]*[ \\t]*<\\[SLOT]>[ \\t]*[->/#*]*[ \\t]*)' +
        '|(?<J_K2__x_>x*)/'],
      ]
      for (const [root, want] of cases) {
        const { fs } = memfs({
          '/tm/noslot.txt': 'no markers\n',
          '/tm/model.txt': 'M=$$name$$\n',
        })
        const err: any = await Jostraca({})
          .generate({ fs: () => fs, folder: '/out', now: () => START_TIME }, root)
          .then(() => null, (e: any) => e)
        Assert.ok(err, want)
        Assert.equal(body(err)
          .replace(/^CopyFiles: \([^)]*\): /, 'CopyFiles: ')
          .replace(/ \[at [^\]]*\]$/, '')
          .replace(/\(threw: .*$/s, '(threw: <os>)'), want)
      }
    })

    // A filesystem failure embeds the host's error, so these hold the
    // step and the partial tree the refusal leaves, not the text. A REAL
    // FILESYSTEM, because the failures are the operating system's.
    test('filesystem-failures-leave-the-same-tree', async () => {
      const walk = (d: string, rel = ''): string[] => Fs.readdirSync(d, { withFileTypes: true })
        .sort((a, b) => a.name < b.name ? -1 : 1)
        .flatMap((e) => e.isDirectory() ?
          [rel + e.name + '/', ...walk(Path.join(d, e.name), rel + e.name + '/')] :
          [rel + e.name])

      const one = () => Project({ folder: '.' }, () => File({ name: 'a.txt' }, () => Content('A\n')))

      const cases: [string, (out: string) => any, () => void, any, string[]][] = [
        ['file-where-a-folder-goes',
          (out) => Fs.writeFileSync(Path.join(out, 'sub'), 'I am a file\n'),
          () => Project({ folder: '.' }, () =>
            Folder({ name: 'sub' }, () => File({ name: 'a.txt' }, () => Content('A\n')))),
          'folder', ['sub']],
        ['folder-where-a-file-goes',
          (out) => Fs.mkdirSync(Path.join(out, 'a.txt')),
          one, 'file', ['a.txt/']],
        ['meta-log-is-a-folder',
          (out) => Fs.mkdirSync(Path.join(out, '.jostraca', 'jostraca.meta.log'), { recursive: true }),
          one, undefined,
          ['.jostraca/', '.jostraca/generated/', '.jostraca/generated/a.txt',
            '.jostraca/jostraca.meta.log/', 'a.txt']],
        ['meta-folder-is-a-file',
          (out) => Fs.writeFileSync(Path.join(out, '.jostraca'), 'x'),
          one, 'file', ['.jostraca', 'a.txt']],
        ['preserve-backup-is-a-folder',
          async (out) => {
            await Jostraca({ now: () => START_TIME }).generate({ folder: out }, one)
            Fs.writeFileSync(Path.join(out, 'a.txt'), 'U\n')
            Fs.mkdirSync(Path.join(out, 'a.old.txt'))
          },
          () => Project({ folder: '.' }, () => File({ name: 'a.txt' }, () => Content('A2\n'))),
          'file',
          ['.jostraca/', '.jostraca/.gitignore', '.jostraca/generated/',
            '.jostraca/generated/a.txt', '.jostraca/jostraca.meta.log',
            'a.old.txt/', 'a.txt']],
      ]

      for (const [name, prep, root, step, tree] of cases) {
        const dir = tmpdir()
        const out = Path.join(dir, 'out')
        try {
          Fs.mkdirSync(out)
          await prep(out)
          let err: any
          try {
            await Jostraca({
              now: () => START_TIME,
              ...('preserve-backup-is-a-folder' === name ?
                { existing: { txt: { preserve: true } } } : {}),
            }).generate({ folder: out }, root)
          }
          catch (e: any) {
            err = e
          }
          Assert.ok(err, name + ': expected a refusal')
          Assert.equal(err.step, step, name)
          Assert.deepEqual(walk(out), tree, name)
          if ('preserve-backup-is-a-folder' === name) {
            Assert.equal(Fs.readFileSync(Path.join(out, 'a.txt'), 'utf8'), 'U\n')
          }
        }
        finally {
          Fs.rmSync(dir, { recursive: true, force: true })
        }
      }
    })

  })

})
