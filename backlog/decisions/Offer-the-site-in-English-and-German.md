---
updated_date: '2026-12-24T14:24:45Z'
id: decision-11
title: Offer the site in English and German
date: '2026-12-21T12:11:35Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Several friends are German, and a long explanation should not crowd the board.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
A language switch covers the page, form and confirmation email. Rules are on a separate How it works tab in both languages. The language is part of the address: `/en/` and `/de/` are the same page with a different `lang`, so a shared link opens in the right language at once. The plain address sends visitors to their last language, or else their browser language.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Every new text needs both languages. `docs/en/index.html` and `docs/de/index.html` must stay the same apart from `lang`; a test checks this.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
English only; explanation on the main page; one address with the choice remembered in the browser (a shared link could open in the wrong language).
<!-- SECTION:ALTERNATIVES:END -->

