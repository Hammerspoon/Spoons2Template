// Tests for the repository's tooling. Run with `npm test`.

"use strict"

const { test, describe } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { RuleTester } = require("eslint")

const { analyseSource, parseJSDoc, addSourceToExample, formatHotkey } = require("../lib/extract")
const { checkRepository } = require("../validate-spoons")
const { render, update, summary } = require("../generate-readme")
const plugin = require("../eslint-plugin-spoon")
const { ROOT } = require("../lib/discover")
const { registration, buildSpoon } = require("../build")
const { readMarker, newerReleases, isUsuallyYours, renderIssue, TAG } = require("../check-template-updates")

// A copy of Example.spoon2, so the tests still work once you've deleted it
const FIXTURES = path.join(__dirname, "fixtures")

describe("extract", () => {
    test("parses JSDoc descriptions, tags and examples", () => {
        const doc = parseJSDoc("*\n * Does a thing.\n *\n * More.\n * @param {string} [who=\"you\"] - Who to greet\n * @returns {object} The Spoon\n * @example\n * hs.spoons.use(\"X\", {\n *     start: true,\n * })\n ")
        assert.equal(doc.description, "Does a thing.\n\nMore.")
        assert.deepEqual(doc.tags[0], { tag: "param", type: "string", name: "who", optional: true, defaultValue: "\"you\"", description: "Who to greet" })
        assert.equal(doc.tags[1].type, "object")
        assert.equal(doc.tags[2].code, "hs.spoons.use(\"X\", {\n    start: true,\n})")
    })

    test("finds settings, methods, bindings and default hotkeys in the example Spoon", () => {
        const result = analyseSource(fs.readFileSync(path.join(FIXTURES, "Example.spoon2", "init.js"), "utf8"))
        assert.deepEqual(result.problems, [])
        assert.ok(result.header.description)
        assert.equal(result.header.examples.length, 1)
        const kinds = Object.fromEntries(result.members.map((m) => [m.name, m.kind]))
        assert.equal(kinds.message, "setting")
        assert.equal(kinds.start, "method")
        assert.equal(kinds.bindings, "bindings")
        for (const member of result.members) {
            if (member.kind === "setting" || member.kind === "method") assert.ok(member.description, member.name)
        }
        assert.deepEqual(result.bindings.map((b) => b.name), ["remind", "toggle"])
        assert.deepEqual(result.defaultHotkeys.map((d) => d.hotkey.display), ["⌃⌥⌘R", "⌃⌥⌘T"])
    })

    test("follows module.exports through a variable, and resolves documented functions", () => {
        const result = analyseSource(`
            /** A Spoon. @example hs.spoons.use("X") */
            /** Says hello. @param {string} who Who to greet */
            function hello(who) {}
            const spoon = { hello, count: 3, get total() { return 1 } }
            module.exports = spoon
        `)
        assert.deepEqual(result.problems, [])
        const hello = result.members.find((m) => m.name === "hello")
        assert.equal(hello.description, "Says hello.")
        assert.equal(hello.params[0].type, "string")
        const count = result.members.find((m) => m.name === "count")
        assert.equal(count.type, "number")
        assert.equal(count.defaultValue, "3")
        assert.ok(result.members.find((m) => m.name === "total").accessor)
    })

    test("documents an options parameter's properties after it", () => {
        const result = analyseSource(`
            /**
             * Configures it.
             * @param {object} options What to set
             * @param {string} [options.name] Its name
             */
            function configure(options) {}
            module.exports = { configure }
        `)
        assert.deepEqual(result.members[0].params.map((p) => p.name), ["options", "options.name"])
        assert.equal(result.members[0].params[1].optional, true)
    })

    test("shows `typeof` the Spoon's object as `object`", () => {
        const result = analyseSource(`
            /** A Spoon. @example hs.spoons.use("X") */
            const spoon = module.exports = { start }
            /**
             * Starts it.
             * @param {typeof spoon} other Another
             * @returns {typeof spoon} The Spoon
             */
            function start(other) { return spoon }
        `)
        assert.equal(result.members[0].returns.type, "object")
        assert.equal(result.members[0].params[0].type, "object")
    })

    test("understands a Spoon compiled from TypeScript", () => {
        // What tsc makes of an init.ts that ends with `export = spoon`
        const result = analyseSource(`"use strict";
            /**
             * A Spoon.
             * @example
             * hs.spoons.use("X")
             */
            const spoon = {
                /** How far */
                gap: 0,
                bindings: {
                    /** Goes left */
                    left: () => moveTo("left"),
                },
                moveTo,
            };
            /** Moves it. @param place Where to */
            function moveTo(place) { return true; }
            module.exports = spoon;
        `)
        assert.deepEqual(result.problems, [])
        assert.equal(result.header.description, "A Spoon.")
        assert.deepEqual(result.members.map((m) => [m.name, m.kind, m.type]), [["gap", "setting", "number"], ["bindings", "bindings", null], ["moveTo", "method", null]])
        assert.equal(result.bindings[0].description, "Goes left")
    })

    test("reports module.exports that isn't an object literal", () => {
        assert.match(analyseSource("module.exports = function () {}").problems[0].message, /a function/)
        assert.match(analyseSource("if (x) { module.exports = {} }").problems[0].message, /top level/)
    })

    test("adds the repository to examples that don't say where to install from", () => {
        assert.equal(addSourceToExample(`hs.spoons.use("X")`, "X", "a/b"), `hs.spoons.use("X", { source: "a/b" })`)
        assert.equal(addSourceToExample(`hs.spoons.use("X", { start: true })`, "X", "a/b"), `hs.spoons.use("X", { source: "a/b", start: true })`)
        assert.equal(addSourceToExample(`hs.spoons.use("X", {\n  start: true\n})`, "X", "a/b"), `hs.spoons.use("X", {\n  source: "a/b",\n  start: true\n})`)
        assert.equal(addSourceToExample(`hs.spoons.use("X", { source: "c/d" })`, "X", "a/b"), `hs.spoons.use("X", { source: "c/d" })`)
        assert.equal(addSourceToExample(`hs.spoons.use("Y", {})`, "X", "a/b"), `hs.spoons.use("Y", {})`)
        assert.equal(addSourceToExample(`hs.spoons.use("X")`, "X", null), `hs.spoons.use("X")`)
    })

    test("formats hotkeys like macOS menus", () => {
        assert.equal(formatHotkey(["cmd", "shift", "ctrl"], "space"), "⌃⇧⌘Space")
    })
})

