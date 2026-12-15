# Hammerspoon 2 Spoon Template

A starting point for publishing your own [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2) Spoons on GitHub. It holds as many Spoons as you like, and comes with:

- **An example Spoon**, [`Example.spoon2`](Example.spoon2), with settings, hotkey actions, `start()`, `stop()` and `shutdown()`, to copy and make your own, and [`TypeScriptExample.spoon2`](TypeScriptExample.spoon2), if you'd rather write yours in TypeScript.
- **Type declarations for your users**: each Spoon ships an `init.d.ts`, built from its code and comments, so people whose config is written in TypeScript get your Spoon's settings, methods and hotkey actions checked and autocompleted.
- **Linting**: checks that each `spoon.json` is one Hammerspoon 2 will load, ESLint for the JavaScript, and rules that check each Spoon is structured the way Hammerspoon 2 expects. An optional type check against Hammerspoon 2's API catches misspelled functions.
- **A generated README**: the list of Spoons below is written from the Spoons themselves, each time you push.
- **Generated docs**: a page for each Spoon, with its settings, hotkey actions and methods, published to GitHub Pages.
- **Updates from the template**: a weekly check opens an issue when the template has a new release, saying what's changed, so you can take the improvements you want.
- **Instructions for AI coding agents** in [`AGENTS.md`](AGENTS.md), with a skill for writing Spoons in [`.agents/skills`](.agents/skills/hammerspoon2-spoons/SKILL.md).

If you haven't written a Spoon before, read the [Spoons guide](https://www.hammerspoon.org/2/main/js/spoons-guide.html) first: it covers what a Spoon is, how Hammerspoon 2 loads one, and the conventions they follow.

## Using this template

