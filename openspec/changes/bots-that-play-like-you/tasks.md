# Tasks

**Nothing from groups 1 to 6 is pushed.** Pushing already publishes the network, and the owner decided to play it first. Work on a local branch `network-bots` from `main`, not on the prototype's branch. This takes precedence over merging without waiting for a playtest.

## 1. The network in the engine

- [x] 1.1 Copy `networks/network.json` to `networks/network-verdict-1.json`. Verify that both files are identical, that it is the one from 2026-12-31 12:12, and that `git status` shows nothing.
- [x] 1.2 Add `mind.js` from the prototype with the zoom of 1.40.0, and `WormEngine.useMind` (design 1). Verify with a test that `engine.js` alone makes no network bots and plays a seeded world exactly as before.
- [x] 1.3 Add `tools/neural/ship.js`, which writes `mind-data.js` from a network file, with a test for a valid and a damaged file. Verify that the test passes, that training writes no `mind-data.js`, and that `git status` doesn't list it.
- [x] 1.4 Add `tests/mind.test.js`: `mind.js` sees exactly what `see.js` sees and answers as `network.js` does, for every worm over 20 seconds of play (from `parity.js`), using a small made-up network so that it runs without `mind-data.js`. Verify that it passes, and fails when one number in `mind.js` is changed.

## 2. The bots

- [x] 2.1 Choose network bots when bots spawn (design 2). Verify with tests: 6 of 30 on Normal and Hard, 30 of 150, none on Easy, none among the starting giants, more as Survival adds bots, and the share is kept as they die.
- [x] 2.2 Let them steer (design 3), without the prototype's `ai.tally`. Verify with tests that they plan 10 times a second on both levels, turn away from a body in their way whatever the network says, and evade a cutter if they know how (all on Hard).
- [x] 2.3 Add the check for room to turn round (design 4) and turn `trap.js` into a test. Verify that with the check on, at least 80% get out of the dead ends, and that they check in about 40% and 60% of the seconds.
- [x] 2.4 Verify with a test that a seeded Easy world is identical with and without a network loaded.
- [x] 2.5 Find out why they die at the edge and fix it (design 5), with a regression test for the cause. Verify with `measure.js`, at least 100 deaths on Normal and on Hard, that at most 5% are at the edge, and that seconds per death stay near 65 on Normal and 130 on Hard; otherwise adjust the shares and note it in design.md.
- [x] 2.6 Save and load them (design 8). Verify with tests: the same bots are network bots after loading, `tests/fixtures/save-v1.json` still loads, any other value of the field is refused, and such a save loads without a network.
- [x] 2.7 Update `tools/balance.js` with a flag that loads the network, and the 150-bot test in `tests/simulation.test.js` so that it has network bots. Verify that both run and that the tick stays within the test's limit.

## 3. Exact replay

- [x] 3.1 Let `engineId()` cover `mind.js` and the network (design 7). Verify with tests: unchanged without a network, different with one, different again when one weight changes, and right when the network is loaded after the first call.
- [x] 3.2 Let `replay.js` load all three files from the working copy or one commit. Verify with a test on a temporary git repository that has a commit without `mind.js` and two with different networks.
- [x] 3.3 Replay all recordings in `recordings/`, one process per recording and 8 at a time. Verify that all 45 still match at every checkpoint.
- [x] 3.4 Load the network in `tests/browser/same-world.test.js` on both sides, and add a world that is continued from a save. Verify that Normal and Hard with network bots are identical in Chrome and in Node for 90 seconds.
- [x] 3.5 Record a run with network bots through the page in `tests/browser/recording.test.js`, export it and replay it in Node. Verify that every checkpoint matches.

## 4. What players see

- [x] 4.1 Draw the icon before the names of network bots, and remove the kill counts from all names. Update `tests/browser/tags.test.js` and `settings.test.js`. Verify that they pass, also with Show bot names off.
- [x] 4.2 Draw the yellow dots on the minimap, under the player's. Verify in `tests/browser/minimap.test.js` that only network bots have one, that Easy has none, and that they stay with Show bot names off and in the eye view.
- [x] 4.3 Look at screenshots of both, at desktop size and at 360×640. Verify that the icon can be told from the learning brain and the dots from the player's dot.
- [x] 4.4 After the owner's first playtest: a nerve in the skin's own colour with running signals and threads in the head, instead of the icon (design 9). Verify with `tests/browser/network-bots.test.js` that only network bots have it, that it stays with Show bot names off, that the signals stop while paused and that Low graphics has none; and with screenshots on pale, dark, yellow and neon skins.

## 5. Files, version and guides

- [x] 5.1 Add both files to `index.html` and to `FILES` in `sw.js`, and set `VERSION` to 1.41.0. Verify that `tests/browser/updates.test.js` plays offline with network bots, and that opening `index.html` from disk has them too.
- [x] 5.2 Update the README (names, minimap, bots, files), and the guide in `tools/neural/README.md` (status table, step 4, `ship.js`, and that a shipped network is public). Verify that every command in them runs as written.
- [x] 5.3 Add the new test files to `SECONDS` in `tests/shard.js`. Verify with `tests/shard.test.js`.

## 6. Playtest, before anything is pushed

- [x] 6.1 Run every test, as the five shards at the same time. Verify that all pass.
- [ ] 6.2 Check on a real phone, over the local network, that 150 bots on Hard play smoothly, and that names, nerves and dots are readable. Verify by writing down the frame rate next to that of 1.40.0. **Skipped for the release** (owner, 2027-01-01): not measured; check it afterwards.
- [x] 6.3 The owner plays Normal and Hard from disk, with recording off. Ask: do they feel like you? Are they too strong or too weak on each level? Do they boost too much or look clumsy at the edge? Are the nerve and the dots clear? Verify by noting the answers in design.md and dealing with them. Done 2027-01-01, see design.md.
- [x] 6.4 **Get the owner's explicit OK to publish the network.** Verify that they said so in as many words, after 6.3. Without it, stop here. Given on 2027-01-01: "yes, publish the network and release 1.41.0".

## 7. Release

- [x] 7.1 Take `mind-data.js` out of `.git/info/exclude` and commit everything. Verify that `mind-data.js` is in the commit, that it equals what `ship.js` makes from `networks/network-verdict-1.json`, that no recording or report is in the commit, and that `.github/scripts/check-version.sh origin/main` passes.
- [x] 7.2 Push, open the pull request with `Closes #260`, and run the `pr-reviewer` agent. Verify that the checks pass and that every finding is fixed or answered in the pull request.

## Workflow follow-up

- Squash-merge, and check that the published game shows 1.41.0 and has network bots. Done 2027-01-01: 6 of 30 on Normal and Hard, none on Easy.
- The main specs are already up to date (#262), so archive without syncing them again.
- Replay one recording made with 1.41.0 from the published game.
- Archive this change. The prototype's branch and worktree can go after that, once the owner agrees.
