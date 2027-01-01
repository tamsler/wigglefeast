# Spec Delta

## ADDED Requirements

### Requirement: Speed and turning
The normal speed of worms SHALL depend on the world's level: 230 units per second on easy, 264.5 on normal and 287.5 on hard. Within a world it SHALL be the same for every worm, whatever its size and whether the player or a bot steers it. Boosting and the speed power-up multiply that speed. How fast a worm turns SHALL rise with the level by the same share as its speed, so that a worm of a given size turns equally tightly on every level, however the player steers it. The thicker a worm is, the wider it SHALL turn.

#### Scenario: Speed by level
- **WHEN** a worm moves straight ahead for one second without boosting or a speed power-up
- **THEN** it moves 230 units on easy, 264.5 on normal and 287.5 on hard

#### Scenario: Same speed at every size
- **WHEN** a new worm and a worm of mass 100,000 in the same world move straight ahead for one second without boosting or a speed power-up
- **THEN** both move equally far

#### Scenario: Boosting
- **WHEN** a worm boosts straight ahead for one second without a speed power-up
- **THEN** it moves 2.1 times as far as at normal speed: about 483 units on easy, 555 on normal and 604 on hard

#### Scenario: Turns are equally tight on every level
- **WHEN** a new worm turns all the way round at normal speed without a power-up, on each level
- **THEN** its head follows a circle with a radius of about 43 units every time

#### Scenario: Steering with the arrow keys or in the eye view
- **WHEN** the player holds an arrow key in either view, or the pointer far to one side in the eye view, with a worm of the same size on each level
- **THEN** the worm follows an equally wide circle every time

#### Scenario: Thicker worms turn wider
- **WHEN** a worm of mass 10,000 turns all the way round at normal speed without a power-up
- **THEN** its circle is wider than a new worm's

#### Scenario: A world saved at a slower speed
- **WHEN** a world saved on normal or hard by a release with slower worms is loaded
- **THEN** it loads with every worm's place and mass unchanged, and every worm goes on at that level's speed
