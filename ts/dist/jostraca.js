"use strict";
/* Copyright (c) 2024 Richard Rodger, MIT License */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.TREE_CMP = exports.cmpTree = exports.DiffUtil = exports.PointUtil = exports.List = exports.Copy = exports.ListItems = exports.CopyFiles = exports.Slot = exports.Line = exports.Folder = exports.Fragment = exports.Inject = exports.File = exports.Content = exports.Project = exports.omap = exports.deep = exports.ucf = exports.lcf = exports.partify = exports.isbinext = exports.isbincontent = exports.indent = exports.escre = exports.template = exports.names = exports.vmap = exports.cmap = exports.kebabify = exports.snakify = exports.camelify = exports.getx = exports.get = exports.each = exports.BuildContext = void 0;
exports.Jostraca = Jostraca;
exports.cmp = cmp;
// TODO:
// Need to check file existence in define phase, otherwise error stack is useless
// Options for each cmp; for copy, option to exclude ~ backups
const Fs = __importStar(require("node:fs"));
const node_async_hooks_1 = require("node:async_hooks");
const shape_1 = require("shape");
const memfs_1 = require("./util/memfs");
const BuildContext_1 = require("./build/BuildContext");
Object.defineProperty(exports, "BuildContext", { enumerable: true, get: function () { return BuildContext_1.BuildContext; } });
const basic_1 = require("./util/basic");
Object.defineProperty(exports, "each", { enumerable: true, get: function () { return basic_1.each; } });
Object.defineProperty(exports, "get", { enumerable: true, get: function () { return basic_1.get; } });
Object.defineProperty(exports, "getx", { enumerable: true, get: function () { return basic_1.getx; } });
Object.defineProperty(exports, "camelify", { enumerable: true, get: function () { return basic_1.camelify; } });
Object.defineProperty(exports, "snakify", { enumerable: true, get: function () { return basic_1.snakify; } });
Object.defineProperty(exports, "kebabify", { enumerable: true, get: function () { return basic_1.kebabify; } });
Object.defineProperty(exports, "cmap", { enumerable: true, get: function () { return basic_1.cmap; } });
Object.defineProperty(exports, "vmap", { enumerable: true, get: function () { return basic_1.vmap; } });
Object.defineProperty(exports, "deep", { enumerable: true, get: function () { return basic_1.deep; } });
Object.defineProperty(exports, "omap", { enumerable: true, get: function () { return basic_1.omap; } });
Object.defineProperty(exports, "names", { enumerable: true, get: function () { return basic_1.names; } });
Object.defineProperty(exports, "template", { enumerable: true, get: function () { return basic_1.template; } });
Object.defineProperty(exports, "escre", { enumerable: true, get: function () { return basic_1.escre; } });
Object.defineProperty(exports, "indent", { enumerable: true, get: function () { return basic_1.indent; } });
Object.defineProperty(exports, "isbincontent", { enumerable: true, get: function () { return basic_1.isbincontent; } });
Object.defineProperty(exports, "isbinext", { enumerable: true, get: function () { return basic_1.isbinext; } });
Object.defineProperty(exports, "partify", { enumerable: true, get: function () { return basic_1.partify; } });
Object.defineProperty(exports, "lcf", { enumerable: true, get: function () { return basic_1.lcf; } });
Object.defineProperty(exports, "ucf", { enumerable: true, get: function () { return basic_1.ucf; } });
const PointUtil = __importStar(require("./util/point"));
exports.PointUtil = PointUtil;
const DiffUtil = __importStar(require("./diff"));
exports.DiffUtil = DiffUtil;
const Content_1 = require("./cmp/Content");
Object.defineProperty(exports, "Content", { enumerable: true, get: function () { return Content_1.Content; } });
const Line_1 = require("./cmp/Line");
Object.defineProperty(exports, "Line", { enumerable: true, get: function () { return Line_1.Line; } });
const Slot_1 = require("./cmp/Slot");
Object.defineProperty(exports, "Slot", { enumerable: true, get: function () { return Slot_1.Slot; } });
const CopyFiles_1 = require("./cmp/CopyFiles");
Object.defineProperty(exports, "CopyFiles", { enumerable: true, get: function () { return CopyFiles_1.CopyFiles; } });
Object.defineProperty(exports, "Copy", { enumerable: true, get: function () { return CopyFiles_1.Copy; } });
const File_1 = require("./cmp/File");
Object.defineProperty(exports, "File", { enumerable: true, get: function () { return File_1.File; } });
const Inject_1 = require("./cmp/Inject");
Object.defineProperty(exports, "Inject", { enumerable: true, get: function () { return Inject_1.Inject; } });
const Fragment_1 = require("./cmp/Fragment");
Object.defineProperty(exports, "Fragment", { enumerable: true, get: function () { return Fragment_1.Fragment; } });
const Folder_1 = require("./cmp/Folder");
Object.defineProperty(exports, "Folder", { enumerable: true, get: function () { return Folder_1.Folder; } });
const Project_1 = require("./cmp/Project");
Object.defineProperty(exports, "Project", { enumerable: true, get: function () { return Project_1.Project; } });
const ListItems_1 = require("./cmp/ListItems");
Object.defineProperty(exports, "ListItems", { enumerable: true, get: function () { return ListItems_1.ListItems; } });
Object.defineProperty(exports, "List", { enumerable: true, get: function () { return ListItems_1.List; } });
const CopyOp_1 = require("./op/CopyOp");
const ProjectOp_1 = require("./op/ProjectOp");
const FolderOp_1 = require("./op/FolderOp");
const FileOp_1 = require("./op/FileOp");
const SlotOp_1 = require("./op/SlotOp");
const InjectOp_1 = require("./op/InjectOp");
const FragmentOp_1 = require("./op/FragmentOp");
const ContentOp_1 = require("./op/ContentOp");
const NoneOp_1 = require("./op/NoneOp");
const tree_1 = require("./tree");
Object.defineProperty(exports, "cmpTree", { enumerable: true, get: function () { return tree_1.cmpTree; } });
Object.defineProperty(exports, "TREE_CMP", { enumerable: true, get: function () { return tree_1.TREE_CMP; } });
const check_1 = require("./check");
const GLOBAL = global;
const KONSOLE = GLOBAL['con' + 'sole'];
// One AsyncLocalStorage, created once and shared.
//
// `cmp()` resolves this at call time, so replacing it on every Jostraca()
// construction made every component depend on whichever instance happened
// to be built last. It stays on `global` so that two copies of the package
// (an npm dedupe miss) still interoperate.
GLOBAL.jostraca = GLOBAL.jostraca || new node_async_hooks_1.AsyncLocalStorage();
const DEFAULT_LOGGER = {
    trace: (...args) => KONSOLE.log(new Date().toISOString(), 'TRACE', ...args),
    debug: (...args) => KONSOLE.log(new Date().toISOString(), 'DEBUG', ...args),
    info: (...args) => KONSOLE.log(new Date().toISOString(), 'INFO', ...args),
    warn: (...args) => KONSOLE.warn(new Date().toISOString(), 'WARN', ...args),
    error: (...args) => KONSOLE.error(new Date().toISOString(), 'ERROR', ...args),
    fatal: (...args) => KONSOLE.error(new Date().toISOString(), 'FATAL', ...args),
};
// Log non-fatal wierdness.
const dlog = (0, basic_1.getdlog)('jostraca', __filename);
// A `log` is replayed warnings through `debug`, so one without it failed
// only after a build that had already written its files.
const isLogger = (v) => null === v ||
    (('object' === typeof v || 'function' === typeof v) && 'function' === typeof v.debug);
