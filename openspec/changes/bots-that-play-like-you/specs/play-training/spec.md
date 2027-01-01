# Spec Delta

## MODIFIED Requirements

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
