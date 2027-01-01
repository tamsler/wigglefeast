# Spec Delta

## MODIFIED Requirements

### Requirement: Bot behaviour
Each bot SHALL re-plan its heading several times per second, choosing among candidate headings by its goal (nearby food weighted by value and distance, power-ups, a hunted worm, fresh remains, or a wander point; for network bots, the network's answer, see network-bots) and rejecting headings that lead into other worms' bodies, the path a nearby head is about to cover (for bots that anticipate), or the arena edge.

#### Scenario: Obstacle ahead
- **WHEN** another worm's body lies across a bot's path
- **THEN** the bot turns toward a heading that is clear, if one exists

#### Scenario: Hunting
- **WHEN** an aggressive bot is near a worm lighter than its difficulty's prey limit (1× its own mass on easy, 1.3× on normal, 2× on hard)
- **THEN** it may steer ahead of that worm's head to cut it off, boosting when close

### Requirement: Difficulty
Each bot SHALL get a skill and aggression value drawn from the selected difficulty (easy, normal, hard). Network bots (see network-bots) always have the highest skill, and don't use aggression. Higher skill means faster re-planning, more candidate headings and farther look-ahead. The intended feel: easy is a calm arena for learning, normal has bots that eat efficiently and hunt now and then, and hard has bots that play like experienced players, for players who find Normal easy.

#### Scenario: Hard difficulty
- **WHEN** a world is created on hard
- **THEN** bots look farther ahead, react faster and hunt more than on normal

#### Scenario: Expert difficulty
- **WHEN** a world is created on hard (the level that was Expert)
- **THEN** every bot uses every tactic, except that network bots use only the defensive ones (see network-bots), and every bot has Hard sharpness

#### Scenario: Expert start
- **WHEN** a world is created on hard (the level that was Expert)
- **THEN** about a third of its bots start large, some of them up to mass 5000

#### Scenario: Easy feel
- **WHEN** a world is created on easy
- **THEN** it is a calm arena for learning: few large worms, bots that steer clumsily, rarely hunt, and only go after worms smaller than themselves (the aim: a new player survives for minutes)

#### Scenario: Normal feel
- **WHEN** a world is created on normal
- **THEN** bots eat efficiently and hunt now and then, and a careless player gets cut off

#### Scenario: Hard feel
- **WHEN** a world is created on hard
- **THEN** bots play like experienced players: they read turns, coil, pin against the wall, trap and flank, and get out of danger; on top of the highest skills, with Hard sharpness they react faster, see danger sooner and escape cut-offs better; more of them start large

### Requirement: Sharp bots plan faster and look farther
Compared with a bot of the same skill without Hard sharpness, a sharp bot SHALL re-plan its heading more often, consider more candidate headings, and look farther ahead along each candidate heading, checking it closely enough that a body crossing anywhere along that distance is noticed. Network bots keep their own pace of 10 plans a second (see network-bots); the rest applies to them too.

#### Scenario: Faster reactions
- **WHEN** two bots of equal skill that aren't network bots, one with Hard sharpness and one without, play for the same time
- **THEN** the sharp bot re-plans its heading more times

#### Scenario: A thin body far ahead
- **WHEN** a thin worm's body crosses a hard bot's path between two points where a bot of the same skill without sharpness would check its heading
- **THEN** the hard bot treats that heading as blocked

### Requirement: Tactics by difficulty
Each bot SHALL know a set of tactics fixed for its lifetime and drawn from its difficulty. Easy bots SHALL use no tactics. On normal, some bots SHALL use turn prediction, head anticipation, evasion, scavenging, head-on awareness and reading other worms. On hard, every bot SHALL use every tactic, including coiling, pinning, trapping, flanking, escaping coils, shadowing and learning the player's habits. Learning the player's habits SHALL be used on hard only. For network bots, see network-bots.

#### Scenario: Easy has no tactics
- **WHEN** a world is created on easy
- **THEN** no bot predicts turns, anticipates heads, evades, scavenges, seeks head-on contact, reads other worms, coils, pins, traps, flanks, escapes coils or shadows

#### Scenario: A bot keeps its tactics
- **WHEN** a world with a bot is saved and loaded again
- **THEN** that bot knows the same tactics as before

#### Scenario: Coil escape by level
- **WHEN** worlds are created on each level
- **THEN** no bot escapes coils on easy or normal, and every bot does on hard, network bots included

#### Scenario: Shadowing by level
- **WHEN** worlds are created on each level
- **THEN** no bot shadows on easy or normal, and every bot except network bots does on hard
