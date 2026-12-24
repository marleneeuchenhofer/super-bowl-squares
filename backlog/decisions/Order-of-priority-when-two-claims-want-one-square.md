---
id: decision-13
title: Order of priority when two claims want one square
date: '2026-12-21T12:11:35Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
A manual entry can clash with a website claim.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Paid claims win, then website claims, then manual ones, earliest row first. The losing row gets a warning in its Check column.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Clashes never disappear silently, but the organizer has to look at the Check column.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Manual entries always win.
<!-- SECTION:ALTERNATIVES:END -->

