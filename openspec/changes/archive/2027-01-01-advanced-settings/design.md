# Design

## Context

See proposal.md for why. Settings is one scrolling panel in `index.html` with the sections Graphics, Arena, Sound, Recording and Help, then Back. `syncRecordings()` in `main.js` writes the recording status whenever `recorder.info` changes, and `syncSettingsScreen()` shows the chosen values. Nothing in the game folds away yet.

## Goals / Non-Goals

**Goals:**
- Players who don't record see one quiet line.
- Nobody is recorded, or has recordings that fail, without Settings showing it at a glance.

**Non-Goals:**
- A general system for folding sections.
- Any change to the recorder.

## Decisions

### 1. The browser's own `<details>`
The section is a `<details>` with a `<summary>`, after Help and before Back. It brings opening, closing, keyboard use and screen reader support, and keeps closed controls out of the tab order. The recording controls move inside with their ids unchanged, so the code behind them stays as it is. The line is 40 pixels high, about as tall as the buttons, for touch.

*Alternative:* a button that toggles a class. Rejected: the same behavior would have to be written by hand.

### 2. Space on the line
Outside a run, the game's key handler leaves Space alone only on buttons and links, and otherwise takes it for boosting. Without a change, Space would do nothing on the Advanced line. `summary` joins that list, and the one for Enter.

### 3. Closed every time
`openSettings()` closes the section, and nothing is saved. Remembering it would take a new setting for very little, and the closed line already says what matters.

### 4. What the closed line says
`syncRecordings()` writes the text next to "Advanced", in this order:

| State | Text |
|---|---|
| Recording on, not available in this browser | recording not available |
| Recording on, storage full | recording storage full |
| Recording on, last one not saved | last recording not saved |
| Recording on | recording on · 2 recordings |
| Recording off, some stored | 2 recordings |
| Recording off, none stored | nothing |

The number is left out when there are none. The text has to follow the switch as well, so the switch calls `syncRecordings()` too. While the section is open, the text stays: hiding it would make the line jump.

### 5. Bringing the opened part into view
The section is at the bottom of a panel that scrolls on phones, so what opens can be out of sight. When it opens, the panel scrolls just far enough to show it, without animation.

## Risks / Trade-offs

- **[The owner needs one more press to export]** → Accepted by the owner.
- **[Someone who reads an older guide looks for "Recording"]** → The closed line mentions recording as soon as it is in use, and the README and the training guide say where the switch is.
- **[`<details>` looks different in each browser]** → The marker is drawn by the game's own styles. The layout test covers a phone and a desktop size.

## Phone check

The owner tried it on their phone on 2027-01-01: it "works well", and they asked for the release.

## Migration Plan

Release 1.43.0. Settings and recordings are stored as before, so going back needs nothing special.
