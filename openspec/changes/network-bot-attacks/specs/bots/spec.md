## MODIFIED Requirements

### Requirement: Sharp bots check their boost path
Before boosting, a sharp bot SHALL check the path the boost would actually take toward its chosen heading (turning toward it no faster than it can while boosting, which is wider than at normal speed, then going straight), as far as a boost carries it, and SHALL NOT boost if a body lies on that path. Network bots check a shorter stretch of that path (see network-bots).

#### Scenario: Turning wider while boosting
- **WHEN** a hard bot wants to boost and a body lies where its wider boosting turn toward the best heading would carry it, but not on its normal-speed turn
- **THEN** it still turns toward that heading, but does not boost