describe("build", () => {
    test("registers a Spoon with hs.spoons", () => {
        const text = registration("Greeter", "_exports")
        assert.match(text, /^declare global \{$/m)
        assert.match(text, /interface HSSpoons \{ "Greeter": HSSpoonOf<typeof _exports> \}/)
        assert.match(text, /namespace hs\.spoons \{ const Greeter: HSSpoons\["Greeter"\] \}/)
    })

    test("leaves a name that isn't an identifier off the hs.spoons namespace", () => {
        const text = registration("My-Spoon", "spoon")
        assert.match(text, /interface HSSpoons \{ "My-Spoon": HSSpoonOf<typeof spoon> \}/)
        assert.doesNotMatch(text, /namespace hs\.spoons/)
    })

    // tsc needs Hammerspoon 2's types, which `npm run types` downloads
    const haveTypes = fs.existsSync(path.join(ROOT, "types", "hammerspoon.d.ts"))

    test("writes the example Spoon's declarations from its JSDoc", { skip: !haveTypes && "run `npm run types` first" }, () => {
        const dir = path.join(FIXTURES, "Example.spoon2")
        const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "spoon-build-test-"))
        try {
            const built = buildSpoon({ name: "Example", dir, relDir: "Example.spoon2" }, outDir)
            assert.deepEqual(built, ["init.d.ts"])
            const text = fs.readFileSync(path.join(outDir, "init.d.ts"), "utf8")
            assert.match(text, /^ {4}message: string;$/m)
            assert.match(text, /^ {8}remind: \[string\[\], string\];$/m)
            assert.match(text, /interface HSSpoons \{ "Example": HSSpoonOf<typeof _exports> \}/)
        } finally {
            fs.rmSync(outDir, { recursive: true, force: true })
        }
    })

    test("compiles a Spoon written in TypeScript, and fails on its type errors", { skip: !haveTypes && "run `npm run types` first" }, () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spoon-ts-"))
        const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "spoon-build-test-"))
        try {
            fs.writeFileSync(path.join(dir, "init.ts"), "/** A Spoon. */\nconst spoon = { gap: 0, show(): string { return hs.appinfo.version } }\nexport = spoon\n")
            const built = buildSpoon({ name: "Typed", dir, relDir: "Typed.spoon2" }, outDir).sort()
            assert.deepEqual(built, ["init.d.ts", "init.js"])
            assert.match(fs.readFileSync(path.join(outDir, "init.js"), "utf8"), /^module\.exports = spoon;$/m)
            assert.match(fs.readFileSync(path.join(outDir, "init.d.ts"), "utf8"), /const Typed: HSSpoons\["Typed"\]/)

            fs.writeFileSync(path.join(dir, "init.ts"), "const spoon = { show() { return hs.appinfo.versoin } }\nexport = spoon\n")
            assert.throws(() => buildSpoon({ name: "Typed", dir, relDir: "Typed.spoon2" }, outDir))
        } finally {
            fs.rmSync(dir, { recursive: true, force: true })
            fs.rmSync(outDir, { recursive: true, force: true })
        }
    })
})

