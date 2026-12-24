---
id: decision-1
title: Use a Google Sheet as the backend
date: '2026-12-21T12:11:33Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The organizer wants everything tracked in a spreadsheet, with contact details and payment status, at no cost and with no server.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
A private Google Sheet stores everything. An Apps Script attached to it is the only way the website reads or writes data. The site itself is static and hosted on GitHub Pages.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Free to run. The site refreshes within about a minute rather than instantly. Gmail limits apply to confirmation emails. The repository is public, so it must never hold passwords, payment details or buyer data.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Existing tool (superbowl.littlebear.studio): no contact, payment or paid-status fields found. Custom database and server: more cost and upkeep.
<!-- SECTION:ALTERNATIVES:END -->

