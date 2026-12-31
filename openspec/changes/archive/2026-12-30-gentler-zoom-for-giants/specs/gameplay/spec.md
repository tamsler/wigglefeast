# Spec Delta

## MODIFIED Requirements

### Requirement: Camera zoom follows worm size
The camera SHALL zoom out as the player's worm thickens: by the factor 1 + (r − 14) / 35 of the starting zoom up to a radius r of 65.5 (about 50,000 mass), and above that more slowly, by a further (r − 65.5) / 100. Relative to a new worm (mass 15) the zoom at mass 1,000 is about 0.74, at 10,000 about 0.54, at 50,000 about 0.41, at 300,000 about 0.35, and at 1,000,000 about 0.30. The zoom power-up SHALL zoom out a further 38% on top, and the camera SHALL keep easing smoothly to its new zoom.

#### Scenario: New worm
- **WHEN** the player spawns
- **THEN** the camera zoom is the starting zoom

#### Scenario: Big worm
- **WHEN** the player's worm reaches mass 10,000 and the camera has settled
- **THEN** the zoom is about 0.54 of a new worm's

#### Scenario: Worm in the hundreds of thousands
- **WHEN** the player's worm grows from mass 50,000 to 300,000 and the camera has settled
- **THEN** the zoom goes from about 0.41 to about 0.35 of a new worm's, so the worm looks clearly bigger on screen while a little more of the arena is visible

#### Scenario: Worm in the millions
- **WHEN** the player's worm reaches mass 1,000,000 and the camera has settled
- **THEN** the zoom is about 0.30 of a new worm's, and the worm's head and the arena around it are still on screen

#### Scenario: Zoom power-up
- **WHEN** a player of mass 1,000 has the zoom power-up
- **THEN** the zoom is 0.62 times what it would be without it
