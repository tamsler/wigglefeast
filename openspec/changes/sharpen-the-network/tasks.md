# Tasks

## 1. The network

- [x] 1.1 Add the three blocks of the close view to `see.js`. Verify with tests: each shows up in the right direction, a small change nearby changes them more than the same change far away, only big pieces count as big, mirrored worlds still give mirrored numbers, and nothing outside the window counts.
- [x] 1.2 Let three networks answer together in `judge.js`, and write and read them as one file. Verify with tests: the answer is that of the averaged chances, and a file answers the same after reading.

## 2. The fair test

- [x] 2.1 Keep the date of each run in its examples, and split old and new runs. Verify with tests: old runs are never judged, new runs are never judged by a network trained on them, and the least runs and minutes apply to the new ones alone.
- [x] 2.2 Judge new runs in fixed steps of 10 runs and 60 minutes, oldest first, and hide everything in between. Verify with tests: neither the report nor the returned values hold results for runs after the last complete step, adding such runs leaves the verdict and its numbers the same, and the report says what is missing.

## 3. The guide and acceptance

- [x] 3.1 Update `tools/neural/README.md`: how the network works, the close view, the date and why, and the example report. Verify by following it exactly as written.
- [ ] 3.2 Train on the real recordings and put the report in the pull request.
- [x] 3.3 Run `node --test "tests/**/*.test.js"` as the five shards at the same time. Verify that every test passes, and with `.github/scripts/check-version.sh origin/main` that no new version is needed.

## Workflow follow-up

- Open the pull request with `Closes #245` after the one for #244 is merged, run the `pr-reviewer` agent (Sonnet 5.6), deal with its findings, and merge once the checks pass.
- After the merge, run `/opsx:archive`. Archive the change for #244 first, because this one modifies one of its requirements.
- When there are enough new games, run the training for the verdict.
