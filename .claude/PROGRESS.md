# Progress

## Since v1.0.7

Three commits, all pushed to `main`, and the `v1.0.7` tag is on GitHub too. The rest is uncommitted.

- **`/bump-version`** (`0488e72`, `db8c82b`): it always reminds that a plain `git push` sends only `main`. It compares local tags with `git ls-remote --tags origin`, and adds any tag GitHub lacks to the push command it prints.
- **Width icons preview** (`07ce24e`): `.design/` is now `.designs/`. `width-icons.html` embeds its icons and the CSS it needs, so it opens on its own.
- **Modified tab** (uncommitted), between Filter and Diff:
  - It lists only the working list's games that differ from the dropped file, from edits on any tab, in file order. `edited()`, now shared with Diff's **Show only diff**, decides that.
  - A changed cell sits on Diff's amber `.changed` background and reads old → new: `Playing → Completed`, `False → True`, `1.0 h → 2.0 h`, or tags with a removed one struck through. It reuses `SET_VALUE.cell` and `MODES.tag.cell`.
  - A click on a changed Hidden, Completion status, Time played, or Tags cell puts back the file's value. Those four are `EDIT_KEYS`, which Diff's `diffKeys` now uses too. Name and Sources are never clickable.
  - **Filter by status**, **Source:**, **Filter by name**, **Tag:**, and **Show all** narrow the list. The heading reads `Modified (N) · click a highlighted value to undo it`.
  - The Export pop-up shows its script on this tab. The pop-up's help and the README each have a Modified section.
- **Sentence case** (uncommitted): **Set completion status** (the tab and the Export box), **Target completion status**, and the column names **Completion status** and **Time played**, plus the help and README lines that quote them. **Playnite Utility** keeps its capitals.
- **Oxford comma** (uncommitted): added to the lists that lacked it in the help text, README, comments, and CLAUDE.md. CLAUDE.md's Conventions now require it in all English prose.

Tested in headless Edge on made-up CSVs:

- **Modified:** only changed games show, with highlighted old → new cells. Each cell undoes on its own, and a game with nothing left changed leaves the list. An undo lowers the Set completion status tab's count. Diff's Time played copy and an added game show up. All five filters narrow the list, the Export pop-up ticks the right boxes, and screenshots in dark and light match Diff's amber.
- **Sentence case:** the labels, and the column names on a Set tab, Modified, and Diff. Marking and filtering `Not Played` still works, and the script still reads the `Completion Status` column.

None of it has been run in Playnite's real console.

## Current state

- **Release workflow:** work until the local copy is right, run `/wrapup`, then `/bump-version`. Push with the command it prints.
- **Text style:** UI labels are in sentence case, except **Playnite Utility**. Playnite's status values (`Not Played`, `On Hold`, `Plan to Play`) and the CSV column names the code looks up (`MODES.status.column`, `'Time Played'`) keep Playnite's capitals, because the page and the script match them exactly. All English prose uses the Oxford comma (CLAUDE.md, Conventions).
- **Modified tab:** `renderModified()` and its click handler sit after the Diff section in `index.js`. Its table is `.games`, so the column names fill in automatically, but it sits outside `.lists`, so no container query hides its columns. Narrow widths haven't been tested on it.
- **Icons:** `export.svg` and `gear.svg` are Lucide icons, and `narrow.svg` and `widen.svg` are drawn in the same style (24-unit grid, 1.5 stroke). All four load with `<img>`. An `<img>` can't inherit the page's text color, so each repeats the `--text` colors from `styles.css` through `light-dark()`. If those colors change, change all four.
- **Height limit:** the `284px` in `.scroll` was measured for the edit tabs: the top bar, two control lines, the list heading, and `main`'s 24px top and 48px bottom padding. Re-measure it whenever any of those change. Filter's and Diff's lists end about 34px and 92px above the bottom, because their bars are shorter. Modified has one control line, like Filter; its gap wasn't measured.
- **Column hiding vs. page width:** all six columns need each list at least 46rem wide, which takes a `main` width of about 95rem. One Narrow click from the start (90rem) hides Time played.
- **Testing without a browser window:** use headless Edge on a scratch copy of `index.html` with a `<base href>` that points at the repo. Any test script must sit inside a function, because `index.js` already declares a top-level `$`.
  - **Loading data:** build made-up CSVs as `File` objects in the test script, set a file input's `files` through `DataTransfer`, and fire `change`.
  - **Timing:** use `--virtual-time-budget` so async work finishes before `--dump-dom` or `--screenshot`. Virtual time runs ahead of `FileReader`, so wait until the page changes rather than for a fixed delay.
  - **Launching:** on Windows, launch Edge from the PowerShell tool with `Start-Process -RedirectStandardOutput`. Redirecting from Git Bash gave an empty dump.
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

- **Release:** run `/bump-version` to commit everything and tag `v1.0.8`. Then push with the command it prints.
- **Try the Modified tab on a real library:** make edits on several tabs, undo some on Modified, and check that the Export script lists only what's left.
- **Test the PC-to-PC tag copy in Playnite's real console:**
  1. Drop an unedited export from another PC and open Export.
  2. Tick **Set tags**, with **List only modified entries** unticked.
  3. Paste the script, and check that the missing tags are created and added to the matching games.
- **Optional:** in the real console, remove a game's only tag, and check that the export shows its Tags empty. So far only the mock has tested this.
- **Optional:** let each list fill the height that's left, so Filter's, Modified's, and Diff's lists also reach the bottom and the `284px` constant goes away.

## Open questions

- **Games Diff added, on Modified:** their file row is empty, so every filled cell reads like ` → Beaten`, and an undo can only empty a cell. A Time played of 0 even shows as an empty highlighted cell. Should a click on an added game remove it from the working list instead?
- **Column-hiding widths:** the 46, 40, 34, and 26rem cut-offs were judgment calls on made-up data. Should they be tuned after use on a real library?
- **Lucide credit:** the credit lines name only "Lucide Contributors". Lucide's license also credits Cole Bemis for parts that come from Feather. Add that name?
