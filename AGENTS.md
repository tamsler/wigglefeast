# Working on Wigglefeast

Single-player snake-style browser game in plain HTML, CSS and JavaScript, with no build step and no dependencies. [README.md](README.md) lists the files and covers releasing and testing. This file covers how we work and what is easy to get wrong.

## Commands

- `node --test "tests/**/*.test.js"`: every test. Needs Node 22+ and Google Chrome.
- `node tests/shard.js 2/5`: one of the five parts CI runs. Running all five at the same time is the quickest full run, about 3 minutes.
- `.github/scripts/check-version.sh origin/main`: whether the committed changes need a new version.

## Rules the code depends on

- The game must keep working when `index.html` is opened from disk (`file://`).
- Saved data must stay compatible: `tests/fixtures/save-v1.json` must keep loading. Keep the `wormarena.` storage keys and the app ids `wigglefeast` and `worm-arena`.
- Escape anything from saves, imports or `localStorage` before it reaches `innerHTML`. Every github.io page of this account shares one origin.
- A world replays exactly from its seed. In world code in `engine.js`, use the world's `rng`, not `Math.random`, and the maths in `Exact`, not `Math.sin`, `Math.pow`, `**` and the like: their last digit differs between browsers and Node.
- A new file the game loads goes into `FILES` in `sw.js`, or offline play breaks.

## Workflow

- **Issue first.** Every change has a GitHub issue and lands through a branch and a pull request whose description says `Closes #N`.
- **Features** (label `needs-openspec`) are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec): propose (`/openspec-propose` in Claude Code), wait for the user to approve the plan, build (`/openspec-apply-change`), then archive after the merge (`/openspec-archive-change`). Bugs and chores skip this. The skills are not in this repo: install OpenSpec 2.5 or newer and run `openspec init --scope global --tools claude` once per computer (or name another tool).
- `openspec/specs/` describes how the game behaves now. Read the matching spec before changing behavior. Leave `openspec/changes/archive/` as it is.
- **Tests:** run them all before opening a pull request. Every bug fix gets a regression test: engine logic in `tests/engine.test.js`, bots in `tests/bots.test.js`, the page in `tests/browser/`, using the helpers in `tests/helpers/`.

## Review by another model

After opening a pull request, have a different model than the one that wrote it do the review: Sonnet 5.6, or Opus 5.5 if Sonnet wrote the change. It follows [.claude/agents/pr-reviewer.md](.claude/agents/pr-reviewer.md). In Claude Code, run the `pr-reviewer` agent, which uses Sonnet 5.6. For Opus 5.5, start `claude --agent pr-reviewer --model claude-opus-5-5` (Claude Code 2.1.280 or newer). In other tools, start a fresh session with one of these models and give it that file and the pull request number.

Check each finding yourself. Fix the real ones, and note the dismissed ones with a reason in the pull request.

## Merging and publishing

- Merging to `main` publishes the game to https://tamsler.github.io/wigglefeast/ through GitHub Pages.
- `main` only accepts pull requests that pass *Tests* and *Release version bumped*, for admins too. Never weaken a check to get a merge through.
- Claude may squash-merge its own pull request once the checks pass and the review is dealt with.
- A pull request that changes a shipped game file raises `VERSION` in `sw.js` (semver, never reused or lowered). Merging it tags the version and publishes a GitHub Release. Its tag can't be moved or reused.

## GitHub

- The repository belongs to the `tamsler` account. If `gh` is signed in to another account, use this one for single commands instead of switching: `GH_TOKEN=$(gh auth token --user tamsler) gh ...`
- Only GitHub's own actions are allowed, and each must be pinned to a full commit with the version in a comment. Dependabot updates them.
- Never commit secrets. Vulnerabilities are reported privately, see [SECURITY.md](.github/SECURITY.md).
