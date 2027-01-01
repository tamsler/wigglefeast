# network-bots Specification

## Purpose

Bots that steer with a small network trained on a real player's recorded games, so that some opponents play like a person instead of by rules.

## Requirements

### Requirement: How many network bots
On normal and hard, one in five of the bots the world keeps, rounded, SHALL be network bots, including the extra bots of Survival. On easy there SHALL be none. Starting giants SHALL NOT be network bots. When network bots die, the bots that replace them SHALL bring the share back.

#### Scenario: Default world
- **WHEN** a new world with 30 bots is created on normal or hard
- **THEN** 6 of them are network bots, and none of those is a starting giant

#### Scenario: Easy
- **WHEN** the same seeded world runs on easy in the release before network bots and in this one
- **THEN** the worlds are identical

#### Scenario: One dies
- **WHEN** a network bot dies and its replacement has spawned
- **THEN** the world has as many network bots as before

#### Scenario: Survival grows
- **WHEN** a Survival run on hard with 30 configured bots has grown to 45 bots
- **THEN** 9 of them are network bots

#### Scenario: A world from an earlier release
- **WHEN** a normal world saved by an earlier release is loaded
- **THEN** its bots go on as ordinary bots, and replacements become network bots until the share is reached

### Requirement: The network steers
A network bot SHALL plan 10 times a second. Its heading and whether it boosts SHALL come from the network instead of from goals of its own: it SHALL NOT hunt, retaliate, coil, shadow or go for food by rule.

#### Scenario: Same pace on both levels
- **WHEN** a network bot plays for 10 seconds on normal and on hard
- **THEN** it plans about 100 times on each

#### Scenario: No grudges
- **WHEN** the player cuts off a network bot
- **THEN** its name doesn't turn red-orange, and it doesn't start hunting the player

### Requirement: Safety comes before the network
A network bot SHALL reject headings that lead into other worms' bodies or the edge, whatever the network answers. Of its difficulty's tactics it SHALL use only the defensive ones, in the same shares as other bots: anticipating heads, reading other worms, evading cutters and escaping coils. Like other bots that know how to go head-on, it SHALL NOT evade a clearly smaller worm, because it would win that collision. When it evades or escapes, that SHALL replace the network's heading.

#### Scenario: A body in the way
- **WHEN** the network answers with a heading that another worm's body blocks, and another heading is clear
- **THEN** the bot takes a clear heading

#### Scenario: Cut off on hard
- **WHEN** a worm that isn't clearly smaller lines up to cut off a network bot on hard
- **THEN** the bot evades it, whatever the network answers

#### Scenario: Turning back at the edge
- **WHEN** a network bot runs along the edge and the network asks it to turn back
- **THEN** it doesn't turn through the edge

#### Scenario: Boosting near the edge
- **WHEN** the network wants to boost and the boost would carry the bot into the edge
- **THEN** the bot doesn't boost

### Requirement: Careful some of the time
A network bot SHALL avoid headings from which it couldn't turn round a moment later, but only during part of the time: about 40% of the seconds on normal and 60% on hard. So it can be trapped, but not by every narrow gap.

#### Scenario: Lured into a dead end while careful
- **WHEN** food lies at the end of a passage too narrow to turn round in, and the bot is in a careful second
- **THEN** it doesn't go in

#### Scenario: Careful by level
- **WHEN** network bots play for several minutes on normal and on hard
- **THEN** they are careful in about 40% of the seconds on normal and about 60% on hard

### Requirement: Only what a player would see
The network SHALL be given only what a player with this worm would see in a window of ordinary desktop size, at the camera zoom for its size, and the worm's own state. It SHALL NOT be given any worm's steering input or whether a worm is the player's.

#### Scenario: Outside the window
- **WHEN** a worm moves just outside what such a window would show
- **THEN** the network's answer is the same as without that worm

#### Scenario: The player is no different
- **WHEN** the player's worm is swapped for a bot's worm with the same body
- **THEN** the network's answer is the same

### Requirement: Saved with the world
A saved world SHALL keep which bots are network bots. A world with network bots SHALL also load where no network is available; they then play as ordinary bots.

#### Scenario: Save and load
- **WHEN** a world with network bots is saved and loaded
- **THEN** the same bots are network bots

#### Scenario: A damaged save
- **WHEN** a save marks a network bot with anything but the expected value
- **THEN** it is refused like any other damaged save

### Requirement: Worlds with network bots replay exactly
A world with network bots SHALL play out identically from the same state, seed and inputs in every JavaScript engine the game runs on.

#### Scenario: Chrome and Node
- **WHEN** the same seeded world with network bots runs for 90 seconds in Chrome and in Node with the same inputs
- **THEN** every worm has exactly the same position, heading and mass in both

### Requirement: Recordings name their network
A recording SHALL identify the network it was made with together with the engine. The replay tool SHALL replay it only with that pair, taken from the project's history if needed, and SHALL say so if it can't find it. Recordings from before network bots SHALL still replay.

#### Scenario: A newer network
- **WHEN** a recording was made with an earlier network than the one in the working copy
- **THEN** the tool replays it with the engine and network of the earlier release, and every checkpoint matches

#### Scenario: From before network bots
- **WHEN** a recording made with 1.39.0 or 1.40.0 is replayed
- **THEN** every checkpoint matches

### Requirement: The network ships with the game
The network SHALL be part of the game's files, so network bots also play offline and when the page is opened from disk. The game SHALL NOT change it or send anything because of it.

#### Scenario: Offline
- **WHEN** an installed player starts a hard world with no network connection
- **THEN** it has network bots

#### Scenario: From disk
- **WHEN** `index.html` is opened from disk and a hard world starts
- **THEN** it has network bots
