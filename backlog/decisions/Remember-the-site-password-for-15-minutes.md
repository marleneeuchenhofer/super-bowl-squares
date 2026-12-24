---
updated_date: '2026-12-24T14:24:50Z'
id: decision-15
title: Remember the site password for 15 minutes
date: '2026-12-24T14:24:45Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Asking for the shared password on every reload is annoying, but a password kept forever on a shared or borrowed device lasts too long.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
The browser keeps the password until 15 minutes after the site was last open. While the page is open, its regular board refresh keeps the time running from now. After 15 minutes away, or after a wrong password, the visitor is asked again.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Switching language or reloading does not ask again. Changing the password in Settings logs everyone out at their next refresh.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Ask on every visit; remember forever (the earlier behavior); a fixed 15 minutes from entry, which would log people out while they are still choosing squares.
<!-- SECTION:ALTERNATIVES:END -->

