---
name: verify-household
description: Launch, drive and capture proof from the Household web app (the family chores, kitchen and money PWA in this repo) in demo mode, using the headless-Chrome `hh` helper. Use it to confirm a UI change works the way a user would see it (ticking tasks, Needs you, Clear all, the + sheet, Kitchen, Money), before committing or when asked to "check it in the real app". Demo mode only; it never touches the live Supabase household.
---

# Verify the Household app

The app is a static single-page PWA (`index.html`, `app.js`, `data.js`, `styles.css`) with hash routes `#home`, `#tasks`, `#kitchen`, `#money` and `#rewards`. With an empty `window.HOUSEHOLD_CONFIG` in `config.js` it runs on in-memory **demo data**: a household of Jamie and Sam (adults) and Alex (child), with nothing saved. This skill always runs it that way.

**Why demo only.** The checked-in `config.js` points at the family's real Supabase project. Signing in needs a code emailed to a real person, and every click would change the real household. So this skill never drives the live app or the developer's own server on port 8792. Database rules (RLS, the `skip_occurrence`, `retire_task` and `pay_bill` functions) are out of reach here; check those with the scripts in `tools/` and the migration notes in `supabase/`, and say so in your report.

All commands below run from the repo root. `hh` is `.claude/skills/verify-household/scripts/hh`:

```bash
H=.claude/skills/verify-household/scripts/hh
```

It needs `node` (18+ for the built-in WebSocket; 26 is installed), `python3`, `curl`, `lsof` and Google Chrome at `/Applications/Google Chrome.app` (or set `HH_CHROME`). Nothing is downloaded.

## Launch

```bash
$H launch
```

What it does:

1. Copies the app into a private folder under `$TMPDIR/verify-household/<run>/site`.
2. Writes an empty `config.js` there. That file is verification scaffolding: it is never written into the repo, and `hh stop` deletes it with the run.
3. Serves the copy with `python3 -m http.server` on 127.0.0.1, at the first free port from 8793.
4. Starts headless Chrome with its own profile and a debug port, at the first free port from 9333.
5. Opens `/` and waits until Home has drawn the demo board.

Ready means it prints:

```
READY run=20261207-215911 url=http://127.0.0.1:8793 debug=9333
evidence: /Volumes/NVME/household-app/.claude/verify-evidence/20261207-215911
```

If anything fails, launch takes down what it started and exits non-zero. Each launch is a fresh run with its own ports, profile and state, so several runs can live side by side. Commands act on the newest run; set `HH_RUN_ID=<run>` to address another, and `$H runs` lists them. Every run serves the checkout as it is on disk at launch, so **relaunch after editing app files**. `doctor` catches a stale copy.

## Doctor

```bash
$H doctor
```

This is read-only. Run it before driving, and again whenever anything looks off. It checks:

- the server and Chrome processes this run recorded are alive;
- each owns its port;
- the served `config.js` has no Supabase project (demo mode);
- the served `index.html`, `app.js`, `data.js` and `styles.css` match the checkout byte for byte;
- the page is on this instance with a screen showing.

It ends with `doctor: run … is fit to drive`, or, with exit 1, `do not drive run …`. If the only failure is stale code, run `$H stop` then `$H launch`.

## Drive

