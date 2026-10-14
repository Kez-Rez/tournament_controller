# Browser checks

Use a disposable tournament. These are manual checks, not a claim that browser automation has passed.

1. Open index.html. Select the 1v1 preset, choose game scoring and launch a Swiss phase with five players. Generate pairings: the bye must appear first, without a table, followed by Tables 1 and 2. Preview standings must remain zero.
2. Lock one match, regenerate and check its table remains unchanged. Confirm the round and check that only now does the bye receive points.
3. Submit best-of-three scores, edit one result and verify totals replace the old scores. Pause/resume the timer, adjust its duration and verify elapsed time is retained.
4. Add a late arrival and pair them with the bye player. Check the new match receives a table and the automatic bye points disappear.
5. Complete a round. Refresh the page and recover the tournament. Check results, standings and timer state. Export JSON and import it into a fresh session.
6. Try manual points and Warhammer scoring in separate tournaments. Edit confirmed and historical results, refresh, and verify match outcomes, battle points and standings remain consistent.
7. Save a preset with custom points (including zero draw points), change the form, then load the preset. Check the visible values and launch settings match the saved preset.
8. Run a five-player round robin; verify opponents do not repeat. Run single and double elimination; verify one winner advances per pod, two losses eliminate, and a final reset is possible.
9. Finish a Swiss phase early after a completed round with the next round still pending. Verify final standings and next-phase qualification. Check undo/redo restores the state.
10. Check pairings, results, TV mode, narrow-screen layout, drag-and-drop and keyboard controls in your usual browser. Confirm no console errors.
