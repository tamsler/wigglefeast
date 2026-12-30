# Tasks

## 1. Examples

- [x] 1.1 Create `tools/neural/see.js`: what a player sees, as numbers. Verify with tests in a new `tests/neural.test.js`: a body, the wall, food and a head each show up in the right direction; a worm outside the window changes nothing; a mirrored world gives mirrored numbers; a head crossing to the left differs from one crossing to the right; the player's own turning and boosting change nothing.
- [x] 1.2 Create `tools/neural/examples.js`: replay a recording and collect examples with the answers of the player and of a Hard bot. Verify with tests: 10 per second of game time, the heading half a second later is right, every checkpoint still matches; the bot answers as a Hard bot in a recording played on Easy, and gives the same answers each time; and a recording that differs, has no engine, is in eye view or is there twice is left out with its reason.
- [x] 1.3 Replay recordings in parallel and keep their examples in `networks/examples/`. Verify with tests that a second run replays nothing, that changed code or a damaged file rebuilds them, and that the results are the same with and without workers.

## 2. The network

- [x] 2.1 Create `tools/neural/network.js`: the network, its training, writing and reading it. Verify with tests: the computed slopes match measured ones, it learns a simple rule, the same seed gives the same network, and a written network answers the same after reading.
- [x] 2.2 Split by run, and choose how long to train without the tested runs. Verify with tests that no run, in any of its parts, is on both sides of a split.

## 3. The verdict

- [x] 3.1 Create `tools/neural/train.js`: the command, the comparisons, the report and the verdict by the bar in the design. Verify with tests on made-up examples: a learnable rule gives "go on", moves without a pattern never do, too few runs and an unclear result give "record more", and the network and the bot get the same score for the same answers.
- [x] 3.2 Add `networks/` to `.gitignore`. Verify that git reports no new files after a training.

## 4. The guide and acceptance

- [x] 4.1 Update `tools/neural/README.md`: training as a working step, how to read the report, and the bar. Verify by following it exactly as written.
- [ ] 4.2 Train on the real recordings there are, and put the report's numbers in the pull request.
- [x] 4.3 Add `tests/neural.test.js` to `SECONDS` in `tests/shard.js`, and run `node --test "tests/**/*.test.js"` as the five shards at the same time. Verify that every test passes, and with `.github/scripts/check-version.sh origin/main` that no new version is needed.

## Workflow follow-up

- Open the pull request with `Closes #244`, run the `pr-reviewer` agent (Sonnet 5.6), deal with its findings, and merge once the checks pass.
- After the merge, run `/opsx:archive`.
- If the verdict is to go on, open the issue for bots that use the network.
