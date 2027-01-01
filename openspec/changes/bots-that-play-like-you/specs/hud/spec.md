# Spec Delta

## ADDED Requirements

### Requirement: Network bots have a nerve in their skin
In the top view, a network bot (see network-bots) SHALL have a nerve along the middle of its body, in every skin: a fine line with short branches, in a lighter or darker shade of the skin's own colour, that fans out into thin threads in the head. No other worm SHALL have it. It SHALL stay inside the body. Over its head a network bot SHALL show only its name, like any other bot.

#### Scenario: Telling them apart
- **WHEN** a network bot and an ordinary bot are on screen
- **THEN** the network bot has the nerve, and the ordinary bot doesn't

#### Scenario: Easy
- **WHEN** a world is played on easy
- **THEN** no worm has the nerve

#### Scenario: Head off screen
- **WHEN** only part of a network bot's body is on screen
- **THEN** that part shows the nerve

### Requirement: Signals along the nerve
Signals of light SHALL run along a network bot's nerve from head to tail. They SHALL stop while the game is paused, and SHALL be left out in Low quality. The nerve and its signals SHALL only be drawn and SHALL NOT change how a world plays out.

#### Scenario: Paused
- **WHEN** the game is paused
- **THEN** the signals stand still

#### Scenario: Low quality
- **WHEN** Graphics quality is Low
- **THEN** network bots have the nerve, without signals running along it

### Requirement: Network bots on the minimap
As the one exception to showing no individual worms (see *Minimap shows worm density*), the minimap SHALL show each network bot as a small yellow dot, the same size for all of them, below the player's red-orange dot where they overlap.

#### Scenario: Dots for network bots only
- **WHEN** a world with 30 bots is played on hard
- **THEN** the minimap shows 6 yellow dots, at the heads of the network bots

#### Scenario: On top of each other
- **WHEN** a network bot's head is where the player is on the minimap
- **THEN** the player's red-orange dot is on top

## MODIFIED Requirements

### Requirement: Minimap shows worm density
The minimap SHALL show the arena edge, the player's position as a red-orange dot, and a density map of how densely other worms' bodies cover each part of the whole arena, in one colour whose strength grows with density and fine enough to tell nearby crowds apart. It SHALL NOT show a rectangle for the current view. It SHALL NOT show individual worms: no per-worm markers, no worm colours, and nothing that singles out large or leading worms. The player's own body SHALL NOT add to the shading.

#### Scenario: Crowded and empty areas
- **WHEN** many worms' bodies lie in one part of the arena and none in another
- **THEN** the minimap is clearly shaded over the crowded part and unshaded over the empty part

#### Scenario: Big worms are not singled out
- **WHEN** the biggest worm on the leaderboard, not a network bot, is alone in an otherwise empty area
- **THEN** the minimap shows it only as shading in the same colour as any other worm's body, with no marker or skin colour

#### Scenario: Nearby crowds stay apart
- **WHEN** two crowds of worms lie about 900 units apart with empty space between them
- **THEN** the minimap shows two shaded areas with a clearly dimmer gap between them

#### Scenario: Player still sees where they are
- **WHEN** a run is in progress
- **THEN** the minimap shows the player as a red-orange dot on top of the shading, with no view rectangle, and the player's body adds no shading

### Requirement: Reputation tags
Names over worms' heads SHALL NOT show kills: the leaderboard does. A bot that is currently retaliating against the player SHALL show its name in red-orange instead of the usual colour. Every worm's kill count SHALL be kept when a world is saved and loaded; which bot is retaliating SHALL NOT be saved.

#### Scenario: Recent killer
- **WHEN** a worm has made two kills, one of them more than a minute ago, and its head is on screen
- **THEN** its name shows no kills, and its leaderboard row, if it has one, shows 2

#### Scenario: The player's own name
- **WHEN** the player has made two kills
- **THEN** their name over their head shows no kills, and their leaderboard row shows 2

#### Scenario: Tag fades
- **WHEN** a worm with kills dies
- **THEN** its name goes with it, and the bot that replaces it starts with no kills

#### Scenario: Kills don't fade
- **WHEN** a minute passes without the worm making another kill
- **THEN** its kills on the leaderboard are still the same number

#### Scenario: No kills yet
- **WHEN** a worm has never killed
- **THEN** its name looks the same as that of a worm that has killed

#### Scenario: After loading
- **WHEN** a world is saved and loaded again
- **THEN** each worm has the same number of kills as before

#### Scenario: Someone is coming for you
- **WHEN** a bot holds a grudge against the player and is hunting them for it
- **THEN** that bot's name is drawn in red-orange while it does

### Requirement: Bot labels can be hidden
With Show bot names off, no bot SHALL have a label over its head: no name and no red-orange "coming for you" colour. The player's own name, the leaderboard, the minimap with its yellow dots, the nerves of network bots and everything else SHALL be unchanged.

#### Scenario: Names off
- **WHEN** Show bot names is off and bots are on screen
- **THEN** no bot has a name over its head, and the player's own name still shows in its usual colour

#### Scenario: A killer or a grudge
- **WHEN** Show bot names is off and a network bot, or a bot hunting the player for revenge, is on screen
- **THEN** it shows no name, and the network bot still has its nerve

#### Scenario: The leaderboard
- **WHEN** Show bot names is off
- **THEN** the leaderboard still lists every worm by name, with its kills and score

#### Scenario: Back on
- **WHEN** Show bot names is turned on again
- **THEN** bot names and the red-orange colour return at once
