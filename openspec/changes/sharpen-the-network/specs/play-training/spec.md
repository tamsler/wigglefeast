# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
