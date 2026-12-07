# Needs you

Needs you, at the top of Home, lists what is waiting on the family: chores that slipped past their day, and bills due soon. Anyone can tick a slipped chore done late. It stays in the list, struck through, and no longer counts. An adult can nudge the person a chore belongs to, pay a bill, or wipe the slipped chores away with a two-tap `Clear all`; that marks them skipped, so no points are given and no streak breaks.

## Sub-features

- `needs-list` shows slipped chores and due bills with a count in the heading (`NEEDS YOU · 2`).
- `needs-tick` ticks a slipped chore done late: the box is checked, the title is struck through, and the heading count drops. Unticking undoes it.
- `needs-clear` is the adult-only two-tap `Clear all`, which removes every slipped chore that is still open.
- `needs-nudge` is `Nudge` on someone else's slipped chore. It flashes `Nudged.`, and the row then shows that they were nudged.
- `needs-pay` is `Pay` on a due bill. It flashes `Paid, and recorded as an expense.` and adds the expense on Money.
- `needs-child` is the child's view: the same rows, with no `Clear all` and no `Pay`.

## How to get to it (user POV)

- Open the app: Home is the first screen. Or tap `Home` in the bottom nav.
- The same slipped chores appear on Tasks under `CARRIED OVER`, with the same tick box.

## Driving it with hh

Preconditions:

- `$H doctor` reports `fit to drive`.
- `$H goto "/"`: the baseline, as Jamie. `NEEDS YOU · 2` holds `Trash to the curb` (Alex's, slipped yesterday) and `Water bill · ฿740`.

Steps:

- **See the list.** Open Home. Run `$H expect --text "NEEDS YOU · 2"` and `$H shot needs-before`. Both rows show, with a `Clear all` button.
- **Tick a slipped chore.** Tick `Trash to the curb`. Run `$H click --role checkbox --name "Trash to the curb"`. Then run `$H expect --role checkbox --name "Trash to the curb" --checked --crossed` and `$H expect --text "NEEDS YOU · 1"`. The row stays, checked and struck through, and the count drops to 1.
- **Second view.** Run `$H goto "#tasks"` then `$H expect --role checkbox --name "Trash to the curb" --checked --crossed`. Tasks shows it ticked under `CARRIED OVER`. Return with `$H goto "#home"`.
- **Untick.** Run `$H click --role checkbox --name "Trash to the curb"` then `$H expect --text "NEEDS YOU · 2"`. It is open again.
- **Clear all, first tap.** Tap `Clear all`. Run `$H click --role button --name "Clear all"` then `$H expect --text "Tap again to clear 1"`. Nothing is removed yet; the count is of open slipped chores only (bills are not cleared).
- **Clear all, second tap.** Tap it again within 4 s. Run `$H click --role button --name "Tap again to clear 1"`. The click output shows `banner="Cleared. No points, and no streak broken."`. Then run `$H expect --no-text "Trash to the curb"`, `$H expect --text "NEEDS YOU · 1"` and `$H expect --role button --name "Clear all" --absent`. Only the Water bill is left, and `Clear all` hides.
- **Nudge.** On a fresh baseline (`$H goto "/"`), run `$H click --role button --name Nudge`. The output shows `banner="Nudged."`. The row then shows a quiet status in place of the button.
- **Pay.** Run `$H click --role button --name Pay`. The output shows `banner="Paid, and recorded as an expense."`. Then run `$H goto "#money"` and `$H expect --text "DUE SOON · 1"`. The Water bill is the top expense under `RECENT`.
- **Child view.** Run `$H goto "/?as=alex"`, then `$H expect --role button --name "Clear all" --absent` and `$H expect --text "Sam nudged you"`. Alex sees the chore and bill with no `Clear all` and no `Pay`.
- **Proof.** After each step that changes something, run `$H shot needs-<step>` and `$H aria needs-<step>`.

## Gotchas

- `Clear all` names its count on the first tap. With a different baseline the confirm reads `Tap again to clear N`. Click whatever the first tap shows, which `$H text --css "#needs-list"` or the `visible:` list will reveal.
- The armed `Clear all` resets after about 4 s. Don't put a slow step (a full-page shot) between the two taps.
- A ticked row is not cleared by `Clear all`: it is done, not slipped. If you tick first and then clear, the ticked row stays and the confirm count is lower.
- Ticking counts as done, so a child earns the chore's points. Clearing marks it skipped, so nothing is earned. Don't assert points change on clear.
- A non-hash `goto` resets the demo data. Use `goto "#tasks"` for the second view, not `goto "/#tasks"`.
- Live-only behavior is not provable here: that Clear all calls the `skip_occurrence` function for each chore, and that the change reaches other devices.