The page is a 375×812 phone viewport. Every command finds elements the way a user does: by **role and visible name** (the accessible name: `aria-label`, else the label text, else the element's text). It clicks with real mouse events at the element's centre and refuses if something covers it (for example an open sheet). It waits for the page to go quiet before returning. When a command can't find a match, it lists what is visible, so read that list before guessing again.

| Command | What it does |
|---|---|
| `$H goto "/"` | Reload Home. **Resets the demo data** to the baseline. |
| `$H goto "/?as=alex"` | Reload as another member (`jamie` is the default, `sam` adult, `alex` child). Also resets the data. |
| `$H goto "#tasks"` | Switch screen like the nav does. Keeps the current demo data. |
| `$H click --role button --name "Clear all"` | Click by role and exact name; a name that differs only in case also matches. |
| `$H click --role button --name Pay --nth 0` | Several matches: `--nth` picks one, counting from 0 in page order. |
| `$H click --css "#needs-clear"` | A CSS escape hatch, for when no name is unique. Prefer role and name. |
| `$H fill --role textbox --name What "Bin day"` | Replace a text field's contents by typing. |
| `$H fill --role textbox --name Time "0730a"` | Time and date boxes take the keys a user types. They are 12-hour here, so `0730a` is 07:30 and `0530p` is 17:30. A date is `12082026` (MM DD YYYY). It prints the resulting value and fails if the box stayed empty. |
| `$H choose --name Who "Alex"` | Pick a `<select>` option with the keyboard, then verify it. |
| `$H press Escape` | Press Enter, Escape, Tab, Backspace, ArrowDown or ArrowUp. |
| `$H text` / `$H text --css "#needs-list"` | Print visible text: the banner, the current screen and any open sheet. |
| `$H expect --text "NEEDS YOU · 1"` | Assert visible text (`--no-text` for its absence; `--css` narrows the scope). Exits 3 and prints the visible text on failure. |
| `$H expect --role checkbox --name "Trash to the curb" --checked --crossed` | Assert state: `--checked`, `--unchecked`, `--crossed` (struck through), or `--absent`. |
| `$H wait --text "Cleared." --ms 5000` | Wait for text to appear. |
| `$H aria <name>` | Accessibility snapshot of the page, saved as `<name>.aria.txt`. |
| `$H shot <name>` | Full-page PNG, saved as `<name>.png` (`--viewport` for the visible part only). |
| `$H probe` | JSON: url, title, screen, open sheet, banner text. |

Real handles in this app. Use them as written:

- **Nav (`Primary`).** Links `Home`, `Tasks`, `Kitchen` and `Money`; button `Add something` (the `+`).
- **Sheet** (the bottom panel for add and edit).
  - Dialog named `Add` or `Edit task`, `Edit bill`, and so on.
  - Button `Close`.
  - Kind buttons `Task`, `Event`, `Expense`, `Pantry item`, `Bill` and `Reward`.
  - Submit button `Add`, or `Save` when editing.
  - Form errors show inside the sheet, for example `Give it a name.`.
- **Edit buttons.** A row's `⋯` button is named `Edit <title>`, for example `Edit Feed the dog` or `Edit Milk`.
- **Two-tap actions.** Destructive buttons never open a browser dialog. The first tap renames the button to its confirm text and the second tap acts: `Clear all` becomes `Tap again to clear 1`, and `Remove` becomes `Tap again to remove`. Click the new name. The armed state lasts about 4 s.
- **Flash messages** replace the banner text for 2.6 s, for example `Added.`, `Cleared. No points, and no streak broken.` and `Paid, and recorded as an expense.`. `probe` and every click report the banner, so the flash is easy to capture right after the action.
- **Section headings render in capitals.** They read `NEEDS YOU · 2`, `CARRIED OVER · 1`, `RUNNING LOW · 3` and `DUE SOON · 2`. Field labels are capitals too (`WHAT`, `WHO`), but name matching ignores case, so `--name Who` works.

What each screen holds, with the exact steps to drive it, is in [features/README.md](features/README.md) and one file per feature. Read the matching feature file before driving.

## Evidence

Every run writes to `.claude/verify-evidence/<run>/` in the repo. The directory is git-ignored and survives `hh stop`.

- `run.txt` holds the run id, start time (DD/MM/YYYY), the commit (marked `+ uncommitted changes` when the app files differ from HEAD) and the URL.
- `transcript.log` gets every drive command appended automatically, with its output and exit code. This is the record of the actions taken.
- `<name>.png` and `<name>.aria.txt` come from `shot` and `aria`. Name them `<feature-id>-<step>`, for example `needs-tick-after.png`.
- `server.log` is the web server's request log, copied in at stop.

Proof standards:

- **Drive the real user path.** Click and type through the UI. Never call `data.*` functions or set state through `javascript_tool`/`evaluate`; demo mode already stands in for the database at the app's own boundary (`data.js`), and that is the only mock allowed.
- **Capture the action and the result**, not only the final screen. Take a shot or aria snapshot before the action. Keep the click's own output, which carries the flash. Then take a shot and aria snapshot after, plus an `expect` for each claim.
- **Check the side effect from a second view.** Ticking a slipped chore on Home should also show on Tasks (`CARRIED OVER`), and paying a bill should add a row under Money `RECENT` and raise the week's spend. Switch screens with `goto "#…"`, which keeps the data; a reload would reset it.
- **Say what demo mode can't prove.** Persistence across reloads, other members' devices, RLS and server functions are not exercised. A change in those areas needs a `tools/` check or a live test by the user, and the report says so.
- **Report failures as failures.** If a journey's precondition is missing from the demo data, report the journey as failed, with the reason, and add it to that feature's Gotchas. Never weaken an `expect` to get a pass.

## Cleanup

```bash
$H stop
```

It kills only the two process ids this run recorded (TERM, then KILL after 5 s), never by name. It checks both ports are free, copies `server.log` into the evidence, and deletes the run's private folder (site copy, scaffolding `config.js`, Chrome profile). It then lists the evidence it kept. Run it after every run, **including failed ones**, so no headless Chrome or server is left behind. `HH_RUN_ID=<run> $H stop` stops an older run; `$H runs` shows any still up.

Evidence directories are never removed by the skill. Delete old ones by hand when no longer needed.

## Helpers

- `scripts/hh` (bash) handles launch, doctor, runs and stop, and passes drive commands to `cdp.mjs` while writing them to the transcript. `$H help` prints its usage.
- `scripts/cdp.mjs` (Node, no dependencies) is the Chrome DevTools Protocol driver behind every drive command. It reads `HH_URL`, `HH_CDP_PORT` and `HH_EVIDENCE` from the run's state; call it through `hh`, not directly.
- Exit codes: `0` ok, `2` the command could not run (no match, bad arguments, nothing launched), `3` an `expect` failed.
