# Money

Money shows this week's spending against the weekly budget, the bills due soon, and this week's recent expenses. Paying a bill is one tap: it records an expense in the bill's name, so the bill leaves `DUE SOON`, appears under `RECENT`, and the week's spend rises. The `⋯` on a bill or expense opens an edit sheet. Adults see the bills' `Pay` and edit controls; a child sees the totals.

## Sub-features

- `money-week` is the week header (`DEC 1 – 7`), the spend (`฿3,120` of `฿6,000`) and what is left (`฿2,880 left · 3 days to go`).
- `money-due` lists bills under `DUE SOON · N` with their due labels (`Due today`, `Due tomorrow`) and a `Pay` button.
- `money-pay` is `Pay`. It flashes `Paid, and recorded as an expense.`, removes the bill from `DUE SOON`, adds it at the top of `RECENT`, and raises the week's spend by the bill's amount.
- `money-recent` lists this week's expenses under `RECENT` (`N this week`), each with who paid and when.
- `money-edit` is `Edit <bill>` and `Edit <expense>`. Deleting an expense that paid a bill unpays the bill (`Tap again — the bill will be unpaid`).
- `money-add` adds an expense or a bill through `+`, which opens on `Expense` here (see [add-sheet.md](./add-sheet.md)).

## How to get to it (user POV)

- Tap `Money` in the bottom nav.
- On Home, tap `Pay` on a bill in Needs you. It is the same payment, and the result shows here.

## Driving it with hh

Preconditions:

- `$H doctor` reports `fit to drive`.
- `$H goto "/"` then `$H goto "#money"`. The baseline is:
  - `฿3,120` of `฿6,000`, with `฿2,880 left`.
  - `DUE SOON · 2`: `Water bill · ฿740`, due today, and `Internet · ฿1,200`, due tomorrow.
  - `RECENT` with `5 this week`: Market ฿700, Groceries ฿880, Pharmacy ฿220, Petrol ฿900 and School supplies ฿420.

Steps:

- **Read the week.** Run `$H expect --text "฿3,120"`, `$H expect --text "฿2,880 left"` and `$H shot money-before`.
- **Pay a bill.** Pay the Water bill, which is the first `Pay`. Run `$H click --role button --name Pay --nth 0`. The output shows `banner="Paid, and recorded as an expense."`.
- **Check every effect of paying.** Run `$H expect --text "DUE SOON · 1"`, `$H expect --no-text "Water bill · ฿740"`, `$H expect --text "฿3,860"`, `$H expect --text "฿2,140 left"` and `$H expect --text "6 this week"`. `Water bill` is now the top `RECENT` row (`Jamie · today`, `฿740`).
- **Second view.** Run `$H goto "#home"` then `$H expect --no-text "Water bill"`. Needs you no longer lists it.
- **Edit an expense.** Run `$H goto "#money"`, then `$H click --role button --name "Edit Market"`. A sheet named `Edit expense` opens with `What`, `How much`, `Save` and `Delete expense`. Run `$H fill --role textbox --name "How much" "750"` and `$H click --role button --name Save`, then `$H expect --text "฿3,910"`: the spend after the Water bill payment, plus the extra ฿50.
- **Proof.** Take `$H shot money-after` and `$H aria money-after`. The `Pay` click output plus the before and after totals prove the payment and the expense it recorded.

## Gotchas

- Both bills have a button named `Pay`. Use `--nth 0` for the first in the list (the soonest due), and confirm with `$H text` that the order is what you expect.
- The amounts are Thai baht with a `฿` sign and thousands commas (`฿3,860`). Assert them exactly as shown.
- The week header and `N days to go` depend on today's date. Don't hard-code `DEC 1 – 7` in an assertion you expect to keep passing.
- Paying is a single tap, not two, and is final for the session. Re-run from `$H goto "/"` to get the bill back.
- Live-only behavior: that `pay_bill` records the expense once (no double-pay) and that the next bill in a repeating series appears. Demo mode can't show either.