describe("validate-spoons", () => {
    function repoWith(spoons) {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "spoons-"))
        for (const [dir, files] of Object.entries(spoons)) {
            fs.mkdirSync(path.join(root, dir), { recursive: true })
            for (const [name, content] of Object.entries(files)) {
                fs.writeFileSync(path.join(root, dir, name), typeof content === "string" ? content : JSON.stringify(content))
            }
        }
        return root
    }
    const good = { name: "Good", author: "Me", version: "1.0.0", description: "Does things." }

    test("accepts a well-formed Spoon", () => {
        const { problems } = checkRepository(repoWith({ "Good.spoon2": { "spoon.json": good, "init.js": "" } }))
        assert.deepEqual(problems, [])
    })

    test("finds Spoons in Spoons/ too", () => {
        const { spoons } = checkRepository(repoWith({ "Spoons/Good.spoon2": { "spoon.json": good, "init.js": "" } }))
        assert.deepEqual(spoons.map((s) => s.name), ["Good"])
    })

    test("reports what would stop Hammerspoon 2 loading a Spoon", () => {
        const { problems } = checkRepository(repoWith({
            "Bad.spoon2": { "spoon.json": { ...good, name: "Other", author: " ", minimumHSVersion: "1.x" } },
        }))
        const errors = problems.filter((p) => p.level === "error").map((p) => p.message)
        assert.ok(errors.some((m) => m.includes("no init.js")))
        assert.ok(errors.some((m) => m.includes("\"author\" must not be empty")))
        assert.ok(errors.some((m) => m.includes("minimumHSVersion")))
        assert.ok(errors.some((m) => m.includes("doesn't match") || m.includes("must match")))
    })

    test("warns about unknown fields and non-semver versions", () => {
        const { problems } = checkRepository(repoWith({ "Good.spoon2": { "spoon.json": { ...good, version: "v1", license: "MIT" }, "init.js": "" } }))
        assert.equal(problems.filter((p) => p.level === "warning").length, 2)
        assert.equal(problems.filter((p) => p.level === "error").length, 0)
    })
})

