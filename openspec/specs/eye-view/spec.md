# eye-view Specification

## Purpose
A first-person way to see the arena: from inside the player's worm's head, looking where it is heading, with mirrors to see what is beside and behind it.

## Requirements

### Requirement: Switching views
During a run, pressing V SHALL switch between the top view and the eye view. It SHALL NOT act while the game is paused, while the player is typing in a text field, while Ctrl, Cmd or Alt is held, or when the key is auto-repeating. Each switch SHALL briefly confirm the new view on screen.

#### Scenario: Into eye view
- **WHEN** the player presses V during a run in the top view
- **THEN** the game shows the eye view and a short "Eye view" message

#### Scenario: Back to the top view
- **WHEN** the player presses V again
- **THEN** the game shows the top view, exactly as it looks without eye view, and a short "Top view" message

#### Scenario: Holding V
- **WHEN** the player holds V down
- **THEN** the view switches once, not back and forth

### Requirement: Eye view only during a run
The eye view SHALL show only while the player's worm is alive in a run, including while paused. When the worm dies or the run ends, the game SHALL return to the top view. A new run SHALL always start in the top view; the choice SHALL NOT be stored.

#### Scenario: Death in eye view
- **WHEN** the player's worm dies while in eye view
- **THEN** the death screen shows over the top view

#### Scenario: Pausing in eye view
- **WHEN** the player pauses while in eye view
- **THEN** the pause panel shows over the eye view, and resuming continues in eye view

#### Scenario: Next run
- **WHEN** the player starts a new run after using eye view
- **THEN** the run starts in the top view

### Requirement: Fallback without 3D support
When the browser cannot draw the eye view, pressing V SHALL keep the top view and briefly say that eye view is unavailable. Nothing else in the game SHALL change, and no error SHALL be raised.

#### Scenario: Browser without WebGL 2
- **WHEN** the player presses V in a browser without WebGL 2
- **THEN** the top view stays and a short message says eye view needs WebGL 2

### Requirement: What the eye view shows
The eye view SHALL show the arena from just above the middle of the player's head, looking the way the worm is moving, so the camera rises as the worm grows. It SHALL show:
- other worms as round, ridged bodies in their skin's colours, with eyes on their heads;
- food and power-ups as small glowing orbs in their colours;
- the floor, fading into fog and sky in the distance;
- the arena's edge as a glowing wall.

#### Scenario: A bot ahead and to the right
- **WHEN** a bot is ahead of the player's worm and to its right
- **THEN** the bot appears in the right half of the screen, not mirrored

#### Scenario: A worm crossing in front
- **WHEN** a bot crosses in front of the player, heading to the player's right
- **THEN** its head, with its eyes, is at the right-hand end of its body, and it hides what is behind it

#### Scenario: Own head
- **WHEN** the eye view is on
- **THEN** the player's own head and eyes do not block the view

### Requirement: Mirrors
In the eye view, a rear-view mirror SHALL show at the top centre, and a side mirror on each side of the screen at mid-height. They SHALL show the 3D world behind, behind-left and behind-right, flipped left to right as real mirrors are, from the top of the player's head. They SHALL leave out the first few body widths of the player's own body behind the head, so it cannot fill them.

#### Scenario: Bot behind
- **WHEN** a bot is a few hundred units directly behind the player's worm
- **THEN** it shows in the rear-view mirror

#### Scenario: Bot behind and to the left
- **WHEN** a bot is behind the player's worm and to its left
- **THEN** it shows in the left mirror

#### Scenario: Top view
- **WHEN** the top view is on
- **THEN** no mirrors show

### Requirement: Lane guide
In the eye view, the floor ahead of the player's worm SHALL show a semi-transparent lane: two lines as far apart as the worm is wide, with chevrons between them pointing straight ahead. The lane SHALL fade out ahead and widen as the worm grows. Worms in front SHALL hide it, and the mirrors SHALL NOT show it.

#### Scenario: Judging a gap
- **WHEN** the eye view is on and a worm lies across the path ahead
- **THEN** the lane's lines run up to it, one body width apart, and the worm hides the part of the lane behind it

### Requirement: Game messages in eye view
While the eye view is on, the short messages near the top of the screen SHALL show below the rear-view mirror, not over it. The minimap, leaderboard, score and power-up badges SHALL keep their places.

#### Scenario: Power-up message
- **WHEN** the player collects a power-up in eye view
- **THEN** its message shows below the rear-view mirror

### Requirement: Eye view performance
The eye view SHALL keep the game playable at the frame rate of the top view on a desktop computer with a graphics processor, at full-screen window sizes. With the top view on, the eye view SHALL cost nothing.

#### Scenario: Full-screen laptop
- **WHEN** eye view is on in a full-screen window, about 1728×1117, on a laptop with a graphics processor, near the biggest bot
- **THEN** the game runs at about 60 frames per second
