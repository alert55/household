# The + add sheet

The `+` button in the bottom nav opens a sheet for adding anything to the household: a task, an event, an expense, a pantry item, a bill or a reward. The sheet opens on the kind that fits the screen you are on, and the form changes with the kind. A task for a child asks for points, since only children earn them. A child can add only an expense or a pantry item. The new thing shows up on its screen straight away, with a flash of `Added.`.

## Sub-features

- `add-open` opens the sheet (dialog `Add`) from any screen.
- `add-default-kind` picks the starting kind: Tasks opens on Task, Kitchen on Pantry item, Money on Expense, Rewards on Reward, and Home on whichever kind was used last (Task on a fresh load).
- `add-task` takes `What`, `Who`, `When` (`Just today`, `Every day` or `Weekdays`) and `Time`, plus `Points` when `Who` is a child.
- `add-event` takes `What`, `Who it is about`, `Who takes them`, `Date`, `Time` and `Repeats`. It lands under `COMING UP` on Tasks and on Home.
- `add-expense` takes `What`, `How much` and `Who paid`. It lands under Money `RECENT` and raises the week's spend.
- `add-pantry` takes `What` and `Already low` (`No, just stocked` or `Yes, add to the list`). It lands under Kitchen `IN STOCK` or `RUNNING LOW`.
- `add-bill` takes `What`, `How much`, `Due` and `Repeats`. It lands under Money `DUE SOON` when it is due soon.
- `add-reward` takes `What`, then `Earned by` either `Spending points` (`Points it costs`) or `Keeping a streak` (`Which task`, `Days in a row`).
- `add-validate` shows a form error in the sheet and keeps it open: `Give it a name.`, `How much was it?`, `How many points does it cost?`.
- `add-child` shows a child only the `Expense` and `Pantry item` kinds.

## How to get to it (user POV)

- Tap `+` (named `Add something`) in the bottom nav, from any screen.
- Close it with `✕` (named `Close`).

## Driving it with hh

Preconditions:

- `$H doctor` reports `fit to drive`.
- `$H goto "/"` then `$H goto "#tasks"`, as Jamie.

Steps:

- **Open on Tasks.** Run `$H click --role button --name "Add something"`. The output shows `sheet="Add"`. Then run `$H text --css ".kind.is-on"`, which prints `Task`, and `$H aria add-open`, which shows the dialog `Add` with `WHAT`, `WHO`, `WHEN` and `TIME`.
- **Points appear for a child.** Run `$H choose --name Who "Alex"`, then `$H expect --text POINTS`. The `Points` field appears; with `Jamie` or `Sam` it is not there.
- **Add a repeating task for a child.** Run `$H fill --role textbox --name What "Verify task"`, then `$H choose --name When "Every day"`, then `$H fill --role textbox --name Time "0730a"` (the output ends `value "07:30"`), then `$H fill --role textbox --name Points "15"`, then `$H click --role button --name Add`. The output shows `banner="Added."` and the sheet closes. Then run `$H expect --role checkbox --name "Verify task" --unchecked` and `$H expect --text "+15"`. The task is under Alex with `7:30a` and `+15`.
- **Validation.** Run `$H click --role button --name "Add something"`, then `$H click --role button --name Add` with `What` left empty, then `$H expect --text "Give it a name."`. The sheet stays open with the error. Close it with `$H click --role button --name Close`.
- **Expense from Money.** Run `$H goto "#money"`, then `$H click --role button --name "Add something"`, then `$H text --css ".kind.is-on"`, which prints `Expense`. Then run `$H fill --role textbox --name What "Verify lunch"`, `$H fill --role textbox --name "How much" "250"`, `$H choose --name "Who paid" "Sam"` and `$H click --role button --name Add`. Then `$H expect --text "Verify lunch"` and `$H expect --text "฿3,370"`: it is under `RECENT`, and the week's spend goes from ฿3,120 to ฿3,370.
- **Pantry item from Kitchen.** Run `$H goto "#kitchen"`, then `$H click --role button --name "Add something"`, `$H fill --role textbox --name What "Olive oil"`, `$H choose --name "Already low" "Yes, add to the list"` and `$H click --role button --name Add`. Then `$H expect --text "RUNNING LOW · 4"`.
- **Child kinds.** Run `$H goto "/?as=alex"`, then `$H click --role button --name "Add something"`, then `$H aria add-child`. The dialog lists only `Expense` and `Pantry item`. Then run `$H expect --role button --name Task --absent`.
- **Proof.** Run `$H shot add-<step>` after opening and after adding. The add's click output (`banner="Added."`) and the `expect` on the destination screen together prove it.

## Gotchas

- The selected kind is shown by styling only (the button is not marked pressed for screen readers), so `aria` won't show it. Use `$H text --css ".kind.is-on"`, or tell the kind by its fields (`How much` and `Who paid` mean Expense).
- `Time` and `Date` are native segmented boxes. `fill` types keys: `0730a` or `0530p` for a time, `12082026` (MM DD YYYY) for a date. Pasting `07:30` leaves them empty, which `fill` reports as a failure.
- `Points` only exists while `Who` is a child. Choose `Who` before filling `Points`.
- Field labels render in capitals (`WHAT`, `HOW MUCH`). Name matching ignores case, but `expect --text` does not: assert `POINTS`, not `Points`.
- From Home the sheet keeps the last kind used in this page load. Click the kind button you want (`$H click --role button --name Expense`) rather than relying on the default.
- Adding reloads the screen behind the sheet. Assert on the destination screen after the sheet closes, not inside the sheet.
- A child's `Pantry item` and `Expense` are the only adds the live database accepts from a child. Demo mode enforces this only by hiding the other kinds.