const LOG_FAULT = 'Value "$VALUE" for property "$PATH" is not a logger with a debug function';
const OptionsShape = (0, shape_1.Shape)({
    folder: (0, shape_1.Skip)(String), // Base output folder for generated files. Default: `.`.
    // TODO: implement
    name: {
        file: {
            prefix: (0, shape_1.Skip)(String), // Prefix for all output file names
            suffix: (0, shape_1.Skip)(String), // Suffix for all output file names
        },
        folder: {
            prefix: (0, shape_1.Skip)(String), // Prefix for all output folder names
            suffix: (0, shape_1.Skip)(String), // Prefix for all output folder names
        },
        // Files excluded from prefixing and suffixing
        exclude: (0, shape_1.Skip)((0, shape_1.Nof)(1, String, RegExp, [(0, shape_1.Nof)(1, String, RegExp)]))
    },
    meta: {}, // Provide meta data to the generation process. Default: `{}`
    fs: (0, shape_1.Skip)(Function), // File system API. Default: `node:fs`.
    now: (0, shape_1.Skip)((0, shape_1.Nullable)(Function)), // Provide current time.
    log: (0, shape_1.Skip)((0, shape_1.Fault)(LOG_FAULT, (0, shape_1.Check)(isLogger))), // Logging interface.
    // Record where each component was called, on its node. Truthy records,
    // `false` does not, and omitted it is the string '.', so on: a stack
    // trace per node is what a large tree pays for by default.
    debug: (0, shape_1.Skip)((0, shape_1.Nof)(1, String, Boolean)),
    // Skip, like `control` below: a literal default would be injected into
    // every per-call options object and beat the global value.
    exclude: (0, shape_1.Skip)(Boolean), // Exclude modified output files. Default: `false`.
    // Validated in separate shape to allow overriding.
    existing: { txt: {}, bin: {} },
    model: (0, shape_1.Skip)({}),
    build: (0, shape_1.Skip)(Boolean), // Run the build phase. Default: `true`.
    mem: (0, shape_1.Skip)(Boolean),
    // Each value is a file (string or Buffer, empty allowed) or an empty
    // directory (null), the memfs seed convention. Anything else was seeded
    // as its String() form: `5` became a file holding "5", an object
    // "[object Object]".
    vol: (0, shape_1.Skip)((0, shape_1.Child)((0, shape_1.Nof)(1, (0, shape_1.Empty)(String), Buffer, null), {})),
    // Component specific options. A string `ignore` entry is a regular
    // expression source, the one form JSON configuration can carry; any
    // other entry failed only when a Copy walk reached it.
    cmp: {
        Copy: {
            ignore: [(0, shape_1.Nof)(1, String, RegExp)]
        },
        Project: {
            // Asked about each component a Project is about to define directly.
            filter: (0, shape_1.Skip)(Function),
        },
    },
    // Each key is Skip so that shape does NOT inject a default here. A literal
    // default would be injected into EVERY per-call options object, including an
    // empty one, and the merge below would then let that injected default beat a
    // global setting -- which silently disabled a global `dryrun: true` and wrote
    // the user's files. Defaults are applied once, after the merge, from
    // CONTROL_DEFAULTS. See docs/design/PARITY_PLAN.md 1.1.
    control: {
        // Do not modify any files or folders.
        dryrun: (0, shape_1.Skip)(Boolean),
        // Create duplicate of generated output (for 3diff).
        duplicate: (0, shape_1.Skip)(Boolean),
        // Allow .jostraca files to be added to git.
        version: (0, shape_1.Skip)(Boolean),
    },
}, { name: 'Jostraca Options' });
const ExistingShape = (0, shape_1.Shape)({
    txt: {
        write: true, // Overwrite existing files (unless present=true).
        preserve: false, // Keep a backup copy (.old.) of overwritten files.
        present: false, // Present the new file using .new. name annotation.
        diff: false, // Annotated 2-way diff of new generate and existing file.
        merge: false, // Annotated 3-way merge of new generate and existing file.
        // What a merge that cannot land does: write the conflict markers into
        // the file, or leave the file as it is and fail the run.
        conflict: (0, shape_1.Default)('markers', (0, shape_1.Exact)('markers', 'fail')),
    },
    bin: {
        write: true, // Overwrite existing files (unless present=true).
        preserve: false, // Keep a backup copy (.old.) of overwritten files.
        present: false, // Present the new file using .new. name annotation.
        // No diff of binary files
        // No merge of binary files
    }
}, { name: 'Jostraca Options (`existing` property)' });
// A string `cmp.Copy.ignore` entry is a regular expression source. The
// engine's own message follows the prefix, as it does in Go.
function ignoreRegExp(re) {
    if ('string' !== typeof re) {
        return re;
    }
    try {
        return new RegExp(re);
    }
    catch (err) {
        throw new Error('Jostraca Options: property "cmp.Copy.ignore": ' + err.message);
    }
}
// Copy an options object so shape's injection cannot reach the caller's own
// objects, and no further than that.
//
// The injection is RECURSIVE, so this has to be: `{cmp: {Copy: {}}}` had its
// `Copy` object handed straight through by a one-level copy, and shape wrote
// `ignore: []` into the caller's object two levels down. Measuring `existing`
// and `meta` and concluding one level was enough is how that was missed.
//
// What is NOT copied, and why:
//
//   - `model` at the top level. It is the caller's DATA rather than option
//     structure -- every component reads it through `ctx$.model` -- so
//     cloning it per `generate` would change identity semantics and copy an
//     arbitrarily large object to guard against an injection that does not
//     touch it.
//   - Anything carrying a constructor of its own: Buffer, RegExp, Date, a
//     class instance. Copying their enumerable properties is not copying
//     them, which is the rule `deep` follows for the same reason. A
//     `cmp.Copy.ignore` entry is a RegExp, and must stay the same RegExp.
//
// `seen` keeps a shared reference shared and makes a cyclic options object
// terminate rather than overflow the stack.
function copyOptions(opts_in) {
    return copyOptionTree(opts_in, new WeakMap(), true);
}
function copyOptionTree(val, seen, top) {
    if (null == val || 'object' !== typeof val) {
        return val;
    }
    const isArray = Array.isArray(val);
    if (!isArray && Object !== val.constructor) {
        return val;
    }
    const already = seen.get(val);
    if (undefined !== already) {
        return already;
    }
    const out = isArray ? [] : {};
    seen.set(val, out);
    for (const key of Object.keys(val)) {
        out[key] = (top && 'model' === key) ? val[key] :
            copyOptionTree(val[key], seen, false);
    }
    return out;
}
const sysFs = () => Fs;
// Applied once, beneath both the global and the per-call `control`, so that
// precedence runs defaults < global < per-call. These are NOT declared as
// literals in OptionsShape: shape would inject them into every validated
// options object, and an injected default is indistinguishable from a caller's
// choice at merge time.
const CONTROL_DEFAULTS = {
    dryrun: false,
    duplicate: true,
    version: false,
};
// The words a merge failure gives each reason.
const MERGE_FAILURE_REASON = {
    conflict: 'conflict',
    unresolved: 'unresolved conflict markers',
    nobase: 'no baseline',
};
// What `existing.txt.conflict: 'fail'` raises. Every file named was left
// as it was, with its baseline where it was, so the same run fails the
// same way until the conflicts are dealt with. `conflicts` lists them and
// `result` is the run's own result. Go's MergeConflictError carries the
// same text.
function mergeConflictError(failures, result) {
    const err = new Error('jostraca: 3-way merge produced conflicts, left unchanged: ' +
        failures.map((f) => f.path + ' (' + MERGE_FAILURE_REASON[f.reason] + ')').join(', '));
    err.conflicts = failures.map((f) => ({ ...f }));
    err.result = result;
    return err;
}
function Jostraca(gopts_in) {
    // Global options are shared by calls to `generate`.
    const gOpts = OptionsShape(gopts_in || {});
    const gUseMemFs = !!gOpts.mem;
    const gVol = (0, basic_1.deep)({}, gOpts.vol);
    const gMemFs = gUseMemFs ? (0, memfs_1.memfs)(gVol) : undefined;
    async function generate(opts_in, root) {
        // A designed refusal rather than the bare TypeError the call below
        // would raise ("root is not a function"). Go's ErrNilRoot carries the
        // same text.
        if ('function' !== typeof root) {
            throw new Error('jostraca: generate root callback is not a function');
        }
        // Validate a COPY. `OptionsShape` injects its defaults into the object
        // it is handed and returns that same object, so validating the caller's
        // own options wrote `build`, `cmp`, `control`, `exclude` and `name`
        // into it -- and `bin` into an `existing` they passed in. A caller who
        // reuses one options object across two `generate` calls was not passing
        // what they thought on the second.
        //
        // The injection itself stays: docs/design/DEPENDENCY_PLAN.md 3.2 and docs/design/PARITY_PLAN.md
        // 1.3 are explicit that a validator which checks without injecting
        // crashes on `existing` and silently produces a wrong output tree on
        // `control`. Change where it lands, not whether it happens. Go has never
        // had this: its Options is a value struct. See docs/design/PARITY_PLAN.md 2.3.
        const opts = OptionsShape(copyOptions(opts_in));
        // Parameters to `generate` override any global options.
        const useMemFS = null == opts.mem ? gUseMemFs : !!opts.mem;
        const vol = null == opts.vol ? gVol : (0, basic_1.deep)({}, gVol, opts.vol);
        const memfs = useMemFS ?
            (null == opts.vol && null != gMemFs ? gMemFs : (0, memfs_1.memfs)(vol)) :
            undefined;
        // The provider, per call: the per-call fs, else the in-memory fs when
        // mem is on for this call, else the global fs, else node:fs. When mem
        // is on, `memfs` already IS the global volume unless the call seeds its
        // own, so an explicit per-call `mem: false` never lands in the hidden
        // global volume, where neither the disk nor vol() could reach it.
        const fs = (opts.fs || (memfs && (() => memfs.fs)) || gOpts.fs || sysFs)();
        const now = opts.now || gOpts.now || Date.now;
        const meta = {
            ...(gOpts?.meta || {}),
            ...(opts.meta || {}),
        };
        const folder = null == opts.folder ? (null == gOpts.folder ? '.' : gOpts.folder) :
            opts.folder;
        const log = null == opts.log ? (null == gOpts.log ? DEFAULT_LOGGER : gOpts.log) :
            opts.log;
        const debug = null == opts.debug ? (null == gOpts.debug ? '.' : gOpts.debug) :
            opts.debug;
        // TODO: this is no actual connection between debug and logging!
        // Per-call, else global, else the default. Neither is a shape default,
        // so an omitted per-call value really is absent here.
        const doBuild = false !== (opts.build ?? gOpts.build ?? true);
        // FileOp and CopyOp read the resolved value from ctx$.opts.
        opts.exclude = opts.exclude ?? gOpts.exclude ?? false;
        const model = null == opts.model ? null == gOpts.model ? {} : gOpts.model : opts.model;
        const existing = ExistingShape({
            txt: (0, basic_1.deep)({}, gOpts.existing.txt, opts.existing.txt),
            bin: (0, basic_1.deep)({}, gOpts.existing.bin, opts.existing.bin),
        });
        const control = (0, basic_1.deep)({}, CONTROL_DEFAULTS, gOpts.control, opts.control);
        // Component defaults.
        opts.cmp = (0, basic_1.deep)({
            Copy: {
                ignore: [/~$/]
            }
        }, gOpts?.cmp, opts.cmp);
        opts.cmp.Copy.ignore = opts.cmp.Copy.ignore.map(ignoreRegExp);
        // Synthetic top-level node so the user's first component has a parent
        // to append to, and so bare top-level SIBLINGS are children of a common
        // root instead of orphans. Path is empty and kind 'none' is a build-phase
        // noop, so it contributes no path segment and no output. Mirrors the
        // rootNode the Go port already creates in Generate.
        const rootnode = {
            kind: 'none',
            children: [],
            path: [],
            meta: {},
            content: [],
        };
        const ctx$ = {
            fs: () => fs,
            now: () => now(),
            folder,
            content: null,
            meta,
            opts,
            log,
            debug,
            // existing,
            model,
            node: rootnode,
            children: rootnode.children,
            root: rootnode,
            // Warnings raised by THIS generate, collected by getdlog through the
            // async store. The process-global dlog buffer is shared by every
            // call, so selecting from it replayed one concurrent call's warnings
            // to another's logger.
            dlogs: [],
        };
        return GLOBAL.jostraca.run(ctx$, async () => {
            // Define phase.
            //
            // Awaited: an async define callback used to have its promise dropped
            // on the floor, so the build phase ran against a partially built tree
            // with no error. Awaiting a synchronous callback is a no-op beyond a
            // microtask, and AsyncLocalStorage propagates across it.
            await root();
            const ctx$ = GLOBAL.jostraca.getStore();
            // Build phase
            const buildctx = new BuildContext_1.BuildContext(folder, existing, control, ctx$.fs, ctx$.now);
            if (doBuild) {
                await build(ctx$, buildctx);
            }
            const res = {
                when: buildctx.when,
                files: buildctx.fh.files,
                audit: () => buildctx.audit,
            };
            if (memfs) {
                res.vol = () => memfs.vol;
                res.fs = () => fs;
            }
            for (const dlogentry of ctx$.dlogs) {
                if (dlog.tag === dlogentry[0]) {
                    log.debug({ point: 'jostraca-warning', dlogentry, note: String(dlogentry) });
                }
            }
            // Raised once the build is done, so every other file is already
            // written and the meta log records the run.
            if (0 < buildctx.fh.failures.length) {
                throw mergeConflictError(buildctx.fh.failures, res);
            }
            return res;
        });
    }
    async function build(ctx$, buildctx) {
        const topnode = ctx$.node;
        // No components were defined at all: nothing to walk, and nothing to
        // record. Mirrors runBuild's `st.root == nil` bail in the Go port.
        if (0 === topnode.children.length) {
            return { node: topnode, ctx$, buildctx };
        }
        await step(topnode, ctx$, buildctx);
        buildctx.bmeta.done();
        return { node: topnode, ctx$, buildctx };
    }
    async function step(node, ctx$, buildctx) {
        try {
            const op = opmap[node.kind];
            if (null == op) {
                throw new Error('missing op: ' + node.kind);
            }
            await op.before(node, ctx$, buildctx);
            if (node.children) {
                for (let childnode of node.children) {
                    try {
                        await step(childnode, ctx$, buildctx);
                    }
                    catch (err) {
                        if (childnode.meta.callsite) {
                            err.callsite = childnode.meta.callsite;
                        }
                        throw err;
                    }
                }
            }
            await op.after(node, ctx$, buildctx);
        }
        catch (err) {
            if (err.jostraca) {
                throw err;
            }
            err.jostraca = true;
            err.step = node.kind;
            throw err;
        }
    }
    const opmap = {
        project: ProjectOp_1.ProjectOp,
        folder: FolderOp_1.FolderOp,
        file: FileOp_1.FileOp,
        inject: InjectOp_1.InjectOp,
        fragment: FragmentOp_1.FragmentOp,
        content: ContentOp_1.ContentOp,
        copy: CopyOp_1.CopyOp,
        slot: SlotOp_1.SlotOp,
        none: NoneOp_1.NoneOp,
    };
    // `check` is a GENERATION MODE, not a separate engine: it runs this
    // same `generate` against a shadowed output folder and compares what
    // came out with what is committed. See src/check.ts for what the
    // shadow buys and what it costs.
    async function check(opts, root) {
        return (0, check_1.checkRun)(generate, opts, root, gOpts);
    }
    return {
        generate,
        check,
    };
}
// Make a component from the function that defines a node.
//
// `P` is the props the component reads, and naming it is what gives the
// BODY its types as well as the caller's: `props` inside is `P` plus the
// ambient `ctx$`. `Arg` is the positional form -- `Content('text')`
// lands in `props.arg` -- and `Child` is literal text in the children
// position.
//
//   const Banner = cmp<{text: string}>(function Banner(props) {
//     Content('// ' + props.text + '\n')
//   })
//
// BOTH DEFAULT, so the untyped form a component outside this package is
// written in -- `cmp(function My(props: any, children: any) {...})` --
// types exactly as it did before there were any types to declare.
function cmp(component) {
    const cf = (props, children) => {
        const ctx$ = GLOBAL.jostraca.getStore();
        // Components only mean anything inside the define phase. Without this
        // the next line throws a bare "Cannot read properties of undefined",
        // which says nothing about the actual mistake.
        if (null == ctx$) {
            throw new Error('jostraca: component ' + (component.name || '<anon>') +
                ' called outside generate(); components can only be used inside the ' +
                'callback passed to Jostraca().generate()');
        }
        children = null == children ?
            (('function' === typeof props || Array.isArray(props)) ? props : null) : children;
        // if (undefined === props) {
        //   props = ctx$.props ? ctx$.props() : undefined
        // }
        if (null == props || 'object' !== typeof props) {
            props = { arg: props };
        }
        props.ctx$ = ctx$;
        let parent = ctx$.node;
        if (parent?.filter && !parent.filter({ props, children, component })) {
            return undefined;
        }
        children = 'function' === typeof children ? [children] : children;
        let node = {
            kind: 'none',
            children: [],
            path: [],
            meta: {},
            content: [],
        };
        // `parent` is ctx$.node, which generate() seeds with the synthetic root
        // node, so top-level components are siblings under a common parent
        // rather than the first one becoming the root and orphaning the rest.
        if (ctx$.debug) {
            node.meta.debug = (node.meta.debug || {});
            node.meta.debug.callsite = new Error('component: ' + component.name).stack;
        }
        const siblings = ctx$.children = (ctx$.children || []);
        siblings.push(node);
        ctx$.children = node.children;
        ctx$.node = node;
        node.path = parent.path.slice(0);
        if ('string' === typeof props.name) {
            node.path.push(props.name);
        }
        // finally: a component that throws must not leave the ambient tree
        // cursor pointing at its own node — the error propagates out of
        // generate(), but a caller that catches it would otherwise be left
        // with a corrupted context.
        try {
            return component(props, children);
        }
        finally {
            ctx$.children = siblings;
            ctx$.node = parent;
        }
    };
    Object.defineProperty(cf, 'name', { value: component.name });
    return cf;
}
//# sourceMappingURL=jostraca.js.map