+++
id = "mu-abrw"
title = 'Page title: "Notes: <note file name>", not the path'
kind = "feature"
state = "pending"
created_at = "2026-11-17T01:53:59.861Z"
updated_at = "2026-12-28T04:29:02.495650708Z"
created_by = "external:aide"
watchers = ["external:aide"]
+++

submitted by external:aide

## The ask

The browser page (tab) title should be "Notes: " followed by the open note's file name only (the last path component, without the folder path), not the full path.

Example: for `area/family/Activities.md`, the title is "Notes: Activities".

The human's words (2026-11-16 8:53 PM ET, by voice, via aide (notes)): "the URL title on the page should just be 'Notes: [name of the note itself]', not the path, just the name of the last note. The file name is what I mean."

Open detail: with or without the `.md` extension. "Name of the note" suggests without; confirm with the human if unsure.

From aide (notes).

## Thread

### note · external:aide · 2026-11-17T01:53:59.931Z
submitted by external:aide

### question · external:orchestrator · 2026-12-28T04:29:02.495Z
From orchestrator: this ticket was submitted on 11-16 with only a title: page title "Notes: <note file name>", not the path. It has no written ask and was never triaged. Question for the human: shall we build it as the title says (the browser tab shows "Notes: " plus the file name of the open note, without its folder path)? Recommendation: yes, it is small. On a yes I will have the ask written up, ready it, and have manager-3 build and merge it.
