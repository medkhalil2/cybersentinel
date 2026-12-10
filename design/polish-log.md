# Polish log (direction drafts, round 1)

Each draft was built, screenshotted at 1440x900, viewed, and fixed by its builder (two rounds), then linted.

- dir-1 Tufte ledger: fixed clipped zoom-strip labels; header/data column misalignment (ch vs px grids); expanded panel pushed rows 6-7 off the first screen. Lint red (12px prose) fixed by raising captions and row values to 14px; redundant Message column dropped.
- dir-2 Linear-style triage: fixed a sentence that mis-counted events; removed invented labels in the rule summary (now taken from the rule descriptions); host names no longer truncate. Lint red fixed (all prose and row values 14px).
- dir-3 Signal stage: severity glyphs were rendering black; alert marker lines hid the 20:00 spike on 15 Jan; page was 971px tall with a dead band. Lint red fixed (captions shortened and set at 14px).

Known, left for the chosen direction: lint yellow "small mono labels" (real timestamps/IPs, not decoration); dir-3 marker labels for the three alerts around 15 Jan crowd the far left because their first-seen times are hours apart on a 7-day axis.
Observed data quirk: some evidence messages name a different IP than the Source IP column (sample data, shown verbatim).
