#!/usr/bin/env node
// Checks whether the template this repository was made from, Hammerspoon/Spoons2Template, has
// released anything newer than the version recorded in .github/spoons2-template.json, and says
// what's changed, so you can decide which of the changes you want. It never changes anything
// itself.
//
// Usage: node tools/check-template-updates.js [--issue]
//
// On its own, it prints what's changed. With --issue, as the Template updates workflow runs it,
// it opens an issue in this repository saying so (or updates the one it opened before), and
// closes it once the recorded version has caught up. That needs $GITHUB_TOKEN, with permission
// to write issues, and $GITHUB_REPOSITORY.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const semver = require("semver")
const { ROOT, repositorySlug } = require("./lib/discover")

const MARKER = ".github/spoons2-template.json"
const LABEL = "template update"
// Hidden in the issue's body, so the workflow can find the issue it opened before
const TAG = "<!-- spoons2-template-updates -->"
// GitHub's limit on an issue's body is 65,536 characters
const MAX_BODY = 60000

/**
 * Reads the template's repository and the version this repository last took from it.
 * @param {string} [root] The repository's root directory
 * @returns {{repository: string, version: string}}
 */
function readMarker(root = ROOT) {
    const file = path.join(root, MARKER)
    let json
    try {
        json = JSON.parse(fs.readFileSync(file, "utf8"))
    } catch (error) {
        throw new Error(`Couldn't read ${MARKER}: ${error.message}`, { cause: error })
    }
    if (typeof json.repository !== "string" || !/^[\w.-]+\/[\w.-]+$/.test(json.repository)) {
        throw new Error(`${MARKER}: "repository" should be the template's owner/name, such as "Hammerspoon/Spoons2Template"`)
    }
    if (typeof json.version !== "string" || !semver.valid(json.version)) {
        throw new Error(`${MARKER}: "version" should be a version number, such as "1.0.0"`)
    }
    return { repository: json.repository, version: semver.clean(json.version) }
}

/**
 * The published releases newer than `version`, oldest first. Drafts, prereleases and tags that
 * aren't version numbers are left out.
 * @param {{tag_name: string, draft?: boolean, prerelease?: boolean}[]} releases From GitHub's API
 * @param {string} version The version this repository last took
 */
function newerReleases(releases, version) {
    return releases
        .filter((release) => !release.draft && !release.prerelease)
        .filter((release) => semver.valid(release.tag_name) && semver.gt(release.tag_name, version))
        .sort((a, b) => semver.compare(a.tag_name, b.tag_name))
}

/**
 * Whether a changed file is one most repositories made from the template have replaced or
 * deleted: the example Spoons, and the README, whose introduction is the template's own.
 * @param {string} filename
 */
function isUsuallyYours(filename) {
    return filename === "README.md" || /(^|\/)[^/]+\.spoon2\//.test(filename)
}

/**
 * The issue's title and body, describing the releases since `version`.
 * @param {object} options
 * @param {string} options.repository The template's owner/name
 * @param {string} options.version The version this repository last took
 * @param {object[]} options.releases The newer releases, oldest first, from newerReleases()
 * @param {{filename: string, status: string}[] | null} options.files The files changed between
 *   the two versions, or null if GitHub couldn't compare them
 * @param {(filename: string) => boolean} [options.exists] Whether a file is in this repository
 * @param {string} [options.server] The GitHub server's address
 * @returns {{title: string, body: string}}
 */
function renderIssue({ repository, version, releases, files, exists = () => true, server = "https://github.com" }) {
    const latest = releases[releases.length - 1]
    const from = `v${version}`
    const to = latest.tag_name
    const templateURL = `${server}/${repository}`
    const lines = [
        TAG,
        `This repository was made from [${repository}](${templateURL}), and last took its changes at version ${version}, as recorded in \`${MARKER}\`. The template has had ${releases.length === 1 ? "a new release" : `${releases.length} new releases`} since. Have a look at what's changed, and take whichever changes you want: nothing has been changed for you.`,
        "",
        "## What's new",
        "",
    ]
    for (const release of releases) {
        const date = release.published_at ? ` (${release.published_at.slice(0, 10)})` : ""
        lines.push(`### [${release.name || release.tag_name}](${release.html_url || `${templateURL}/releases/tag/${release.tag_name}`})${date}`, "")
        lines.push((release.body || "").trim() || "_No release notes._", "")
    }

    lines.push("## Changed files", "")
    if (!files) {
        lines.push(`GitHub couldn't compare ${from} with ${to}. See [the template's commits](${templateURL}/commits) instead.`, "")
    } else {
        const describe = (file) => {
            const notes = [file.status]
            if (file.status !== "added" && !exists(file.filename)) notes.push("not in this repository")
            return `- \`${file.filename}\` (${notes.join(", ")})`
        }
        const tooling = files.filter((file) => !isUsuallyYours(file.filename))
        const yours = files.filter((file) => isUsuallyYours(file.filename))
        lines.push(`[Compare ${from} with ${to}](${templateURL}/compare/${from}...${to}).`, "")
        if (tooling.length) lines.push("The tooling, workflows and configuration:", "", ...tooling.map(describe), "")
        if (yours.length) {
            lines.push("The example Spoons and the template's README, which you've probably replaced with your own, so these changes may not matter to you:", "", ...yours.map(describe), "")
        }
        if (files.length >= 300) lines.push("GitHub only lists the first 300 changed files, so there may be more.", "")
    }

    lines.push(
        "## Taking the changes",
        "",
        "To apply all of them, except to the README and the example Spoons, run this in your copy of this repository:",
        "",
        "```sh",
        `git remote add template ${templateURL}.git  # the first time only`,
        "git fetch --no-tags template 'refs/tags/*:refs/template-tags/*'",
        `git diff refs/template-tags/${from} refs/template-tags/${to} -- . ':!README.md' ':!*.spoon2/*' | git apply --3way`,
        "```",
        "",
        "Fix any conflicts it reports, drop the changes you don't want, then run `npm install`, `npm run build`, `npm run lint` and `npm test`, and commit. To take just some files, list them after the `--` instead.",
        "",
        `The changes include \`${MARKER}\`'s new version, ${semver.clean(to)}. If you leave them out, set it yourself, so you aren't told about these releases again. This issue closes once it's ${semver.clean(to)} or later.`,
    )

    let body = lines.join("\n") + "\n"
    if (body.length > MAX_BODY) {
        body = body.slice(0, MAX_BODY) + `\n\n…cut short, as it was too long. See [the template's releases](${templateURL}/releases).\n`
    }
    return { title: `${repository} has updates: ${version} → ${semver.clean(to)}`, body }
}

