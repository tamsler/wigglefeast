# Tasks

## 1. Camera

- [x] 1.1 Add the gentler slope above radius 65.5 to `targetZoom` in `main.js` and update its comment; in `tests/browser/massive.test.js`, use the new formula in the #163 test, add 300,000 (about 0.35) and change 1,000,000 to about 0.30. Verify the test fails with the old formula and passes with the new one.
- [x] 1.2 In the test that the camera keeps zooming out past 10,000, compare 100,000 with 50,000 using the ratio the formula gives (about 0.95) instead of a limit that sits right on it; verify it passes on repeated runs and would fail if the camera stopped zooming out at 50,000.
- [x] 1.3 Correct the eye view's comment about how far it sees, leaving its behavior alone; verify the eye view tests pass.

## 2. Release

- [x] 2.1 Raise `VERSION` in `sw.js` to 1.40.0; verify with `.github/scripts/check-version.sh origin/main` after committing.
- [x] 2.2 Run every test, as the five parts of `tests/shard.js` side by side (together they are `node --test "tests/**/*.test.js"`); verify they all pass, including the frame times at 1,000,000 mass.

## Workflow follow-up

- Open the pull request with `Closes #254`, run the `pr-reviewer` agent, deal with its findings, then squash-merge once *Tests* and *Release version bumped* pass.
- After the merge, archive the change with `/opsx:archive`.