1. Click **Use this template** on GitHub to make your own repository from it.
2. In your new repository's **Settings**:
   - **Pages**: set **Source** to **GitHub Actions**, so the docs workflow can publish.
   - **Actions › General › Workflow permissions**: choose **Read and write permissions**, so the README workflow can commit the updated README.
   - **General**: add the `hammerspoon2-spoon` topic, so your repository shows up in the [list of Spoons on GitHub](https://github.com/topics/hammerspoon2-spoon).
   - Delete `.github/workflows/release.yml`, which only the template uses.
3. Copy `Example.spoon2` to `YourSpoon.spoon2`, change the `name` in its `spoon.json` to match, and write your Spoon. Delete `Example.spoon2` when you no longer need it: the tooling doesn't depend on it, and the original stays [in the template](https://github.com/Hammerspoon/Spoons2Template/tree/main/Example.spoon2).
4. Replace everything above the list of Spoons in this README with your own introduction.

## Layout

```
YourSpoon.spoon2/        One directory per Spoon, at the top level or in Spoons/
  spoon.json             Its name, author, version and description
  init.js                Its code, starting with a /** */ comment that describes it
  init.d.ts              Its type declarations, built by `npm run build`
  init.ts                Its code instead, for a Spoon written in TypeScript (init.js is then
                         built from it too)
.github/workflows/       Lint, README, docs and template updates workflows
.github/spoons2-template.json
                         The version of the template you last took changes from
tools/                   The scripts those workflows run
schema/spoon.schema.json A JSON schema for spoon.json, for your editor
AGENTS.md                Instructions for AI coding agents
```

Each Spoon's `init.js` starts with a `/** */` comment: a description of the Spoon, in Markdown, and an `@example` showing `hs.spoons.use()`. Each setting, hotkey action and method it exports has its own `/** */` comment. These become the README's list of Spoons and the docs' pages, so there's nothing else to keep up to date. The README shows a Spoon's description up to its first heading (`### ...`), so reference material can go below one, and only appear in the docs. Leave `source` out of the examples: the README and docs add this repository's. See [`Example.spoon2/init.js`](Example.spoon2/init.js) for how it all looks.

## Working on your Spoons

You'll need [Node.js](https://nodejs.org) 22 or later. Then, in this directory:

```sh
npm install
npm run lint        # Check spoon.json files and the JavaScript
npm run typecheck   # Check the Spoons against Hammerspoon 2's API (downloads its types first)
npm run build       # Build each Spoon's init.d.ts, and the init.js of Spoons written in TypeScript
npm run readme      # Update the list of Spoons in README.md
npm run docs        # Build the docs into _site/
```

To try a Spoon while you work on it, load it straight from your copy of this repository with `path`, rather than installing it:

```js
hs.spoons.use("Example", {
    path: "~/src/my-spoons/Example.spoon2",
    hotkeys: "default",
    start: true,
})
```

Run `npm run build` after changing a Spoon, and commit what it builds: installing a Spoon copies its directory as it is, so its `init.d.ts` (and, for a Spoon written in TypeScript, its `init.js`) has to be in the repository. The Lint workflow fails if they're out of date.

### Writing a Spoon in TypeScript

Copy [`TypeScriptExample.spoon2`](TypeScriptExample.spoon2) instead of `Example.spoon2`. Its source is `init.ts`, which ends with `export = spoon` rather than setting `module.exports`, and `npm run build` compiles it, with strict type checking, to the `init.js` Hammerspoon 2 runs. Everything else is the same as for a Spoon written in JavaScript: the same `spoon.json`, `/** */` comments and conventions, which the README, docs and lint rules read from the compiled `init.js`. They don't see TypeScript's types, so the docs only show a setting's type when its default makes it clear. Edit `init.ts`, never `init.js`.

When you release a new version of a Spoon, update the `version` in its `spoon.json`: that's how `hs.spoons.update()` knows there's something new. Tag your releases, so people can pin a version with `ref`.

## Workflows

| Workflow | Runs on | What it does |
| --- | --- | --- |
| [Lint](.github/workflows/lint.yml) | Pull requests and pushes | Checks the `spoon.json` files and the JavaScript, and that the files `npm run build` builds are up to date. The type check runs too, but only warns, since it can complain about code that's fine. |
| [README](.github/workflows/readme.yml) | Pushes to `main` | Regenerates the list of Spoons below, and commits it if it's changed. |
| [Docs](.github/workflows/docs.yml) | Pushes to `main` | Builds the docs and publishes them to GitHub Pages. |
| [Template updates](.github/workflows/template-updates.yml) | Weekly | Opens an issue when the template has released something newer than the version you last took. See [Staying up to date](#staying-up-to-date-with-the-template). |
| [Release](.github/workflows/release.yml) | Pushes to `main` | Only used by the template itself: drafts a release when its version changes. |

## Staying up to date with the template

The template's tooling, workflows and instructions for AI agents improve over time, but a repository made from a template doesn't share its history, so nothing tells you. Instead, `.github/spoons2-template.json` records the version of the template you last took changes from, and once a week the Template updates workflow compares it with the template's [releases](https://github.com/Hammerspoon/Spoons2Template/releases). When there's a newer one, it opens an issue with the release notes, the files that changed, and the commands to apply the changes. It never changes anything itself: you choose what to take. The issue closes once you've taken the changes, which update the version in `.github/spoons2-template.json`, or set the version yourself to skip them. Run `npm run template-updates` to check by hand.

To be told about new releases straight away instead, choose **Watch › Custom › Releases** on [the template's page](https://github.com/Hammerspoon/Spoons2Template).

For the template's maintainers: to release, bump `version` in `.github/spoons2-template.json` in a pull request. When it's merged, the Release workflow drafts a release. Edit its notes to say what changed for repositories made from the template, and whether they should take it, then publish it.

<!-- BEGIN SPOONS: generated by tools/generate-readme.js, so don't edit between these markers -->

## The Spoons

📖 **[Read the documentation for all of these Spoons](https://www.hammerspoon.org/Spoons2Template/)**: every setting, hotkey action and method, with examples.

| Spoon | Version | What it does |
| --- | --- | --- |
| [Example](#example) | 1.0.0 | Reminds you to take a break every so often. |
| [TypeScriptExample](#typescriptexample) | 1.0.0 | Moves the focused window to half of its screen. Written in TypeScript. |

### Example

Shows a reminder to take a break every so often.

Once started, it shows an alert with `message` every `interval` minutes. The `remind` hotkey
shows one straight away, and `toggle` starts or stops the reminders. When your config is
reloaded, it remembers when the next reminder was due, so reloading doesn't restart the wait.

This is the template's example Spoon. Copy it, rename it and make it your own: it has the
parts most Spoons have (settings, hotkey actions, `start()`, `stop()` and `shutdown()`), laid
out the way this repository's README, docs and lint tooling expect.

```js
hs.spoons.use("Example", {
    source: "Hammerspoon/Spoons2Template",
    hotkeys: "default",
    start: true,
})

// or, configured:
hs.spoons.use("Example", {
    source: "Hammerspoon/Spoons2Template",
    config: { message: "Stand up and stretch!", interval: 45 },
    hotkeys: { remind: [["cmd", "alt", "ctrl"], "b"] },
    start: true,
})
```

[Documentation](https://www.hammerspoon.org/Spoons2Template/Example.html) · [Source](Example.spoon2) · Needs Hammerspoon 2 1.0.0-beta.5 or later

### TypeScriptExample

Moves the focused window to the left or right half of its screen, or makes it fill the screen.

This is the template's example of a Spoon written in TypeScript. `init.ts` is its source, and
`npm run build` compiles it to the `init.js` that Hammerspoon 2 runs, and writes the
`init.d.ts` that gives configs written in TypeScript its types. Edit `init.ts`, never
`init.js`, and run `npm run build` before you commit.

```js
hs.spoons.use("TypeScriptExample", {
    source: "Hammerspoon/Spoons2Template",
    hotkeys: "default",
})

// or, configured:
hs.spoons.use("TypeScriptExample", {
    source: "Hammerspoon/Spoons2Template",
    config: { gap: 8, duration: 0 },
    hotkeys: { left: [["cmd", "alt"], "left"], right: [["cmd", "alt"], "right"] },
})
```

[Documentation](https://www.hammerspoon.org/Spoons2Template/TypeScriptExample.html) · [Source](TypeScriptExample.spoon2) · Needs Hammerspoon 2 1.0.0-beta.5 or later

<!-- END SPOONS -->