/** Calls GitHub's REST API. Returns null for a 404. */
async function github(endpoint, { method = "GET", body } = {}) {
    const base = process.env.GITHUB_API_URL || "https://api.github.com"
    const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
    if (body) headers["Content-Type"] = "application/json"
    const response = await fetch(`${base}${endpoint}`, { method, headers, body: body && JSON.stringify(body) })
    if (response.status === 404) return null
    if (!response.ok) {
        throw new Error(`GitHub's API said ${response.status} ${response.statusText} to ${method} ${endpoint}: ${await response.text()}`)
    }
    return response.status === 204 ? {} : response.json()
}

/** Finds the issue this script opened before, if it's still open. */
async function findIssue(slug) {
    const issues = await github(`/repos/${slug}/issues?state=open&labels=${encodeURIComponent(LABEL)}&per_page=100`)
    return (issues || []).find((issue) => !issue.pull_request && (issue.body || "").startsWith(TAG)) || null
}

async function main() {
    const manageIssue = process.argv.includes("--issue")
    const { repository, version } = readMarker()
    const slug = process.env.GITHUB_REPOSITORY || repositorySlug()
    if (slug && slug.toLowerCase() === repository.toLowerCase()) {
        console.log(`This is the template, ${repository}, so there's nothing to check`)
        return
    }

    const releases = newerReleases(await github(`/repos/${repository}/releases?per_page=100`) || [], version)
    if (!releases.length) {
        console.log(`Up to date with ${repository}: no releases newer than ${version}`)
        if (manageIssue) {
            const issue = await findIssue(slug)
            if (issue) {
                await github(`/repos/${slug}/issues/${issue.number}/comments`, { method: "POST", body: { body: `Up to date with ${repository} ${version}, so closing this.` } })
                await github(`/repos/${slug}/issues/${issue.number}`, { method: "PATCH", body: { state: "closed", state_reason: "completed" } })
                console.log(`Closed #${issue.number}`)
            }
        }
        return
    }

    const latest = releases[releases.length - 1].tag_name
    const comparison = await github(`/repos/${repository}/compare/v${version}...${latest}`)
    const { title, body } = renderIssue({
        repository,
        version,
        releases,
        files: comparison ? comparison.files || [] : null,
        exists: (filename) => fs.existsSync(path.join(ROOT, filename)),
        server: process.env.GITHUB_SERVER_URL,
    })

    if (!manageIssue) {
        console.log(`# ${title}\n\n${body.slice(TAG.length + 1)}`)
        return
    }
    if (!slug) throw new Error("Set $GITHUB_REPOSITORY to this repository's owner/name")
    const issue = await findIssue(slug)
    if (!issue) {
        if (!await github(`/repos/${slug}/labels/${encodeURIComponent(LABEL)}`)) {
            await github(`/repos/${slug}/labels`, { method: "POST", body: { name: LABEL, color: "c5def5", description: `New releases of ${repository}` } })
        }
        const created = await github(`/repos/${slug}/issues`, { method: "POST", body: { title, body, labels: [LABEL] } })
        console.log(`Opened #${created.number}: ${title}`)
    } else if (issue.title !== title || issue.body !== body) {
        await github(`/repos/${slug}/issues/${issue.number}`, { method: "PATCH", body: { title, body } })
        console.log(`Updated #${issue.number}: ${title}`)
    } else {
        console.log(`#${issue.number} is up to date: ${title}`)
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message)
        process.exitCode = 1
    })
}

module.exports = { readMarker, newerReleases, isUsuallyYours, renderIssue, MARKER, TAG }