describe("generate-readme", () => {
    test("replaces only the text between the markers", () => {
        const readme = "# Mine\n\nIntro\n\n<!-- BEGIN SPOONS -->\nold\n<!-- END SPOONS -->\n\nFooter\n"
        const updated = update(readme, "NEW")
        assert.match(updated, /^# Mine\n\nIntro\n\n<!-- BEGIN SPOONS[^\n]*-->\n\nNEW\n\n<!-- END SPOONS -->\n\nFooter\n$/)
        assert.throws(() => update("no markers", "NEW"))
    })

    test("only puts an overview's text before its first heading in the README", () => {
        assert.equal(summary("Does things.\n\n### Details\n\nLots of them."), "Does things.")
        assert.equal(summary("Does things.\n\n```\n# not a heading\n```"), "Does things.\n\n```\n# not a heading\n```")
        assert.equal(summary("Just this."), "Just this.")
    })

    test("lists the example Spoon, with this repository in its example", () => {
        const markdown = render({ root: FIXTURES, slug: "someone/spoons", docs: "https://someone.github.io/spoons/" })
        assert.match(markdown, /\| \[Example\]\(#example\) \|/)
        assert.match(markdown, /source: "someone\/spoons"/)
        assert.match(markdown, /\(https:\/\/someone\.github\.io\/spoons\/Example\.html\)/)
    })

    test("links to the docs site above the list of Spoons, when there is one", () => {
        const markdown = render({ root: FIXTURES, slug: "someone/spoons", docs: "https://someone.github.io/spoons/" })
        assert.ok(markdown.indexOf("](https://someone.github.io/spoons/)**") < markdown.indexOf("| Spoon |"))
        assert.doesNotMatch(render({ root: FIXTURES, slug: null, docs: null }), /Read the documentation/)
    })
})

describe("eslint-plugin-spoon", () => {
    const tester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "commonjs" } })
    const filename = path.join(ROOT, "Test.spoon2", "init.js")
    const header = "/**\n * A test Spoon.\n * @example\n * hs.spoons.use(\"Test\", {})\n */\n"

    // Report each RuleTester case as a node:test test
    RuleTester.describe = describe
    RuleTester.it = test
    RuleTester.itOnly = test.only
    tester.run("valid-exports", plugin.rules["valid-exports"], {
        valid: [
            { code: "module.exports = {}", filename },
            { code: "const s = module.exports = { a: 1 }", filename },
            { code: "const s = module.exports = { a: 1 }\nfunction f() { s.a = 2 }", filename },
            { code: "const other = {}\nother.x = 1\nmodule.exports = {}", filename },
        ],
        invalid: [
            { code: "module.exports = () => {}", filename, errors: 1 },
            { code: "module.exports = {}\nmodule.exports.extra = 1", filename, errors: 1 },
            { code: "const obj = {}\nobj.start = function () {}\nmodule.exports = obj", filename, errors: 1 },
            { code: "const s = module.exports = {}\ns.extra = 1", filename, errors: 1 },
        ],
    })

    tester.run("no-reserved-exports", plugin.rules["no-reserved-exports"], {
        valid: [{ code: "module.exports = { message: 'hi' }", filename }],
        invalid: [{ code: "module.exports = { version: '1.0' }", filename, errors: 1 }],
    })

    tester.run("valid-hotkeys", plugin.rules["valid-hotkeys"], {
        valid: [{
            code: "module.exports = { bindings: { go() {}, stop: { released: () => {}, message: 'Stop' } }, defaultHotkeys: { go: [['cmd'], 'g'] } }",
            filename,
        }],
        invalid: [
            { code: "module.exports = { bindings: { go() {} }, bindHotkeys() {} }", filename, errors: 1 },
            { code: "module.exports = { bindings: { go: { message: 'Go' } } }", filename, errors: 1 },
            { code: "module.exports = { bindings: { go() {} }, defaultHotkeys: { went: [['cmd'], 'g'] } }", filename, errors: 1 },
            { code: "module.exports = { defaultHotkeys: { go: [['cmd'], 'g'] } }", filename, errors: 1 },
        ],
    })

    tester.run("lifecycle", plugin.rules.lifecycle, {
        valid: [
            { code: "module.exports = { start() {}, stop() {}, shutdown(reason) {} }", filename },
            { code: "module.exports = { show() {}, stop() {} }", filename },
        ],
        invalid: [
            { code: "module.exports = { start() {} }", filename, errors: 1 },
            { code: "module.exports = { start: true, stop() {} }", filename, errors: 1 },
        ],
    })

    tester.run("no-top-level-side-effects", plugin.rules["no-top-level-side-effects"], {
        valid: [
            { code: "const t = hs.timer.create(5, () => {})\nmodule.exports = { start() { t.start() } }", filename },
            { code: "const path = hs.appinfo.configDir\nmodule.exports = {}", filename },
        ],
        invalid: [
            { code: "hs.timer.doEvery(5, () => {})\nmodule.exports = {}", filename, errors: 1 },
            { code: "hs.hotkey.bind(['cmd'], 'x', () => {})\nmodule.exports = {}", filename, errors: 1 },
            { code: "const w = hs.application.addWatcher(() => {})\nmodule.exports = {}", filename, errors: 1 },
        ],
    })

    tester.run("overview", plugin.rules.overview, {
        valid: [{ code: `${header}module.exports = {}`, filename }],
        invalid: [
            { code: "module.exports = {}", filename, errors: 1 },
            { code: "/** A Spoon. */\nmodule.exports = {}", filename, errors: 1 },
            { code: "/**\n * A Spoon.\n * @example\n * hs.spoons.use(\"Other\")\n */\nmodule.exports = {}", filename, errors: 1 },
        ],
    })

    tester.run("documented-exports", plugin.rules["documented-exports"], {
        valid: [{
            code: `${header}/** Says hi. @param {string} who Who */\nfunction hi(who) {}\nmodule.exports = {\n  /** How loud. */\n  volume: 3,\n  _secret: 1,\n  hi,\n  bindings: { go: { pressed() {}, message: 'Go' } },\n}`,
            filename,
        }],
        invalid: [
            { code: `${header}module.exports = { volume: 3 }`, filename, errors: 1 },
            { code: `${header}/** Says hi. */\nfunction hi(who) {}\nmodule.exports = { hi }`, filename, errors: 1 },
            { code: `${header}module.exports = { bindings: { go() {} } }`, filename, errors: 1 },
        ],
    })
})

