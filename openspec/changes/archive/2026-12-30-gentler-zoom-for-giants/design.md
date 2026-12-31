# Design

## Context

See proposal.md for the motivation. `targetZoom` in `main.js` divides the starting zoom by `1 + (r − 14) / 35`. Radius grows with mass to the power 0.3 and never flattens, so the worm's width on screen levels off near 60 px while the view keeps widening. The engine never reads the zoom, so worlds replay the same whatever the camera does.

## Goals / Non-Goals

**Goals:**
- No jump in zoom where the slope changes, and never zooming in as a worm grows.

**Non-Goals:**
- Changing how fast the camera eases to a new zoom.

## Decisions

**A second, gentler slope from radius 65.5.** The divisor becomes `1 + (min(r, 65.5) − 14) / 35 + max(0, r − 65.5) / 100`. Zoom relative to a new worm: 0.38 at 100,000 mass, 0.35 at 300,000 and 0.30 at 1,000,000 (today 0.35, 0.28 and 0.21).

Alternatives considered:
- *Start at about 20,000 mass (radius 52):* 0.38 at 300,000. It changes sizes nobody complained about and undoes much of #163 there.
- *Stop zooming out at a fixed size:* simpler, but the largest worms would fill more and more of the screen.
- *A larger divisor everywhere:* undoes #163 for ordinary worms.

**The eye view keeps its own scale.** `renderEye` works out how far it sees from the old formula, capped at 4. It was not part of the complaint, so only the comment that ties it to the top view changes.

## Risks / Trade-offs

- [A giant sees less and has less time to react] → The turning circle at 300,000 is about 130 units (320 when boosting), and the shorter half of the view is about 1,300 on a 1440×900 window and 1,120 on an upright phone.
- [Pellets are drawn larger, which costs time in software rendering] → Fewer are in view; the frame-time test at 1,000,000 mass checks it.
- [The test that 100,000 is at least 5% further out than 50,000 would pass or fail by chance: the new ratio is 0.95] → Check it against the ratio the formula gives instead.

## Migration Plan

Nothing is stored, so nothing migrates. To undo it, publish the old formula as a higher version.
