# Spec Delta

## ADDED Requirements

### Requirement: Worlds replay the same everywhere
A world that starts from the same state and seed and gets the same inputs with the same timing SHALL play out identically in every JavaScript engine the game runs on, down to the exact position and mass of every worm.

#### Scenario: Chrome and Node
- **WHEN** the same seeded world runs for 90 seconds in Chrome and in Node with the same inputs
- **THEN** every worm has exactly the same position, heading and mass in both

#### Scenario: Older saves
- **WHEN** a world saved by an earlier release is loaded
- **THEN** it loads and continues normally
