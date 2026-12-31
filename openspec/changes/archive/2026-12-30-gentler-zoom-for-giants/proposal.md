# Proposal

## Why

Past about 100,000 mass the camera pulls back so far that a worm hardly looks bigger while everything else shrinks: at 300,000 a 1440×900 window shows 73% of the width of a 30-bot arena, and at 1,000,000 nearly all of it (97%). The curve is from #163, when worms rarely passed 50,000; since #204 they reach the hundreds of thousands. Issue: tamsler/wigglefeast#254.

## What Changes

- **Up to about 50,000 mass** (radius 65.5) the zoom stays exactly as it is.
- **Above that** the camera keeps zooming out, but much more slowly. 300,000 shows about as much as 100,000 does today.

| Mass | Arena width in view, today | After | Worm's width on screen |
|---|---|---|---|
| 50,000 | 50% | 50% | 52 px |
| 100,000 | 57% | 53% | 55 → 60 px |
| 300,000 | 73% | 58% | 58 → 73 px |
| 1,000,000 | 97% | 67% | 61 → 89 px |

The owner chose this curve from screenshots of the same frozen world.

Out of scope: the zoom power-up (still 0.62 times), the eye view and how far it sees, the menu's camera, worm sizes, and a zoom setting for the player.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gameplay`: *Camera zoom follows worm size* gets a gentler slope above radius 65.5, and new numbers for the largest worms.

## Impact

- `main.js`: the camera's target zoom, and a comment in the eye view that refers to it.
- `tests/browser/massive.test.js`: the zoom checks for sizes above 50,000.
- `sw.js`: `VERSION`.
- Recordings (#242) store the zoom with every update, so old and new ones keep replaying and stay usable for training. Games recorded from this version on show less of the arena above 50,000 mass, partway through the test set that started on 2026-12-30.
