# Tasks

## 1. The Advanced section

- [x] 1.1 Move the recording controls into a closed `<details>` below Help, styled like the rest of Settings, and close it whenever Settings opens (design decisions 1 and 3). Add browser tests to `tests/browser/settings.test.js` for *Advanced section*: closed from the menu and from the pause panel, opened and closed by a press, and its controls out of the tab order while closed. Verify that they pass.
- [x] 1.2 Let Space and Enter work on its line (design decision 2). Add a browser test for both keys, and for Esc and P with the focus on the line. Verify that it passes, and that the Space part fails without the change.
- [x] 1.3 Scroll the opened section into view (design decision 5). Add a check at 360 by 640 pixels to `tests/browser/layout.test.js`. Verify that it passes.
- [x] 1.4 Write the text on the closed line (design decision 4). Add a browser test to `tests/browser/recording-settings.test.js` for every row of the table and for switching recording on and off. Verify that it passes.

## 2. Tests and docs

- [x] 2.1 Let the existing browser tests in `recording.test.js` and `recording-settings.test.js` open the section the way a player does, through one helper in `tests/helpers/recording.js`. Verify that they pass with everything else in them unchanged.
- [x] 2.2 Say in the README and in `tools/neural/README.md` that **Record my games** and **Export recordings** are under **Settings**, **Advanced**. Verify by searching both for other mentions.

## 3. Release

- [x] 3.1 Set `VERSION` in `sw.js` to 1.43.0. Verify with `.github/scripts/check-version.sh origin/main`.
- [x] 3.2 Look at screenshots of Settings on a phone and a desktop size, closed and open, with and without recordings. Verify that nothing is cut off and the line reads well.
- [x] 3.3 Run every test (`node --test "tests/**/*.test.js"`), as the five shards at the same time. Verify that all pass.
- [ ] 3.4 The owner opens the section on a real phone. Verify by writing the answer in design.md.
- [ ] 3.5 Open the pull request with `Closes #267` and run the `pr-reviewer` agent. Verify that the checks pass and that every finding is fixed or answered.

## Workflow follow-up

- Squash-merge, then check the published game.
- Archive this change.
- Go on with #264, better attacks for network bots.
