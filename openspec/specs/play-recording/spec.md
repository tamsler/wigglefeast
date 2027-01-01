# play-recording Specification

## Purpose

Recording the player's own runs on their device, when they ask for it, so the runs can be replayed exactly and later used to train bots that play like them.

## Requirements

### Requirement: Recording is opt-in
The game SHALL record runs only while the player has switched recording on. It SHALL be off by default, and while it is off the game SHALL store no recording and SHALL play exactly as it does without the feature.

#### Scenario: Never switched on
- **WHEN** a player who has never opened Settings plays a run
- **THEN** no recording is stored

#### Scenario: Switched on
- **WHEN** the player switches recording on and plays a run until they die
- **THEN** one more recording is stored

#### Scenario: Switched on during a run
- **WHEN** the player pauses a run, switches recording on and resumes
- **THEN** that run is not recorded, and the next one is

#### Scenario: Switched off during a run
- **WHEN** the player pauses a recorded run and switches recording off
- **THEN** recording stops there, and the part already played is kept

### Requirement: Recordings stay on the device
Recordings SHALL be stored only in the player's browser. The game SHALL NOT send them anywhere; they SHALL leave the browser only as a file the player exports. A recording SHALL NOT contain the name the player typed, unless it is also one of the game's own bot names.

#### Scenario: Playing with recording on
- **WHEN** the player plays recorded runs
- **THEN** the game makes no network request because of them

#### Scenario: Player name
- **WHEN** a player named "Robin" exports their recordings
- **THEN** "Robin" does not appear in the file

### Requirement: A recording is a complete run
A recording SHALL hold everything needed to replay the run without any other data: the world at the start, the random seed, the record of the player's habits at the start, every input with its timing, and which engine it was made with. It SHALL also hold how the player saw the arena: window size, zoom, top or eye view, and how they steered.

#### Scenario: Second run in the same world
- **WHEN** the player dies in Classic, plays again in the same world, and only the second recording is replayed
- **THEN** it replays exactly without the first

#### Scenario: Switching views
- **WHEN** the player switches to the eye view during a recorded run
- **THEN** the recording shows from which moment the eye view was used

### Requirement: Interrupted runs are kept
Recordings SHALL be written while the run is played, so that closing or crashing loses at most the last 10 seconds. A run that is resumed later SHALL continue as a further part of the same run, marked as belonging to it.

#### Scenario: Closing the page and resuming
- **WHEN** the player closes the page during a recorded run, reopens it, resumes and plays until they die
- **THEN** the recordings hold two parts marked as the same run, and each part replays exactly

#### Scenario: Another window takes over
- **WHEN** another window takes the game over during a recorded run
- **THEN** this window stops recording and keeps what it had recorded

### Requirement: Recording never disturbs play
A problem with recording SHALL NOT stop or interrupt a run. When recordings reach the storage limit, the game SHALL stop recording until they are deleted. When a recording can't be written, the game SHALL stop recording and SHALL try again when the next run starts or the same run is resumed after a reload. In both cases it SHALL keep the existing recordings and SHALL say so in Settings.

#### Scenario: Storage limit reached
- **WHEN** recordings reach the limit during a run
- **THEN** the run continues normally, no recording is deleted, and Settings says that storage for recordings is full

#### Scenario: No storage available
- **WHEN** the browser does not allow the game to store recordings
- **THEN** the game plays normally and Settings says that recording is not available

### Requirement: Exporting recordings
The player SHALL be able to export all recordings to one file. Exporting SHALL keep the recordings on the device.

#### Scenario: Export
- **WHEN** the player has three recordings and presses Export recordings
- **THEN** a file with all three is downloaded, and all three are still stored

#### Scenario: Nothing recorded
- **WHEN** the player has no recordings
- **THEN** Export recordings and Delete recordings can't be pressed

### Requirement: Deleting recordings
The player SHALL be able to delete all recordings, after confirming.

#### Scenario: Confirmed
- **WHEN** the player presses Delete recordings and confirms
- **THEN** no recordings are left, and the stats, the saved world and the settings are unchanged

#### Scenario: Cancelled
- **WHEN** the player presses Delete recordings and cancels
- **THEN** every recording is still there

### Requirement: Recordings can be verified
A recording SHALL hold checkpoints of the world's state, at least one every 5 seconds of play. A replay tool SHALL play a recording back outside the browser and report for each one whether every checkpoint matched, and if not, when the first difference appeared.

#### Scenario: A run played in Chrome
- **WHEN** a run played in Chrome is exported and replayed in Node with the same engine
- **THEN** every checkpoint matches

#### Scenario: A different engine
- **WHEN** a recording was made with another version of the engine than the one in the working copy
- **THEN** the tool replays it with the matching version from the project's history, or says that it can't find it

#### Scenario: A damaged file
- **WHEN** the tool is given a file that is not a valid recording export
- **THEN** it says so and exits with an error, without replaying anything from it
