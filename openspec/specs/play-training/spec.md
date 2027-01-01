# play-training Specification

## Purpose

Turning a player's recorded runs into a small trained network, and judging honestly whether that network predicts the player well enough to be used for bots.

## Requirements

### Requirement: Examples come from exact replays
The training tool SHALL build its examples by replaying recordings, at 10 examples per second of game time. It SHALL leave out every recording that doesn't match all its checkpoints or whose engine can't be found, and SHALL name each one with the reason. Building examples SHALL NOT change how the recording plays out.

#### Scenario: A recording that differs
- **WHEN** the folder holds three recordings and one of them doesn't match its checkpoints
- **THEN** the network is trained on the other two, and the report names the third and why it was left out

#### Scenario: Asking a bot changes nothing
- **WHEN** the tool asks at every example what a Hard bot would do in the player's place
- **THEN** the recording still matches at every checkpoint

#### Scenario: Overlapping exports
- **WHEN** two export files hold the same recording
- **THEN** it is used once

### Requirement: Only what the player could see
An example SHALL describe only what was inside the player's window at that moment, plus the player's own state. It SHALL NOT contain what the player was already doing: their current steering, turning or boosting.

#### Scenario: Outside the window
- **WHEN** a worm moves just outside the part of the world the window showed
- **THEN** the example is the same as without that worm

### Requirement: Tested on unseen runs
The network SHALL be judged only on runs it was not trained on, and a run SHALL be held back whole, with all its parts. The settings of the training SHALL NOT be chosen by the runs it is judged on.

#### Scenario: A run in two parts
- **WHEN** a run was recorded in two parts because the page was reloaded
- **THEN** both parts are held back together or trained on together

### Requirement: Compared with simple rules
The report SHALL compare the network with how often the player does each thing, overall or at that size, whichever predicts better, and with a Hard bot in the same spots, whatever difficulty the run was played on. The network and the bot SHALL be scored by the same rule.

#### Scenario: The same answers
- **WHEN** the network and the bot give the same answers
- **THEN** they get the same score

### Requirement: A verdict by a fixed bar
The report SHALL end with one verdict, by thresholds that are written in the code and the guide:
- **record more**, if there are fewer than 10 new runs or less than 60 minutes of new play, or if the result is not clear either way
- **go on**, if the network is clearly better than both comparisons
- **stop**, if it is clearly not

#### Scenario: Too little data
- **WHEN** the tool is given two new runs of eight minutes in total
- **THEN** it trains, says how much play is missing, and gives the verdict "record more"

#### Scenario: Unclear result
- **WHEN** there is enough data, but the range of the result reaches to both sides of the bar
- **THEN** the verdict is "record more", not "stop"

#### Scenario: No rule to learn
- **WHEN** the tool is given enough runs in which the moves have nothing to do with what was visible
- **THEN** the verdict is not "go on"

### Requirement: Repeatable
With the same version of Node, the same recordings and the same version of the tool SHALL give the same network and the same report, apart from the time taken.

#### Scenario: Training twice
- **WHEN** the tool is run twice on the same files
- **THEN** both network files are identical

### Requirement: Training data stays private
Recordings, examples, reports and trained networks SHALL stay on the computer, in folders that git ignores. The tools SHALL NOT connect to anything. A trained network SHALL become part of the game only through a separate command that a person runs for that purpose, never as part of training. What that command writes SHALL hold only the network: no names, dates, recordings or examples.

#### Scenario: After training
- **WHEN** a network has been trained in a clean copy of the repository
- **THEN** git reports no new files

#### Scenario: Putting a network into the game
- **WHEN** the separate command is run on a trained network
- **THEN** it writes one game file with that network and nothing else from the training

#### Scenario: A damaged network
- **WHEN** the separate command is given a file that isn't a valid network
- **THEN** it says so and leaves the game's file as it was

### Requirement: Only new games count for the verdict
The verdict SHALL count only runs recorded after the date the network was designed, which is written in the code and the guide. Older runs SHALL be used for training, never for the verdict. A new run SHALL still be judged only by networks that were not trained on it.

#### Scenario: Old and new games
- **WHEN** the tool is given 21 runs from before the date and 12 runs of 70 minutes from after it
- **THEN** the verdict and its numbers come from new runs alone

#### Scenario: Only old games
- **WHEN** every run is from before the date
- **THEN** the verdict is "record more"

### Requirement: Judged in fixed steps
New runs SHALL be judged in fixed steps, in the order they were recorded. The first step is complete at 10 runs and 60 minutes, and each further step needs another 10 runs and another 60 minutes. The verdict SHALL use every new run up to the last complete step.

#### Scenario: Between two steps
- **WHEN** the first step is complete and 3 more runs are added
- **THEN** the verdict and its numbers stay the same, and the report counts the 3 runs towards the next step

#### Scenario: A run is resumed after the verdict
- **WHEN** the first step is complete and one of its runs is then resumed
- **THEN** the verdict and its numbers stay the same, and the new part waits for the next step without counting as another run

### Requirement: No peeking
For new runs after the last complete step, the report SHALL only say how many runs and minutes there are and how many are missing for the next step. It SHALL NOT show how the network does on them. It MAY show results on the older runs, marked as not counting.

#### Scenario: Four new games
- **WHEN** there are 4 new runs of 20 minutes
- **THEN** the report says so and what is missing, and shows no result for them
