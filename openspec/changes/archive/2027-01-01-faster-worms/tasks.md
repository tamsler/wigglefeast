# Tasks

## 1. Speed, turning and look-ahead

- [x] 1.1 Give each level its pace, and let the world apply it to the speed and the turn rate (design decisions 1 and 2). Add tests to `tests/engine.test.js` for every scenario of *Speed and turning*, and one that changing `settings.difficulty` in a running world doesn't change its speed. Verify that they pass, and that the turning circles at mass 15 and 10,000 are within 1% of 1.41.0's on every level.
- [x] 1.2 Make the bots' look-ahead follow the pace (design decision 3). Add a test to `tests/bots.test.js` for *Warning time*. Verify that it passes, and that it fails without the change.
- [x] 1.3 Verify that Easy is unchanged: on at least 5 seeds, an Easy world after 5 minutes has every worm at exactly the same place, heading and mass as in 1.41.0.
- [x] 1.4 Adapt the tests built for the old speed. In a trial with everything 25% faster, three scenes in `tests/bots.test.js` (two for #110, one for #149) and one in `tests/habits.test.js` (#135) failed. Run all engine and browser tests to find the rest. Verify for each changed scene that it still fails when the behavior it protects is removed.
- [x] 1.5 Check food at the highest speed: on Hard, boosting with the speed power-up, with and without a magnet. Add a test that food pulled in from ahead is eaten and not left behind. Verify that it passes; fix the pull if it doesn't.

## 2. Balance

- [x] 2.1 Compare Normal and Hard with 1.41.0 on the same seeds: at least 10 worlds of 5 minutes with 30 bots on each. Verify that ordinary and network bots live at least 90% of 1.41.0's seconds divided by the level's pace, and that at most 5% of deaths are at the edge. If not, stop and ask the owner.
- [x] 2.2 Measure the time per tick with 150 bots on Hard against 1.41.0, on the same seeds with nothing else running. Verify that it is at most 15% higher, and that `tests/simulation.test.js` passes.
- [x] 2.3 Replay a recording made before this change. Verify that it matches at every checkpoint.

## 3. Release

- [x] 3.1 Set `VERSION` in `sw.js` to 1.42.0, and say in the README's part on difficulty that worms are faster on Normal and Hard. Verify with `.github/scripts/check-version.sh origin/main`.
- [x] 3.2 Run every test (`node --test "tests/**/*.test.js"`), as the five shards at the same time. Verify that all pass.
- [x] 3.3 The owner plays the finished version on a real phone, on Normal and Hard, small and above 10,000 mass. Ask whether it is too fast to steer by touch and whether the step from Easy to Normal feels right. Verify by writing the answers in design.md.
- [x] 3.4 Open the pull request with `Closes #265` and run the `pr-reviewer` agent. Verify that the checks pass and that every finding is fixed or answered.

## Workflow follow-up

- Squash-merge, then check that the published game shows 1.42.0 and runs at each level's speed.
- Archive this change.
- Delete the test copy (branch `prototype/speed` and its folder) once the owner agrees.
- Go on with #264, better attacks for network bots, at the new speeds.
