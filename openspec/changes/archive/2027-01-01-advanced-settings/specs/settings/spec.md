# Spec Delta

## ADDED Requirements

### Requirement: Advanced section
The Settings screen SHALL have an Advanced section below all other settings, for things most players don't need. It SHALL be closed whenever Settings opens, and its line SHALL open and close it by touch, mouse and keyboard. While it is closed, its controls SHALL be neither shown nor reachable with the keyboard.

#### Scenario: Opening Settings
- **WHEN** the player opens Settings, from the menu or from the pause panel
- **THEN** the Advanced section is closed, also if it was open when Settings was last closed

#### Scenario: Opening the section
- **WHEN** the player presses the Advanced line
- **THEN** its controls appear below it, and pressing the line again hides them

#### Scenario: With the keyboard
- **WHEN** the Advanced line has the keyboard focus and the player presses Space or Enter
- **THEN** the section opens or closes, and Esc or P still closes Settings

#### Scenario: A small phone
- **WHEN** the player opens the section on a 360 by 640 pixel screen
- **THEN** the whole section is in view without further scrolling, and the page does not scroll sideways

### Requirement: The closed Advanced line tells about recording
While the Advanced section is closed, its line SHALL say when recording is on and how many recordings are stored, if there are any. When recording is on but can't work, or the last recording couldn't be saved, it SHALL say that instead. Otherwise it SHALL say only "Advanced".

#### Scenario: Never recorded
- **WHEN** a player who has never switched recording on opens Settings
- **THEN** the line says only "Advanced"

#### Scenario: Recording is on
- **WHEN** recording is on, two recordings are stored and the player opens Settings
- **THEN** the closed line says that recording is on and that there are two recordings

#### Scenario: Recordings left over
- **WHEN** recording is off, two recordings are stored and the player opens Settings
- **THEN** the closed line says that there are two recordings, and not that recording is on

#### Scenario: Storage is full
- **WHEN** recording is on, the recordings have reached the storage limit and the player opens Settings
- **THEN** the closed line says that storage for recordings is full, and not that recording is on

#### Scenario: No storage available
- **WHEN** recording is on in a browser that doesn't allow the game to store recordings
- **THEN** the closed line says that recording is not available

## MODIFIED Requirements

### Requirement: Record my games setting
The Advanced section of the Settings screen SHALL have a Record my games switch, off by default, with a short explanation that recordings stay on the device. It SHALL show how many recordings are stored and how much space they take, and SHALL have a button to export them and one to delete them.

#### Scenario: Default
- **WHEN** a player who has never changed it opens Settings and the Advanced section
- **THEN** Record my games is off

#### Scenario: After reloading
- **WHEN** the player switches recording on and reloads the page
- **THEN** it is still on

#### Scenario: After recording some runs
- **WHEN** the player opens Settings and the Advanced section after two recorded runs
- **THEN** it says that two recordings are stored, and how much space they take

#### Scenario: From an earlier release
- **WHEN** a player who had recording on and recordings stored gets this release
- **THEN** recording is still on and every recording is still there