describe("check-template-updates", () => {
    test("reads the template's version from .github/spoons2-template.json", () => {
        const marker = readMarker()
        assert.match(marker.repository, /^[\w.-]+\/[\w.-]+$/)
        assert.ok(require("semver").valid(marker.version))

        const root = fs.mkdtempSync(path.join(os.tmpdir(), "marker-"))
        fs.mkdirSync(path.join(root, ".github"))
        fs.writeFileSync(path.join(root, ".github", "spoons2-template.json"), JSON.stringify({ repository: "a/b", version: "one" }))
        assert.throws(() => readMarker(root), /"version"/)
        fs.rmSync(root, { recursive: true })
    })

    test("finds the published releases newer than a version, oldest first", () => {
        const releases = [
            { tag_name: "v1.2.0" },
            { tag_name: "v1.0.0" },
            { tag_name: "v1.3.0", draft: true },
            { tag_name: "v1.1.0" },
            { tag_name: "v2.0.0-beta.1", prerelease: true },
            { tag_name: "nightly" },
        ]
        assert.deepEqual(newerReleases(releases, "1.0.0").map((r) => r.tag_name), ["v1.1.0", "v1.2.0"])
        assert.deepEqual(newerReleases(releases, "1.2.0"), [])
    })

    test("describes the releases and the files they changed", () => {
        assert.ok(isUsuallyYours("README.md"))
        assert.ok(isUsuallyYours("Example.spoon2/init.js"))
        assert.ok(isUsuallyYours("Spoons/Mine.spoon2/spoon.json"))
        assert.ok(!isUsuallyYours("tools/build.js"))

        const { title, body } = renderIssue({
            repository: "Hammerspoon/Spoons2Template",
            version: "1.0.0",
            releases: [
                { tag_name: "v1.1.0", body: "Faster builds.", published_at: "2026-12-01T10:00:00Z" },
                { tag_name: "v1.2.0", name: "1.2.0: new lint rule" },
            ],
            files: [
                { filename: "tools/build.js", status: "modified" },
                { filename: "Example.spoon2/init.js", status: "modified" },
                { filename: "tools/new.js", status: "added" },
            ],
            exists: (filename) => filename !== "Example.spoon2/init.js",
        })
        assert.equal(title, "Hammerspoon/Spoons2Template has updates: 1.0.0 → 1.2.0")
        assert.ok(body.startsWith(TAG))
        assert.match(body, /### \[v1\.1\.0\]\(https:\/\/github\.com\/Hammerspoon\/Spoons2Template\/releases\/tag\/v1\.1\.0\) \(2026-12-01\)\n\nFaster builds\./)
        assert.match(body, /### \[1\.2\.0: new lint rule\]/)
        assert.match(body, /_No release notes\._/)
        assert.match(body, /- `tools\/build\.js` \(modified\)\n- `tools\/new\.js` \(added\)/)
        assert.match(body, /- `Example\.spoon2\/init\.js` \(modified, not in this repository\)/)
        assert.ok(body.indexOf("tools/new.js") < body.indexOf("Example.spoon2/init.js"))
        assert.match(body, /git diff refs\/template-tags\/v1\.0\.0 refs\/template-tags\/v1\.2\.0 /)
    })

    test("says so when GitHub can't compare the versions", () => {
        const { body } = renderIssue({ repository: "a/b", version: "1.0.0", releases: [{ tag_name: "v1.1.0" }], files: null })
        assert.match(body, /couldn't compare v1\.0\.0 with v1\.1\.0/)
    })
})
