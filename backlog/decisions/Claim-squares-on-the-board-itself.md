---
id: decision-3
title: Claim squares on the board itself
date: '2026-12-21T12:11:34Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
A separate Google Form cannot easily hide taken squares, so two people could request the same one.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
People select open squares on the board and fill in a short form. Up to 10 squares per request, with no overall limit per person. Name and email are required, phone is optional. Open squares are labelled AA to JJ, row letter first.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The script checks availability under a lock and rejects squares that were just taken.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Google Form linked to the Sheet.
<!-- SECTION:ALTERNATIVES:END -->

