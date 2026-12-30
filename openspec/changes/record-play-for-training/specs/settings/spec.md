# Spec Delta

## ADDED Requirements

### Requirement: Record my games setting
The Settings screen SHALL have a Record my games switch, off by default, with a short explanation that recordings stay on the device. It SHALL show how many recordings are stored and how much space they take, and SHALL have a button to export them and one to delete them.

#### Scenario: Default
- **WHEN** a player who has never changed it opens Settings
- **THEN** Record my games is off

#### Scenario: After reloading
- **WHEN** the player switches recording on and reloads the page
- **THEN** it is still on

#### Scenario: After recording some runs
- **WHEN** the player opens Settings after two recorded runs
- **THEN** it says that two recordings are stored, and how much space they take
