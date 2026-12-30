# Spec Delta

## ADDED Requirements

### Requirement: Recordings in saves and resets
Files exported from the stats screen SHALL NOT include recordings of the player's runs. Importing a save and resetting stats SHALL leave recordings unchanged.

#### Scenario: Exporting a save
- **WHEN** a player with recordings exports their save
- **THEN** the file holds the profile and the world, and no recordings

#### Scenario: Reset stats
- **WHEN** a player with recordings resets their stats
- **THEN** every recording is still there
