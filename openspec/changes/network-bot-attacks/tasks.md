# Tasks

## 1. Engine

- [x] 1.1 Add the numbers to `CFG` (`MIMIC_...`): attack time, rest, boost look-ahead, mass limits
- [x] 1.2 Shorten the boost check for network bots in `steer`; circled bots keep the long one
- [x] 1.3 Add the attack step to `mimicThink`: go for a worm
- [x] 1.4 Add circling to it with `coilPrey`, with its own rest time
- [x] 1.5 Keep the turn-round check on during an attack

## 2. Tests

- [x] 2.1 `tests/mind.test.js`: one test per scenario in the specs; each must fail without its rule
- [x] 2.2 Easy worlds play out identically to the release before; worlds on Normal and Hard replay exactly, also in Chrome
- [x] 2.3 Saving and loading in the middle of an attack works

## 3. Measure

- [x] 3.1 Repeat the table in design.md with the real engine, on worlds not used so far; stop and report if network bots live more than 15% or ordinary bots more than 10% shorter than today
- [x] 3.2 150 bots on Hard: time per step and survival, with more worlds than in the trial
- [x] 3.3 `tools/balance.js` on all levels

## 4. Playtest

- [x] 4.1 Local build with a switch for each of the three changes, never recording; the owner plays Normal and Hard
- [x] 4.2 Set the final numbers from that, drop what doesn't feel right, update this plan, remove the switches

## 5. Release

- [x] 5.1 Update `README.md`, `tools/neural/README.md` and `tools/neural/learn/README.md`
- [ ] 5.2 Raise `VERSION` in `sw.js`, run `node --test "tests/**/*.test.js"`, open the pull request, have it reviewed
- [ ] 5.3 The owner gave the OK to release after playing the local copy (2027-01-01), which has the same rules and numbers; check the published version on a real phone
- [ ] 5.4 Merge, then check the published game on all levels
