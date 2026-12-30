# Spec Delta

## ADDED Requirements

### Requirement: Only new games count for the verdict
The verdict SHALL count only runs recorded after the date the network was designed, which is written in the code and the guide. Older runs SHALL be used for training, never for the verdict. The least number of runs and minutes SHALL apply to the new runs alone. A new run SHALL still be judged only by networks that were not trained on it.

#### Scenario: Old and new games
- **WHEN** the tool is given 21 runs from before the date and 12 runs of 70 minutes from after it
- **THEN** the verdict and its numbers come from the 12 runs alone

#### Scenario: Only old games
- **WHEN** every run is from before the date
- **THEN** the verdict is "record more"

### Requirement: No peeking
While there are too few new runs for a verdict, the report SHALL say how many runs and minutes there are and how many are missing, and SHALL NOT show how the network does on them. It MAY show results on the older runs, marked as not counting.

#### Scenario: Four new games
- **WHEN** there are 4 new runs of 20 minutes
- **THEN** the report says so and what is missing, and shows no result for them
