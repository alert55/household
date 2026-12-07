# Household verification map

This directory is the maintained source for verifying what a user of the Household app can see and do. Read this index before driving the app, then use the matching feature file as the recipe. Commands use `H=.claude/skills/verify-household/scripts/hh` from the repo root (see [../SKILL.md](../SKILL.md)).

## Baseline preconditions

- A run started by `$H launch` in this session, and `$H doctor` reports `fit to drive`. Never drive the developer's server on port 8792 or the published site.
- Demo mode. The baseline is what `$H goto "/"` shows as Jamie (adult), dated today:
  - **Home.**
    - Heading `Morning, Jamie`.
    - `NEEDS YOU · 2`: the slipped chore `Trash to the curb` (`Alex · slipped yesterday`, with a `Nudge` button) and the bill `Water bill · ฿740` (`Due today`, with a `Pay` button). Also a `Clear all` button.
    - `TODAY`, `3 of 8 done`.
  - **Tasks.**
    - `CARRIED OVER · 1`.
    - Today's tasks by person: Jamie has 2, Sam 3, Alex 4.
    - Alex has 85 points.
  - **Kitchen.** `RUNNING LOW · 3` (Milk, Dish soap, Rice) and 6 items `IN STOCK`.
  - **Money.**
    - This week: `฿3,120` of `฿6,000`.
    - `DUE SOON · 2`: Water bill ฿740, due today; Internet ฿1,200, due tomorrow.
    - 5 recent expenses.
- `$H goto "/?as=sam"` gives the other adult. `$H goto "/?as=alex"` gives the child, who has no `Clear all` and no `Pay`, and whose `+` offers only `Expense` and `Pantry item`.

## Driving conventions

- Start every recipe with `$H goto "/"` (or `"/?as=…"`), which resets the demo data. Within a recipe, change screens with `$H goto "#tasks"` and the like, which keeps the data. A reload loses every change made so far.
- Prefer `--role` with `--name`, using the names in the feature files. Use `--nth` only where the same name repeats in a list (`Pay`, `Running low`), and `--css` only as a last resort.
- Treat names as literal, including `·`, `→` and `฿`. When a click finds no match, read the `visible:` list it prints: names that carry a count change as you act (`Finish the shop →` becomes `Finish the shop · 1 restocked →`).
- Two-tap buttons: click once, assert the confirm text, then click the button again by its new name.
- Never use `javascript_tool` or page scripts to change state. Everything goes through clicks and typing.

## Proof and skip reporting

- For each journey, capture before and after (`$H shot`, `$H aria`), keep the action's own output (which carries the flash message), and add an `$H expect` for every claim made in the report.
- Prove side effects from a second screen (Home and Tasks share slipped chores; paying a bill adds a Money expense).
- Name artifacts `<feature-id>-<step>` so a reader can match them to the map.
- Report the run id, the commit from `run.txt`, the member driven (`?as=`), and the feature IDs covered.
- Say plainly what demo mode can't cover: saving to Supabase, RLS, server functions, other devices, the emailed sign-in. Do not call those verified.
- A recipe that can't run (a missing precondition, a handle that no longer exists) is reported as failed, with the command and its output. Don't report one entry point as verified through a different one.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior, then exactly four H2 sections in this order:

1. `Sub-features` lists short IDs, one line per behavior.
2. `How to get to it (user POV)` lists every way a user reaches it.
3. `Driving it with hh` starts with `Preconditions:`. Then come labeled bullets, each pairing a user action with the exact `$H` command and the observable result.
4. `Gotchas` lists traps that can waste or invalidate a run.

Keep implementation details out. Name only user paths, handles, required state, commands and observable proof.

## Features

- [Needs you](./needs-you.md): Home's list of slipped chores and due bills. Covers ticking a slipped chore (struck through, still counted as done), Nudge, Pay, and the adult-only two-tap `Clear all`.
- [Today's tasks and the edit sheet](./today-tasks.md): the Tasks screen. Covers ticking tasks by person, carried-over chores, points for a child, and editing, skipping or removing a task.
- [The + add sheet](./add-sheet.md): adding a task, event, expense, pantry item, bill or reward. Covers the per-screen default kind, child-only fields, validation, and what an adult or a child may add.
- [Kitchen](./kitchen.md): running low, in stock, building the shopping list, finishing the shop, and editing an item.
- [Money](./money.md): the week's spend against budget, paying a due bill, recent expenses, and editing a bill or expense.
