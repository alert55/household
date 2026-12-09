# Today's tasks and the edit sheet

The Tasks screen shows today's tasks grouped by person, each with a tick box and a "done" count. Chores that slipped from earlier days sit on top under `CARRIED OVER`, and upcoming events sit under `COMING UP`. A child's tasks show the points they are worth, and the child's header shows a streak and a points link to Rewards. The `⋯` on a task opens an edit sheet. There you rename it, reassign it, change its time, or (adults) skip it for today, stop a repeating task, or remove a one-off.

## Sub-features

- `tasks-tick` ticks or unticks a task. The box is checked and the person's `N of M done` changes, as does Home's `TODAY` count.
- `tasks-carried` shows slipped chores under `CARRIED OVER · N`, with the same tick-done-late behavior as Home's Needs you.
- `tasks-child` shows a child's tasks with `+points`, plus a streak (`5 days`) and a link named `Alex has 85 points. Open Rewards`.
- `tasks-points` changes a child's balance on a tick: ticking a child's task adds its points, and unticking takes them back. An adult's tick changes nothing. Rewards shows the same balance.
- `tasks-edit` edits a task: rename (applies everywhere), reassign, change the time, and for a repeating task choose `Just today` or `Today and every day after`.
- `tasks-skip` is `Skip today` on a repeating task that is not done yet. It takes two taps, and the flash is `Skipped for today. Any streak is safe.`.
- `tasks-stop` is `Stop this task` on a repeating task. It takes two taps, and the flash is `Stopped. What was already done stays on record.`.
- `tasks-remove` is `Remove` on a one-off task (added as `Just today`) that is not done. It takes two taps, and the flash is `Removed.`.

## How to get to it (user POV)

- Tap `Tasks` in the bottom nav.
- On Home, tap `See all 8 →` under `TODAY`.
- On Home, tick a task straight from the `TODAY` preview; it uses the same tick boxes.

## Driving it with hh

Preconditions:

- `$H doctor` reports `fit to drive`.
- `$H goto "/"` then `$H goto "#tasks"`. This is the baseline as Jamie:
  - Jamie has `1 of 2 done`: `Dishes after dinner` (7:00p) and `Grocery run`, which is ticked.
  - Sam has `1 of 3 done`: `School drop-off`, `Laundry`, and `Water the plants`, which is ticked.
  - Alex has `1 of 3 done`: `Feed the dog` +5, `Homework` +10 (ticked) and `Tidy toys` +10.
  - Every baseline task repeats.

Steps:

- **Tick a task.** Tick `Laundry` for Sam. Run `$H click --role checkbox --name Laundry`, then `$H expect --role checkbox --name Laundry --checked` and `$H expect --text "2 of 3 done"`. Sam's count rises.
- **Second view.** Run `$H goto "#home"` then `$H expect --text "4 of 8 done"`. Home's `TODAY` count rises too.
- **Untick.** Run `$H goto "#tasks"`, then `$H click --role checkbox --name Laundry`, then `$H expect --role checkbox --name Laundry --unchecked`.
- **Earn points.** Run `$H expect --text "85 pts"`, then `$H click --role checkbox --name "Feed the dog"` and `$H expect --text "90 pts"`. Tick `Tidy toys` for `100 pts`. Run `$H goto "#rewards"` and `$H expect --text "100"` for the second view. Unticking `Feed the dog` gives `95 pts`, and unticking `Homework` (done at baseline) takes off another 10. Ticking `Laundry` (Sam's) leaves Alex's balance unchanged. Run `$H goto "#tasks"` before driving further.
- **Open the edit sheet.** Tap the `⋯` on `Feed the dog`. Run `$H click --role button --name "Edit Feed the dog"`. A dialog named `Edit task` opens with `What` set to `Feed the dog`, `Who` set to `Alex`, a `Time` box, `Change who and when` (`Just today` or `Today and every day after`), and the buttons `Save`, `Skip today` and `Stop this task`.
- **Rename.** Run `$H fill --role textbox --name What "Feed the cat"`, then `$H click --role button --name Save`. The sheet closes. Then run `$H expect --role checkbox --name "Feed the cat"` and `$H expect --no-text "Feed the dog"`.
- **Reassign today only.** Open `Edit Tidy toys`. Run `$H choose --name Who "Sam"`, then `$H choose --name "Change who and when" "Just today"`, then `$H click --role button --name Save`. The banner reads `Saved.`, and `Tidy toys` moves under Sam (`1 of 4 done`) without its `+10`, because only a child is shown points.
- **Skip today.** Open `Edit Laundry`. Run `$H click --role button --name "Skip today"` and `$H expect --text "Tap again to skip today"`. Then run `$H click --role button --name "Tap again to skip today"`; the output banner reads `Skipped for today. Any streak is safe.`. Then `$H expect --no-text Laundry`: it is off the board and out of the totals, so Sam's `of N done` drops by one (to `1 of 3 done` if Tidy toys was moved to Sam first).
- **Stop a task.** Open `Edit Grocery run`. Run `$H click --role button --name "Stop this task"`, then `$H click --role button --name "Tap again — it will not come back"`. The banner reads `Stopped. What was already done stays on record.`.
- **Remove a one-off.** Add one first (see [add-sheet.md](./add-sheet.md)): `$H click --role button --name "Add something"`, then `$H fill --role textbox --name What "One-off"`, then `$H click --role button --name Add`. Next run `$H click --role button --name "Edit One-off"`; the sheet has `Remove` and no `Change who and when`. Then run `$H click --role button --name Remove` and `$H click --role button --name "Tap again to remove"`. The banner reads `Removed.`.
- **Proof.** Run `$H shot tasks-<step>` and `$H aria tasks-<step>` before and after each change. The aria snapshot carries the checked state of every box.

## Gotchas

- Alex's `85 pts` is 115 from earlier days, plus 10 for `Homework` (done at baseline), less 40 spent on Ice cream. Points follow whoever holds the task now, as in the live database, so moving a ticked child task to an adult takes its points away. The edit steps below rename and move `Feed the dog` and `Tidy toys`, so do the points step first or from a fresh `$H goto "/"`.
- `Skip today` only appears on a repeating task that is **not** done. Untick it first, or use another task.
- `Remove` only appears on a one-off (`Just today`) task that is not done. The baseline tasks all repeat, so add one first.
- Several names repeat across screens (`Trash to the curb` on Home and Tasks), but only the visible screen counts, so a name is unique per screen.
- The edit sheet's `What` field starts focused, and `fill` replaces its contents. Don't type into it with `press`.
- The two-tap confirm for `Stop this task` contains an em dash: `Tap again — it will not come back`.
- What `Today and every day after` does to future days can't be seen in demo, which only ever shows today.
