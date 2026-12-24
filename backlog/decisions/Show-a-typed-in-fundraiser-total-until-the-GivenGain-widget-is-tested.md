---
updated_date: '2026-12-21T12:23:40Z'
title: Show a typed-in fundraiser total instead of the GivenGain widget
id: decision-14
date: '2026-12-21T12:11:35Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The organizer supplied the GivenGain progress bar and donation widget links. Tested on 2026-12-21 embedded in a page in headless Firefox: both showed 'Max challenge attempts exceeded' instead of the total. GivenGain's bot check needs a cookie that the browser rejects inside another site's page.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Show the amount from the Settings tab, updated by hand, with a link to the live GivenGain page. Do not embed the widgets.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The total is only as current as the last manual update.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Embedding the widgets: visitors could see an error instead of a total. Reading the GivenGain page automatically: blocked by the same bot check, and not something to work around. Asking GivenGain support to allow embedding on this site.
<!-- SECTION:ALTERNATIVES:END -->

