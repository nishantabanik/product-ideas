# Cloud, Roadmaps, and Expert Content Design

## Goal

Make cloud builds complete and visually accurate, keep topic roadmaps isolated by selected track, and make the Expert section readable and consistent with CodeParadox while retaining the Academy's Distributed Systems extension.

## Approved decisions

- Audit all 44 Cloud problem IDs (`CLD0001`–`CLD0044`): each must have a buildable solution and a broken Fix-mode design.
- Use registered provider and Kubernetes brand components where they accurately represent the architecture; preserve generic components where no vendor-specific service is appropriate.
- Each track roadmap shows only guides and labs tagged with that track.
- Align the five shared Expert groups and use-case placement with the current CodeParadox Expert roadmap.
- Keep `Distributed Systems` as a clearly labeled Academy-only sixth group.
- Retain the named use cases and display each with an accessible title, concise bullets from its concepts, and a consistent font hierarchy.
- No deployment, external account, or Figma changes.

## Verification

- Every Cloud solution scores 100 and every broken design scores below 100 in the simulator.
- Provider-specific solutions use registered brand IDs with valid official icon registrations.
- Track switching and unknown/missing track fallbacks are covered by tests.
- Expert groups contain the expected problems; the Academy extension remains separate and visibly labeled.
