# Spec Delta

## ADDED Requirements

### Requirement: Warning time
How far a bot looks ahead along a heading SHALL grow in step with the normal speed of worms in its world, apart from the part that allows for its own size, so that faster worms don't leave bots less time to react.

#### Scenario: The same warning at another speed
- **WHEN** the same bot heads straight for a body in two worlds that differ only in how fast worms move and turn
- **THEN** it first treats that heading as blocked about the same time before it would hit the body
