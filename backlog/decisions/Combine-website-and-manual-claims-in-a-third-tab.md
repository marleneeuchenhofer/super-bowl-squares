---
id: decision-2
title: Combine website and manual claims in a third tab
date: '2026-12-21T12:11:34Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Some people claim on the website, others just text the organizer.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Responses holds website claims, Manual holds claims the organizer types in, and Board combines both. The website reads only Board. Paid and Released are ticked in Responses or Manual, never in Board.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Board is rebuilt automatically and must not be edited by hand.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
One shared tab for both kinds of claim.
<!-- SECTION:ALTERNATIVES:END -->

