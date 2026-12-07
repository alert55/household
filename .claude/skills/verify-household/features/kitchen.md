# Kitchen

Kitchen tracks the pantry. Items are either running low or in stock. Tapping a low item puts it back in stock, and `Running low` on an in-stock item moves it the other way. `Add to list` turns the running-low items into a shopping list with tick boxes. `Finish the shop` then puts every ticked item back in stock and closes the list. The `⋯` on an item opens an edit sheet to rename it, change whether it is low, or delete it.

## Sub-features

- `kitchen-low` lists low items under `RUNNING LOW · N`, with a header that reads `N THINGS RUNNING LOW`. Tapping an item restocks it.
- `kitchen-stock` lists in-stock items under `IN STOCK`, each with a `Running low` button.
- `kitchen-list` is `Add to list`, which builds the `SHOPPING LIST` from the low items (`0 of N got`). Each item has a tick box that strikes through when ticked.
- `kitchen-finish` is `Finish the shop · N restocked →`. It puts the ticked items back in stock and closes the list, with the flash `N thing(s) back in stock.`.
- `kitchen-edit` is `Edit <item>`. It covers rename, `Running low`, and the two-tap `Delete from pantry`.

## How to get to it (user POV)

- Tap `Kitchen` in the bottom nav.
- On Home, tap the `Running low` link.
- Add a pantry item from `+` on Kitchen, which opens on `Pantry item` (see [add-sheet.md](./add-sheet.md)).

## Driving it with hh

Preconditions:

- `$H doctor` reports `fit to drive`.
- `$H goto "/"` then `$H goto "#kitchen"`. The baseline is `RUNNING LOW · 3` (Milk, Dish soap, Rice), and `IN STOCK` has 6 items: Eggs, Coffee, Bread, Cooking oil, Pasta and Washing powder. There is no shopping list yet.

Steps:

- **Build the list.** Tap `Add to list`. Run `$H click --role button --name "Add to list"`. The output shows `banner="Added to the list."`. Then run `$H expect --text "SHOPPING LIST"` and `$H expect --text "0 of 3 got"`.
- **Tick an item.** Run `$H click --role checkbox --name Milk`, then `$H expect --role checkbox --name Milk --checked --crossed`. Milk is struck through and the finish button reads `Finish the shop · 1 restocked →`.
- **Finish the shop.** Run `$H click --role button --name "Finish the shop · 1 restocked →"`. The output shows `banner="1 thing back in stock."`. Then run `$H expect --text "RUNNING LOW · 2"` and `$H expect --no-text "SHOPPING LIST"`. Milk is now under `IN STOCK`, which reads `7 items`.
- **Mark an item low.** Run `$H click --role button --name "Running low" --nth 0`, which acts on the first in-stock row. Then run `$H expect --text "RUNNING LOW · 3"`; that item now sits under `RUNNING LOW`.
- **Restock by tapping.** Run `$H click --role button --name Rice`, which acts on the low item, then `$H expect --text "RUNNING LOW · 2"`.
- **Edit an item.** Run `$H click --role button --name "Edit Milk"`. A sheet named `Edit pantry item` opens with `What`, a `Running low` dropdown (`Yes, running low` or not), `Save` and `Delete from pantry`. Rename it with `$H fill --role textbox --name What "Oat milk"` and `$H click --role button --name Save`, then run `$H expect --text "Oat milk"`.
- **Proof.** Take `$H shot kitchen-<step>` and `$H aria kitchen-<step>` before and after each change. The aria snapshot shows the list's checked boxes.

## Gotchas

- `Milk` is both a low-item button and, once the list exists, a list checkbox. Always pass `--role` (`button` to restock, `checkbox` to tick on the list).
- Every in-stock row has a button named `Running low`, so you need `--nth`, which counts in the order the `IN STOCK` list shows. Items just restocked go to the top (after the shop, Milk is first), so check with `$H text` first.
- The finish button's name carries the count (`Finish the shop →` with nothing ticked, `Finish the shop · 1 restocked →` after one tick). Click the name the screen shows now.
- The `RUNNING LOW` heading and the `N THINGS RUNNING LOW` header both change. Assert the `RUNNING LOW · N` form, which is unique.
- `Delete from pantry` is two-tap (`Tap again to delete`) and has no undo even in the live app. Drive it only on an item you added in this run.
