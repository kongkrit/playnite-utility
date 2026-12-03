# Progress

## Since v1.0.8

No commits yet. `main` and the `v1.0.8` tag are both on GitHub. One uncommitted change:

- **Count and Export .csv on Modified:** the tab now has the edit tabs' second control line, "N changed" and **Export .csv** (its `data-mode` gains `modified`).
  - The count includes every game that differs from the file, even those the filters hide, as the edit tabs count. `renderModified()` now runs `edited()` before `shown()` and `matches()`.
  - **Export .csv** saves the whole working list, as on the edit tabs. `exportWorking()` names it `games-modified_YYYYMMDD_HHMM.csv` from the tab's name, unchanged.
  - The Export pop-up's help line and the README name `games-modified_…`. The README's Modified section explains the count and the export.

Tested in headless Edge on made-up CSVs:

- The second line shows only the count and the button.
- A name filter that hides a game shrinks the list but not the count, and an undo lowers the count.
- **Export .csv** sets the Export pop-up's path placeholder to `games-modified_…csv`.
- With 100 changed games, the page doesn't scroll, and the list ends at `main`'s 48px bottom padding, as on the edit tabs.

None of it has been run in Playnite's real console.

## Current state

- **Release workflow:** work until the local copy is right, run `/wrapup`, then `/bump-version`. Push with the command it prints.
- **Text style:** UI labels are in sentence case, except **Playnite Utility**. Playnite's status values (`Not Played`, `On Hold`, `Plan to Play`) and the CSV column names the code looks up (`MODES.status.column`, `'Time Played'`) keep Playnite's capitals, because the page and the script match them exactly. All English prose uses the Oxford comma (CLAUDE.md, Conventions).
- **Modified tab:** `renderModified()` and its click handler sit after the Diff section in `index.js`. It shares `edited()` and `EDIT_KEYS` with Diff. Its table is `.games`, so the column names fill in automatically, but it sits outside `.lists`, so no container query hides its columns. Narrow widths haven't been tested on it.
- **Icons:** `export.svg` and `gear.svg` are Lucide icons, and `narrow.svg` and `widen.svg` are drawn in the same style (24-unit grid, 1.5 stroke). All four load with `<img>`. An `<img>` can't inherit the page's text color, so each repeats the `--text` colors from `styles.css` through `light-dark()`. If those colors change, change all four.
- **Height limit:** the `284px` in `.scroll` was measured for the edit tabs: the top bar, two control lines, the list heading, and `main`'s 24px top and 48px bottom padding. Re-measure it whenever any of those change. Modified now has the same two lines, so its list also reaches the bottom. Filter's and Diff's lists end about 34px and 92px above the bottom, because their bars are shorter.
- **Column hiding vs. page width:** all six columns need each list at least 46rem wide, which takes a `main` width of about 95rem. One Narrow click from the start (90rem) hides Time played.
- **Testing without a browser window:** use headless Edge on a scratch copy of `index.html` with a `<base href>` that points at the repo. Any test script must sit inside a function, because `index.js` already declares a top-level `$`.
  - **Loading data:** build made-up CSVs as `File` objects in the test script, set a file input's `files` through `DataTransfer`, and fire `change`.
  - **Timing:** use `--virtual-time-budget` so async work finishes before `--dump-dom` or `--screenshot`. Virtual time runs ahead of `FileReader`, so wait until the page changes rather than for a fixed delay. Render only updates the current tab's list, so wait on that tab's list.
  - **Launching:** on Windows, launch Edge from the PowerShell tool with `Start-Process -RedirectStandardOutput`. Redirecting from Git Bash gave an empty dump.
  - **Downloads:** a test that clicks an export button starts a download that keeps headless Edge running after it writes the dump, so `Start-Process -Wait` never returns. Check an export through what it changes on the page, such as the Export pop-up's path placeholder, and stop the leftover Edge processes, picked by start time.
  - **Results:** have the test write a JSON `<pre>` into the page, then pull it out of the `--dump-dom` output and HTML-decode it.
  - **Theme:** headless Edge renders dark by default. `--blink-settings=preferredColorScheme=1` forces light.
  - **PowerShell variable names ignore case,** so a loop variable `$s` overwrites `$S`.
  - **Page scroll:** to check it, load about 100 rows. A few rows never fill the list.
- **Inline SVG in HTML:** the `hidden` attribute doesn't hide an inline `<svg>`. Hide a symbol container with a `display: none` class, which `<use>` still finds.
- **Testing a script without Playnite:** build a mock `$PlayniteApi` with `Add-Type`. Use C# classes shaped like the SDK, with `Tags.Add(string)`, `Games.Update(game)`, and a `Game.TagIds` that can be null. Run the script with `Invoke-Expression` in Windows PowerShell 5.1, as Playnite's console does.
- **Playnite SDK facts, confirmed in the real console:**
  - `$PlayniteApi.Database.Tags.Add(name)` returns the tag and creates it if it's new.
  - `Game.TagIds` is a `List<Guid>`, or null on a game with no tags.
  - Playnite exports a game's tags in its own order (alphabetical, it seems), not the order they were added. That's harmless, because the page compares tags regardless of order.

## Next steps

- **Release:** run `/bump-version` to commit this file and tag `v1.0.9`. Then push with the command it prints.
- **Try the Modified tab on a real library:** make edits on several tabs, undo some on Modified, and check that the Export script lists only what's left.
- **Test the PC-to-PC tag copy in Playnite's real console:**
  1. Drop an unedited export from another PC and open Export.
  2. Tick **Set tags**, with **List only modified entries** unticked.
  3. Paste the script, and check that the missing tags are created and added to the matching games.
- **Optional:** in the real console, remove a game's only tag, and check that the export shows its Tags empty. So far only the mock has tested this.
- **Optional:** let each list fill the height that's left, so Filter's and Diff's lists also reach the bottom and the `284px` constant goes away.

## Open questions

- **Games Diff added, on Modified:** their file row is empty, so every filled cell reads like ` → Beaten`, and an undo can only empty a cell. A Time played of 0 even shows as an empty highlighted cell. Should a click on an added game remove it from the working list instead?
- **Column-hiding widths:** the 46, 40, 34, and 26rem cut-offs were judgment calls on made-up data. Should they be tuned after use on a real library?
- **Lucide credit:** the credit lines name only "Lucide Contributors". Lucide's license also credits Cole Bemis for parts that come from Feather. Add that name?
