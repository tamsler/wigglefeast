# Proposal

## Why

Most players will never train bots, but the recording controls take up a whole section of Settings: an explanation, a switch and two buttons, one of them a red **Delete** (tamsler/wigglefeast#267). That is clutter, and it can make people wonder whether the game is recording them. The owner wants it out of the way, but not hidden completely.

## What Changes

- **A new Advanced section** at the bottom of Settings holds everything about recording: the explanation, the switch, how much is stored, Export and Delete.
- **It starts closed** every time Settings opens. Pressing its line opens and closes it, by touch, mouse or keyboard.
- **The closed line says what is going on:** that recording is on, how many recordings are stored, or that something is wrong, such as full storage. For a player who has never recorded, it says just "Advanced".
- Release 1.43.0.

Out of scope:
- **Recording itself.** What is recorded, when and where it is kept stay as they are. So do everyone's on/off choice and stored recordings.
- **The 🧠** and everything about bots learning the player's habits.
- **Hiding recording completely,** behind a key or a link. It should stay easy to find, also on a phone.
- **Moving other settings into Advanced.**

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `settings`: a new requirement for the Advanced section; *Record my games setting* moves into it.

## Impact

- **Code:** `index.html`, `style.css` and `main.js` (the closed line, and Space on the section's line), and `sw.js` (version).
- **Players who record** need one more press to export or to switch recording off.
- **Docs:** the README and the training guide (`tools/neural/README.md`) say where the switch is.
- **Tests:** browser tests that press the recording controls have to open the section first.
