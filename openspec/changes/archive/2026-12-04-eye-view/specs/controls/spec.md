# Spec Delta

## ADDED Requirements

### Requirement: Mouse steering in eye view
In the eye view (see the eye-view spec) the mouse SHALL act as a steering wheel instead of a target. With the pointer left or right of the middle of the screen, the worm turns that way, harder the further out it is. Within a few pixels of the middle, the worm goes straight.

#### Scenario: Steering wheel
- **WHEN** in eye view the player holds the mouse pointer to the right of the middle of the screen
- **THEN** the worm keeps turning right until the pointer returns to the middle

#### Scenario: Mouse in the top view
- **WHEN** in the top view the player moves the mouse to the right of their worm
- **THEN** the worm turns toward the pointer, as before eye view existed

### Requirement: Key steering in eye view
In the eye view, A/D and Left/Right SHALL turn the worm only while held, and the turn SHALL stop when the key is released. The turn SHALL start slowly and reach full speed after about half a second of holding. In the top view, keys SHALL turn as before.

#### Scenario: Tapping a key
- **WHEN** in eye view the player taps Left for about a tenth of a second
- **THEN** the worm turns left by under 10° and holds its new heading once the key is released

#### Scenario: Holding a key
- **WHEN** in eye view the player holds Right for a second
- **THEN** the worm turns right slowly at first, then faster, and stops turning when the key is released

#### Scenario: Keys in the top view
- **WHEN** in the top view the player taps or holds Left or Right
- **THEN** the worm turns exactly as it did before eye view existed
