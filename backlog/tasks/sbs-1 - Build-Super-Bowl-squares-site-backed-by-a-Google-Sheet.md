---
id: SBS-1
title: Build Super Bowl squares site backed by a Google Sheet
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-21T12:10:29Z'
updated_date: '2026-12-24T14:38:20Z'
field_updated_at:
  content: '2026-12-24T14:38:20.715Z'
due_date: '2027-02-13'
labels: []
dependencies: []
decisions:
  - decision-1
  - decision-2
  - decision-3
  - decision-4
  - decision-5
  - decision-6
  - decision-7
  - decision-8
  - decision-9
  - decision-10
  - decision-11
  - decision-12
  - decision-13
  - decision-14
  - decision-15
modified_files:
  - apps-script/Code.gs
  - docs/index.html
  - docs/app.js
  - docs/text.js
  - docs/styles.css
  - docs/config.js
  - dev/test.js
  - dev/fake-google.js
  - dev/preview.js
  - SETUP.md
  - README.md
  - docs/photo.jpg
ordinal: 1000
workflow_history:
  - at: '2026-12-21T12:10:30Z'
    status: In Progress
  - at: '2026-12-21T12:14:18Z'
    checked: {ac: [1, 2, 3, 4, 5, 6, 7, 8]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Marlene sells 100 squares to fund a 2027 Boston Marathon run for TargetCancer Foundation. Existing boards do not track contact details or payment. Contacts must stay private while the public board shows who holds what and whether it is paid. Some buyers text instead of using the site, and some are German.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Claims from the site land in the Responses tab and cannot take an occupied square
- [x] #2 Rows typed into the Manual tab appear on the combined Board tab the site reads
- [x] #3 Ticking Paid or Released in the Sheet changes the public board
- [x] #4 No email, phone, full surname or payment details appear in the public response, and nothing is returned without the password
- [x] #5 Freeze, leftover choice and number draw run in that order, and numbers are drawn once
- [x] #6 Quarter winners and prizes follow the scores typed in the Sheet
- [x] #7 Site and confirmation email work in English and German, with USD, EUR and CAD prices
- [x] #8 Setup guide covers Google Sheet, Apps Script and GitHub Pages
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Apps Script: tabs, claim API, board sync, freeze/draw menu
2. Static site in docs/ for GitHub Pages
3. Fake-Sheets tests and local preview server
4. Setup guide
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified locally: 16 tests against a fake Google Sheet, plus a browser run of login, clash, claim, German view and game day. Not yet run on real Google or GitHub Pages; task stays open until a live test claim, email and Paid tick work. Still to come: GivenGain widget code.

Requested changes: large 'Super Bowl Squares' title, clickable football that rains footballs, photo slot (docs/photo.jpg), clearer note that the fundraiser's half goes into GivenGain after the game. German text review deferred until the rest is approved.

GivenGain widgets tested and not used, see decision-14. Donation note now covers half of entries plus prizes won by empty squares.

Added docs/photo.jpg: organizer's race photo with opaque cartoon players drawn over the children and a cartoon football in the hand. Only the edited version is in the repository.

Board info now in full-width boxes; prize box labelled 'Current jackpot per quarter'. Cartoon players have shoes, football held sideways.

Layout: title and short blurb on top, board left, info boxes, fundraiser and photo in a right column. On phones the board comes first and the info follows.

Live: config.js points at the deployed Apps Script; it answers and refuses a wrong password (curl and Firefox). Real claim, email and Paid tick are still untested. Pages moved to docs/en/ and docs/de/ (decision-11); password remembered 15 minutes (decision-15). Checked in Firefox: redirect, switching, reload, 14 vs 16 minutes, wrong password.

Live test passed (user, 2026-12-24): claim from the site, confirmation email, Responses row and Paid tick updating the board.

Online 2026-12-24 at https://marleneeuchenhofer.github.io/super-bowl-squares/ (repo public on the free plan, Pages from main /docs). All files load, noindex served, live site reaches the Sheet (wrong password refused in Firefox).
<!-- SECTION:NOTES:END -->
