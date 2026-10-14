# Multiplayer Tournament Controller

This folder is a standalone browser app for both 1v1 matches and multiplayer pods. It does not need the separate tournament-generator folder. Keep that other folder as a backup if you wish.

## Run the app

Open index.html in your browser. Keep the folder and its scripts together. There is no build step, package installation or server required for the app itself. Use the same browser and location for saved tournaments; browser storage belongs to that browser and origin. Export tournament JSON for a portable backup before moving folders or clearing browser data.

Node.js is only needed to run the automated tests. From this folder, run:

    npm test

The suite uses Node's built-in test runner and has no external dependencies. It loads the scripts in the same order as index.html. Tests cover scoring, editing, save/recovery, scheduling, byes, table numbering, timers, undo, presets and round controls. DOM stubs check generated forms and controller actions; they do not replace a real-browser interaction test. See MANUAL-TESTING.md.

## Supported formats

| Format | Behaviour |
| --- | --- |
| Swiss | 1v1 and multiplayer pods, configurable rounds, groups and skill distribution. 1v1 pairing avoids repeat opponents where possible. |
| Round robin | Two-player matches; the round count follows the roster. Everyone meets once. |
| Single elimination | One winner advances from each match/pod. Ties must be resolved. |
| Double elimination | Two losses eliminate a player. Players are paired within their loss group until the final; an unbeaten finalist can require a reset final. |

Double elimination uses round-based scheduling, not a fixed graphical bracket. A lone player waiting for their loss group does not receive bye points. Elimination round counts are automatic. Late registration is supported for Swiss; elimination and round-robin rosters are locked once play starts.

Scoring supports placements, manual points, Warhammer match/battle results and best-of game scores. Games and Warhammer require two-player matches. Configure rules before starting rounds; scoring and pod settings are locked once rounds begin. The setup form supplies the pod/scoring configuration to all phases at launch.

Byes appear first as **BYE — player name**, without a table number. Actual matches use positive table numbers. Locked table assignments are preserved, so a deliberate lock can leave a gap. Previewing or regenerating pairings does not award points; an active/completed round does.

## Code size and organisation

There is no 5,000-line runtime limit. Use small files with clear responsibilities instead of compressing code to meet an arbitrary total. The total project can grow while each file remains manageable.

- app.js: application lifecycle, shared state, recovery and undo entry points.
- controllers/: setup, rounds, players, pairings, results, timers, preferences and presets.
- models.js: tournament, phase, player, round and pod models.
- results.js: result validation and rebuilding player statistics.
- tournament-rules.js: format rules and scheduling helpers.
- pod-pairings.js: pod generation and validation.
- storage.js: persistence and export/import.
- ui.js and styles.css: rendering and appearance.
- bootstrap.js: application startup after all feature scripts load.
- tests/: automated regressions and the lightweight browser harness.

The test suite checks that each loaded JavaScript file remains below 5,000 lines. When a module approaches that size, split it by responsibility and add its script before bootstrap.js. Keep tests separate from production code. pairings.js is a legacy file and is not loaded by this app.

## Recovery and backups

The original files from before these repairs are in backups/before-reliability-fix-2026-10-14/. The new app uses its own browser-storage key and recognises compatible older multiplayer saves. It does not take over saves belonging to the separate 1v1 app. Result details already discarded by an older version cannot be reconstructed from that old save.

Standings are rebuilt from recorded results, so correcting a result or deleting a round removes obsolete points. Changing an earlier elimination result requires discarding subsequent rounds because their participants may change.

## Repairing current pairings

For an active round, choose Repair pairings on its pairings tab. Confirming clears only that round's results and pauses its timer, then returns it to preview. Earlier rounds remain unchanged. Drag one player directly onto another player to swap them, including the bye player. Unlock affected tables first. You can also regenerate pairings in preview. Confirm the corrected round to publish it and restart its timer at the configured duration. Completed rounds cannot be reopened with this action.

## Use on another computer

On the GitHub repository page, choose Code → Download ZIP. Extract the ZIP, then open index.html. The app runs locally without installing Node.js. Export your tournament and presets from the original browser and transfer those JSON files separately, then import them on the other computer. They are not stored in this repository and do not automatically sync.
