## MODIFIED Requirements

### Requirement: The network steers
A network bot SHALL plan 10 times a second. Except while it attacks (see *Going for a worm* and *Circling a small worm*), its heading and whether it boosts SHALL come from the network instead of from goals of its own: it SHALL NOT retaliate, shadow or go for food by rule.

#### Scenario: Same pace on both levels
- **WHEN** a network bot plays for 10 seconds on normal and on hard
- **THEN** it plans about 100 times on each

#### Scenario: Nothing to attack
- **WHEN** no worm is near a network bot
- **THEN** its goal is the network's heading

#### Scenario: No grudges
- **WHEN** the player cuts off a network bot
- **THEN** its name doesn't turn red-orange, and it isn't more likely to go for the player than for any other worm

### Requirement: Safety comes before the network
A network bot SHALL reject headings that lead into other worms' bodies or the edge, whatever the network answers. Apart from its attacks, it SHALL use only its difficulty's defensive tactics, in the same shares as other bots: anticipating heads, reading other worms, evading cutters and escaping coils. Like other bots that know how to go head-on, it SHALL NOT evade a clearly smaller worm. When it evades or escapes, that SHALL replace the network's heading and any attack.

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
A network bot SHALL avoid headings from which it couldn't turn round a moment later, but only during part of the time: about 40% of the seconds on normal and 60% on hard, and always while it attacks. So it can be trapped, but not by every narrow gap.

#### Scenario: Lured into a dead end while careful
- **WHEN** food lies at the end of a passage too narrow to turn round in, and the bot is in a careful second
- **THEN** it doesn't go in

#### Scenario: Careful by level
- **WHEN** network bots with nothing to attack play for several minutes on normal and on hard
- **THEN** they are careful in about 40% of the seconds on normal and about 60% on hard

#### Scenario: Prey in a dead end
- **WHEN** a network bot goes for a worm in a passage too narrow to turn round in
- **THEN** it doesn't follow it in, in any second

## ADDED Requirements

### Requirement: Which network bots attack
Every network bot on hard SHALL attack. On normal, those that know a tactic which watches nearby heads SHALL, which is about 60% of them. They attack by going for a worm and by circling a small one.

#### Scenario: Gentler on normal
- **WHEN** a network bot on normal knows no tactic that watches nearby heads
- **THEN** it only follows the network

### Requirement: Going for a worm
A network bot that attacks SHALL pick a worm nearby, preferring close ones ahead of it, and keep trying to cut it off for a few seconds, then wait about two seconds before it goes for a worm again. It SHALL NOT pick shielded worms, worms far too small to be worth it or worms many times its own mass. It SHALL pick the player by the same rule as any other worm. It SHALL stop when the worm dies or gets far away.

#### Scenario: Stays on it
- **WHEN** a worm of similar mass passes near a network bot, and the network alone would turn away
- **THEN** the bot heads to cut it off and keeps at it for more than a second

#### Scenario: Lets go
- **WHEN** it has gone for a worm for the longest time allowed
- **THEN** it stops and doesn't go for a worm for about two seconds

#### Scenario: Attacked meanwhile
- **WHEN** a network bot goes for a worm and another worm lines up to cut it off on hard
- **THEN** it evades instead

#### Scenario: A circle in between
- **WHEN** it has just stopped going for a worm and a small worm is close enough to circle
- **THEN** it may start to circle it at once, and after a circle it may go for a worm at once

### Requirement: Circling a small worm
A network bot that attacks and whose body is long enough SHALL circle a nearby worm of at most half its mass and tighten the circle, for a few seconds at most. It SHALL NOT start while another worm near its own mass or bigger is close.

#### Scenario: A small worm close by
- **WHEN** a long network bot comes close to a worm of a tenth of its mass, with no other worm near
- **THEN** it goes round that worm's head at a shrinking distance

#### Scenario: A rival close by
- **WHEN** the same happens with another worm of its own mass close to it
- **THEN** it doesn't start to circle

### Requirement: Boosting when the way is clear
A network bot that wants to boost SHALL boost unless the path the boost would really take is blocked within about two thirds of a second.

#### Scenario: Something far ahead
- **WHEN** a network bot on hard wants to boost and the nearest body on its boosted path is more than a second and a half away
- **THEN** it boosts

#### Scenario: Something close ahead
- **WHEN** a body lies half a second ahead on its boosted path
- **THEN** it doesn't boost
