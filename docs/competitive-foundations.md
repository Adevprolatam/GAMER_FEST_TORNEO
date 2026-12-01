# Competitive foundations

This document describes the first additive foundation block for the competitive core.

## Authority by concern

- `CatalogGame`: external game identity, general restrictions and supported modalities.
- `Tournament.competitiveConfiguration`: the versioned official competition configuration for the new path.
- `TournamentParticipant`: selected competitors and their stable external snapshot.
- `JudgeParticipantState`: competition-scoped attendance, eligibility and competitive state.
- `JudgeOrganization`: versioned draft graph and assignments.
- `Match.competitors`: official competitors and result projection.
- `Tournament.officialOrganizationVersion` and `Tournament.publicationState`: the single active official organization version.
- `Match.result`: official result; `CompetitionAudit` keeps corrections and history.
- `MariaDB-Service`: read-only external source. No write is performed by these foundations.

## Transition fields

The current `competitiveConfig`, `participantId`, `teamId`, `sideA`, `sideB`, `nextMatchId` and `nextSlot` fields remain for compatibility. New code must prefer the structured fields and adapters must normalize old documents without rewriting them.

The current game-scoped `JudgeParticipantState` unique index is intentionally retained during the transition. New competition-scoped state uses `tournamentId + competitorKey`; removal of the old index requires a separate data audit and rollout.

The `Match` uniqueness index on `tournamentId + organizationVersion + sourceNodeId` only prevents duplicate materialization of the same node in the same version. It is not the authority for active publication. The active version is controlled by `Tournament.officialOrganizationVersion` and `publicationState`; incomplete matches remain `PENDING` and are not operational until publication is confirmed.

## Capability policy

The schema recognizes more formats than the current runtime executes. The capability registry currently marks only `SINGLE_ELIMINATION` and `ROUND_ROBIN` as enabled. Groups, double elimination, multi-competitor matches, Battle Royale and position ranking remain recognized but disabled.

Templates are input suggestions. They are converted into a competition configuration and are not an execution dependency.

## Inventory

`database/audit-competitive-foundations.ts` is read-only. It reports legacy state documents, legacy matches, duplicate organization assignments, duplicate stable keys and formats not currently executable. It must be run with the selected MongoDB environment and must not be treated as a repair script.

## Date policy

New contracts should accept and persist UTC instants. Presentation and scheduling controls should convert to `America/Guayaquil`. Existing date data is not rewritten by this foundation block.
