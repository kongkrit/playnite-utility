/* Playnite Utility (index.html) — vanilla JS, no dependencies. Helpers first, then the page.
 * On the three Set tabs (Set completion status, Tag, Hide/un-hide), clicking a game moves it
 * between list A (without the target) and list B (with the target); the tab picks the target:
 * a Completion Status, a tag, or hidden.
 * The Filter tab edits nothing: it splits games into unmatched (A) and matched (B).
 * The Modified tab lists the games that differ from the file and undoes one cell per click.
 * The Diff tab lines the working list up against a second export and copies values between them.
 */

// ---------- CSV ----------

// RFC 4180 parser. Handles quoted fields, doubled quotes, CRLF/LF, leading BOM.
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { inQuotes = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += c; i++;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

function csvField(v) {
  const s = String(v == null ? '' : v);
  return /["',\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function csvRow(r) { return r.map(csvField).join(','); }

// Writes CRLF + UTF-8 BOM to mirror a Playnite export.
function toCSV(rows) {
  return '﻿' + rows.map(csvRow).join('\r\n') + '\r\n';
}

function timestamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
}

// ---------- Browser helpers ----------

const $ = id => document.getElementById(id);

function download(name, bytes, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showError(id, msg) {
  const el = $(id);
  el.textContent = msg;
  el.hidden = !msg;
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsText(file, 'utf-8');
  });
}

function isCsvName(name) { return /\.csv$/i.test(name); }

// --- settings pop-up: theme and text size. Nothing is saved, so each visit starts at System, Default ---
function initSettings() {
  $('gear').addEventListener('click', () => $('settings').showModal());
  // System removes data-theme, so the colors follow the OS setting, even when it changes.
  initTabs($('theme'), t => {
    if (t === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  });
  // Every font size is in rem, which is <html>'s font size. A percent of the browser's default
  // keeps the user's browser setting as the base; px would override it.
  let size = 100;
  const setSize = pct => {
    size = Math.min(200, Math.max(50, pct));
    document.documentElement.style.fontSize = size + '%';
  };
  $('text-smaller').addEventListener('click', () => setSize(size - 10));
  $('text-default').addEventListener('click', () => setSize(100));
  $('text-larger').addEventListener('click', () => setSize(size + 10));
}

// --- page width: Narrow and Widen step main's max-width by 10rem, from 40rem up to the window's
// width. Nothing is saved, so each visit starts at the width in styles.css ---
function initWidth() {
  const main = document.querySelector('main');
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize); // px per rem
  const widest = () => document.documentElement.clientWidth / rem(); // the window, in rem
  let width = parseFloat(getComputedStyle(main).maxWidth) / rem();
  // Steps from the width that shows, which is the window's when the cap is wider than the window.
  const step = d => {
    width = Math.max(40, Math.min(widest(), Math.min(width, widest()) + d));
    main.style.maxWidth = width + 'rem';
  };
  $('narrow').addEventListener('click', () => step(-10));
  $('widen').addEventListener('click', () => step(10));
}

// --- help pop-up ---
function initHelp() {
  $('export-open').addEventListener('click', () => $('help').showModal());
}

// --- the tabs in group: one is active at a time, like radio buttons; onSelect gets its data-tab ---
function initTabs(group, onSelect) {
  const tabs = group.querySelectorAll('.tab');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(b => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      onSelect(btn.dataset.tab);
    });
  });
}

// --- dropzone wiring ---
function wireDropzone(zoneId, inputId, onFile) {
  const zone = $(zoneId);
  const input = $(inputId);
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  input.addEventListener('change', () => {
    if (input.files && input.files[0]) onFile(input.files[0]);
    input.value = '';
  });
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => {
    e.preventDefault(); zone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => {
    e.preventDefault(); zone.classList.remove('dragover');
  }));
  zone.addEventListener('drop', e => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) onFile(f);
  });
}

// ---------- Page ----------

(function () {
  const TAG_SEP = ', '; // Library Exporter Advanced's default "Lists separator"
  const NO_STATUS = '<NO STATUS>'; // Filter by status choice for an empty Completion Status
  const tagList = v => (v ? v.split(TAG_SEP) : []);
  // tags as a cell value, or the file's value orig when it holds the same tags in another order,
  // so a removed tag added back leaves the row unchanged rather than reordered.
  const tagCell = (tags, orig) => {
    const v = tags.join(TAG_SEP);
    return same('tags', v, orig) ? orig : v;
  };
  // A PowerShell '...' string; single quotes inside are doubled to escape them.
  const psQuote = s => `'${s.replace(/'/g, "''")}'`;
  // For one-value columns. Once changed, a cell reads like "Played → Beaten".
  const SET_VALUE = {
    has: (v, t) => v === t,
    add: (v, t) => t,
    cell: (v, orig) => (v === orig ? v : orig + ' → ' + v),
  };

  // The columns every table shows, in order, as [key in col, label].
  const COLUMNS = [['name', 'Name'], ['hidden', 'Hidden'], ['status', 'Completion status'],
                   ['source', 'Sources'], ['time', 'Time played'], ['tags', 'Tags']];
  const labelCells = () => COLUMNS.map(([, label]) => Object.assign(document.createElement('th'), { textContent: label }));
  document.querySelectorAll('.games thead tr').forEach(tr => tr.append(...labelCells()));
  $('diff-labels').append(...labelCells(), ...labelCells()); // Diff's two lists side by side

  // One entry per tab; each Set tab edits one column. has: does a cell value carry the target?
  // add: the value after a click in list A. undo: the value after a click in list B; the same
  // value means there is nothing to undo. cell: the edited column's cell in the lists.
  // psCount / psSetup / psApply: the Export script's counter for this tab's box, and its lines
  // before and inside the game loop (see psScript).
  const MODES = {
    status: {
      column: 'Completion Status',
      target: () => $('target').value,
      ...SET_VALUE,
      undo: (v, t, orig) => orig,
      heads: (t, sf, a, b) => [(sf || 'Other statuses') + ' (' + a + ') · click to mark ' + t,
                               t + ' (' + b + ') · click to undo'],
      summary: (t, n) => n + ' changed',
      psCount: 'status',
      psSetup: () => [
        `$ids = @{}`,
        `foreach ($s in $PlayniteApi.Database.CompletionStatuses) { $ids[$s.Name] = $s.Id }`,
      ],
      psApply: [
        `    if ($ids.ContainsKey($value) -and $g.CompletionStatusId -ne $ids[$value]) {`,
        `        $g.CompletionStatusId = $ids[$value]`,
        `        $status++; $changed = $true`,
        `    }`,
      ],
    },
    tag: {
      column: 'Tags',
      target: () => $('tag').value.trim(),
      has: (v, t) => tagList(v).includes(t),
      add: (v, t, orig) => tagCell([...tagList(v), t], orig),
      // Un-tags any game, even one the file had the tag on.
      undo: (v, t, orig) => tagCell(tagList(v).filter(x => x !== t), orig),
      heads: (t, sf, a, b) => [(sf || 'Other tags') + ' (' + a + ') · click to mark',
                               'Tagged "' + t + '" (' + b + ') · click to un-tag'],
      summary: (t, n) => (t ? 'Tag "' + t + '" applied · ' : '') + n + ' changed',
      // The row's tags, then each tag the file had but the row lost, struck through.
      cell: (v, orig) => {
        const now = tagList(v);
        const lost = tagList(orig).filter(x => !now.includes(x));
        const f = document.createDocumentFragment();
        [...now, ...lost.map(x => Object.assign(document.createElement('s'), { textContent: x }))]
          .forEach((x, k) => f.append(k ? TAG_SEP : '', x));
        return f;
      },
      psCount: 'tagged',
      // $tagIds maps tag name to Id; PowerShell hashtables ignore case, as -eq does.
      psSetup: tags => [
        `$addTags = @(${tags.add.map(psQuote).join(', ')})`,
        `$removeTags = @(${tags.remove.map(psQuote).join(', ')})`,
        `$tagIds = @{}`,
        `foreach ($t in $PlayniteApi.Database.Tags) { $tagIds[$t.Name] = $t.Id }`,
      ],
      // A tag is created only once a game needs it. Remove skips a tag Playnite lacks (no Id)
      // and a game without the tag; -notcontains is true also when TagIds is null, as it is on a
      // game with no tags. [void] keeps Remove's True from printing. tagged counts games, not
      // tags, like the page's "changed" count.
      psApply: [
        `    $now = $value -split '${TAG_SEP}'`,
        `    $edited = $false`,
        `    foreach ($tag in $addTags) {`,
        `        if ($now -notcontains $tag) { continue }`,
        `        if (-not $tagIds[$tag]) { $tagIds[$tag] = $PlayniteApi.Database.Tags.Add($tag).Id }`,
        `        if ($g.TagIds -contains $tagIds[$tag]) { continue }`,
        `        if (-not $g.TagIds) { $g.TagIds = [System.Collections.Generic.List[Guid]]::new() }`,
        `        $g.TagIds.Add($tagIds[$tag])`,
        `        $edited = $true`,
        `    }`,
        `    foreach ($tag in $removeTags) {`,
        `        if ($now -contains $tag -or -not $tagIds[$tag] -or $g.TagIds -notcontains $tagIds[$tag]) { continue }`,
        `        [void]$g.TagIds.Remove($tagIds[$tag])`,
        `        $edited = $true`,
        `    }`,
        `    if ($edited) { $tagged++; $changed = $true }`,
      ],
    },
    hide: {
      column: 'Hidden',
      target: () => 'True',
      ...SET_VALUE,
      // Unlike the other tabs, a game hidden in the file can be un-hidden.
      undo: (v, t, orig) => (orig === t ? 'False' : orig),
      heads: (t, sf, a, b) => ['Not hidden (' + a + ') · click to hide', 'Hidden (' + b + ') · click to un-hide'],
      summary: (t, n) => n + ' changed',
      psCount: 'hidden',
      psSetup: () => [],
      // Skips empty cells, so a Hidden column this page added changes only the games you clicked.
      psApply: [
        `    if ($value -in 'True', 'False' -and $g.Hidden -ne ($value -eq 'True')) {`,
        `        $g.Hidden = $value -eq 'True'`,
        `        $hidden++; $changed = $true`,
        `    }`,
      ],
    },
    // Edits nothing, so it has no column and no target; with no target, clicks do nothing.
    filter: {
      target: () => '',
      heads: (t, sf, a, b) => ['(' + a + ')', '(' + b + ')'], // after each list's export button
      summary: () => '',
    },
  };

  let mode = 'status';
  let header = [];
  let rows = [];      // data rows in file order; the edited column is changed in place
  let original = [];  // a copy of each row as read from the file
  let col = {};       // column index per field; -1 when the file lacks that column
  let dirty = false;  // marks made since the last export
  // Diff tab: the list to diff against, in the shape readList returns, and its unexported edits.
  let other = null;
  let otherDirty = false;
  let pairs = null;   // [a, b] row indices of each game in other and rows; -1 when missing there
  // The working list in the same shape as other, for code that handles either list.
  const work = () => ({ header, rows, original, col });

  initSettings();
  initWidth();
  initHelp();
  initTabs($('tabs'), setMode);
  setMode(mode);

  // The Export script: one CSV lookup and game loop, plus a block per ticked box from MODES.
  // load: the PowerShell that reads the rows, from a file or from psPageRows.
  // keys: the ticked tabs, e.g. ['status', 'tag']. A game is saved only if a block changed it.
  function psScript(load, keys, tags) {
    const ms = keys.map(k => MODES[k]);
    return [
      `# ===== Applies ${ms.map(m => m.column).join(', ')} from the CSV to Playnite =====`,
      '',
      `$rows = ${load}`,
      `$want = @{}`,
      `foreach ($r in $rows) {`,
      `    $want["$($r.Name.Trim().ToLower())|$($r.Sources)"] = $r`,
      `}`,
      ...ms.flatMap(m => [`$${m.psCount} = 0`, ...m.psSetup(tags)]),
      `$matched = 0`,
      `foreach ($g in $PlayniteApi.Database.Games) {`,
      `    $r = $want["$($g.Name.Trim().ToLower())|$($g.Source.Name)"]`,
      `    if ($null -eq $r) { continue }`,
      `    $matched++`,
      `    $changed = $false`,
      ...ms.flatMap(m => [`    $value = $r.'${m.column}'`, ...m.psApply]),
      `    if ($changed) { $PlayniteApi.Database.Games.Update($g) }`,
      `}`,
      `"rows $($rows.Count), matched $matched, ${ms.map(m => m.psCount + ' $' + m.psCount).join(', ')}"`,
    ].join('\n') + '\n'; // the final newline runs the last line on paste, no Enter needed
  }

  // The page's rows as a CSV block inside the script, so it runs with no export. It keeps only
  // Name and Sources, which find each game, and the ticked columns, so the paste stays small.
  // A single-quoted here-string (@'...'@, a multi-line literal) ends only at a line starting
  // with '@, and csvField quotes any field holding a ', so no row can end it early.
  function psPageRows(keys, picked) {
    const cs = ['Name', 'Sources', ...keys.map(k => MODES[k].column)].map(c => header.indexOf(c));
    const lines = [header, ...picked].map(r => csvRow(cs.map(c => r[c])));
    return [`@'`, ...lines, `'@ | ConvertFrom-Csv`].join('\n');
  }

  // The rows psPageRows lists: all, or while List only modified entries is ticked, those whose
  // ticked columns differ from the file. A row Diff added has an empty file row, so it counts.
  function psPicked(keys) {
    const cs = keys.map(k => header.indexOf(MODES[k].column));
    return $('ps-modified').checked ? rows.filter((r, i) => cs.some(c => r[c] !== original[i][c])) : rows;
  }

  const SET_KEYS = ['status', 'tag', 'hide'];

  // Shows the script for the Export boxes, or a hint while they are not filled in enough.
  function updateScript() {
    const fromCsv = $('ps-from-csv').checked;
    const path = $('ps-path').value.trim().replace(/^"(.*)"$/, '$1'); // Copy as path adds quotes
    const keys = SET_KEYS.filter(k => $('ps-' + k).checked);
    const list = id => $(id).value.split(',').map(s => s.trim()).filter(Boolean);
    const tags = { add: list('ps-tags'), remove: list('ps-untags') };
    const picked = psPicked(keys);
    const hint = fromCsv && !path ? 'Paste the path of the exported CSV above.'
      : !fromCsv && !rows.length ? 'Drop a Playnite export on the page first.'
      : !keys.length ? 'Tick at least one box above.'
      : keys.includes('tag') && !tags.add.length && !tags.remove.length ? 'Type a tag next to add or remove.'
      : !fromCsv && !picked.length ? 'No game changed in the ticked columns. Untick List only modified entries to list every game.'
      : '';
    const load = fromCsv ? `Import-Csv -Encoding UTF8 ${psQuote(path)}` : psPageRows(keys, picked);
    $('ps-path').closest('label').hidden = !fromCsv;
    $('ps-modified').closest('.ps-row').hidden = fromCsv;
    $('script').textContent = hint || psScript(load, keys, tags);
    $('copy-script').disabled = !!hint;
  }
  document.querySelectorAll('.ps-options input').forEach(el => el.addEventListener('input', updateScript));

  // Runs after initHelp's listener has opened the dialog. Ticks the box of each column changed
  // on this page, and List only modified entries if any did; if none did, a note says so.
  // Lists the tags added and removed on this page, or, when none were, every tag in the file
  // as ones to add, so an unedited export from one PC can tag the same games on another.
  // What is this page? starts collapsed, except on Filter, where it is all the dialog holds.
  $('export-open').addEventListener('click', () => {
    $('about').open = mode === 'filter';
    if (mode === 'filter') return; // Filter changes nothing in Playnite: its help has no script
    const changed = SET_KEYS.filter(k => {
      const c = header.indexOf(MODES[k].column);
      return rows.some((r, i) => r[c] !== original[i][c]);
    });
    for (const k of SET_KEYS) $('ps-' + k).checked = changed.includes(k);
    $('ps-modified').checked = changed.length > 0;
    $('ps-unmodified').hidden = changed.length > 0;
    // The tags in each row of a that are not in the same row of b.
    const missing = (a, b) => new Set(a.flatMap((r, i) =>
      tagList(r[col.tags]).filter(t => !tagList(b[i][col.tags]).includes(t))));
    const added = missing(rows, original);
    const removed = missing(original, rows);
    const all = new Set(rows.flatMap(r => tagList(r[col.tags])));
    $('ps-tags').value = [...(added.size || removed.size ? added : all)].join(TAG_SEP);
    $('ps-untags').value = [...removed].join(TAG_SEP);
    updateScript();
  });

  $('copy-script').addEventListener('click', () => {
    const btn = $('copy-script');
    navigator.clipboard.writeText($('script').textContent).then(
      () => { btn.textContent = 'Copied'; },
      () => { btn.textContent = 'Copy failed'; });
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  });
  for (const s of [NO_STATUS, ...[...$('target').options].map(o => o.text)]) $('status-filter').add(new Option(s));

  // Shows the controls and help lines of the selected tab.
  function setMode(next) {
    mode = next;
    document.querySelectorAll('[data-mode]').forEach(el => { el.hidden = !el.dataset.mode.split(' ').includes(mode); });
    showDrops();
    render();
  }

  // Diff shows both drop boxes until it has both lists, so either can still be replaced; the
  // other tabs show one until the working list is in. Then the tab's controls and lists show.
  function showDrops() {
    const ready = header.length > 0 && (mode !== 'diff' || other !== null);
    $('drop').hidden = ready;
    $('drop-other').hidden = ready || mode !== 'diff';
    $('app').hidden = !ready;
    $('stats').textContent = header.length ? listStats(work()) : '';
    $('stats-other').textContent = other ? listStats(other) : '';
  }

  // A drop box's summary of the list loaded from it.
  function listStats(l) {
    const hidden = l.rows.filter(r => r[l.col.hidden] === 'True').length;
    const tagged = l.rows.filter(r => r[l.col.tags]).length;
    return `${l.rows.length} games, ${hidden} hidden, ${tagged} with tags`;
  }

  // Reads a dropped Playnite export into { header, rows, original, col }. On a problem it shows
  // the error and returns nothing.
  async function readList(file) {
    showError('error', '');
    if (!isCsvName(file.name)) return showError('error', 'Please choose a .csv file.');
    let text;
    try { text = await readFileText(file); } catch (e) { return showError('error', 'Could not read file: ' + e); }

    const all = parseCSV(text || '');
    const names = all[0] || [];
    // The scripts identify a game by name plus store, so these two are required.
    if (!names.includes('Name') || !names.includes('Sources')) {
      return showError('error', 'The file needs "Name" and "Sources" columns.');
    }

    // Columns the tabs edit are added, empty, when missing; Diff can copy Time Played. Rows are
    // padded so every cell exists.
    const edited = [...Object.values(MODES).map(m => m.column).filter(Boolean), 'Time Played'];
    for (const c of edited) if (!names.includes(c)) names.push(c);
    const data = all.slice(1).filter(r => !(r.length === 1 && r[0] === '')); // stray blank lines
    for (const r of data) while (r.length < names.length) r.push('');
    return { header: names, rows: data, original: data.map(r => [...r]), col: colsOf(names) };
  }

  function colsOf(names) {
    return {
      name: names.indexOf('Name'),
      source: names.indexOf('Sources'),
      time: names.indexOf('Time Played'),
      status: names.indexOf(MODES.status.column),
      tags: names.indexOf(MODES.tag.column),
      hidden: names.indexOf(MODES.hide.column),
    };
  }

  // Source choices: the stores in both lists. The current choice is kept.
  function fillSources() {
    const sel = $('source-filter');
    const keep = sel.value;
    const stores = new Set([work(), other].filter(Boolean).flatMap(l => l.rows.map(r => r[l.col.source])));
    sel.replaceChildren(sel.options[0], ...[...stores].filter(Boolean).sort().map(s => new Option(s)));
    sel.value = keep;
  }

  // After a list loads: Diff pairs the games again, and Source lists the stores of both lists.
  function loaded() {
    pairs = null;
    fillSources();
    showDrops();
    render();
    $('filter').focus();
  }

  wireDropzone('drop', 'file', async file => {
    const list = await readList(file);
    if (!list) return;
    ({ header, rows, original, col } = list);
    loaded();
  });

  wireDropzone('drop-other', 'file-other', async file => {
    const list = await readList(file);
    if (!list) return;
    other = list;
    loaded();
  });

  // Hide/un-hide shows every game. Filter shows hidden ones only while Include hidden is ticked.
  // The other two Set tabs, Modified, and Diff follow the Show box. c: the row's column map.
  function shown(r, c = col) {
    const hidden = r[c.hidden] === 'True';
    if (mode === 'hide') return true;
    if (mode === 'filter') return !hidden || $('include-hidden').checked;
    const show = $('hidden-filter').value;
    return show === 'all' || (show === 'hidden' ? hidden : !hidden);
  }

  // The four filters. On the Set tabs bothOk (name, source) narrows both lists and otherOk
  // (status, tag) only list A. On Filter a game is matched, and on Modified listed, when it passes
  // all four, and on Diff a side passes when it does (Tag: is off there). c: the column map of the
  // rows being tested.
  function filters(c = col) {
    const q = $('filter').value.trim().toLowerCase();
    const sf = $('status-filter').value; // '' for <ANY>
    const src = $('source-filter').value; // '' for <ANY>
    const tf = mode === 'diff' ? '' : $('tag-filter').value.trim().toLowerCase();
    const bothOk = r => (!q || r[c.name].toLowerCase().includes(q)) && (!src || r[c.source] === src);
    const otherOk = r => (!sf || r[c.status] === (sf === NO_STATUS ? '' : sf))
      && (!tf || r[c.tags].toLowerCase().includes(tf));
    return { bothOk, otherOk, matches: r => bothOk(r) && otherOk(r) };
  }

  function hoursText(seconds) {
    const hours = seconds / 3600; // Time Played is in seconds
    return hours ? hours.toFixed(1) + ' h' : '';
  }

  // A plain cell's text: Time Played in hours, any other column as it is.
  function cellText(k, v) { return k === 'time' ? hoursText(v) : v ?? ''; }

  function render() {
    if ($('app').hidden) return; // no file yet
    if (mode === 'diff') return renderDiff();
    if (mode === 'modified') return renderModified();
    const m = MODES[mode];
    const c = header.indexOf(m.column); // -1 on Filter
    const t = m.target();
    const sf = $('status-filter').value;
    const f = filters();
    const a = document.createDocumentFragment();
    const b = document.createDocumentFragment();
    let changed = 0;
    // A cell's class lets a narrow list hide its column (see .c-* in styles.css). The column the
    // tab edits gets none, so it always shows.
    const cls = COLUMNS.map(([k]) => (col[k] === c ? '' : 'c-' + k));
    for (const tr of document.querySelectorAll('.games thead tr')) [...tr.cells].forEach((th, j) => { th.className = cls[j]; });

    rows.forEach((r, i) => {
      const v = r[c];
      const orig = original[i][c];
      const isChanged = v !== orig;
      if (isChanged) changed++;
      if (!shown(r)) return;
      let inB;
      if (mode === 'filter') inB = f.matches(r); // every shown game lands in one list
      else {
        inB = m.has(v, t);
        if (!f.bothOk(r) || (!inB && !f.otherOk(r))) return;
      }

      const tr = document.createElement('tr');
      tr.dataset.i = i;
      tr.classList.toggle('changed', isChanged);
      // The tab's own column shows its edit. append puts a string in as text, like textContent.
      COLUMNS.forEach(([k], j) => {
        const td = tr.insertCell();
        td.className = cls[j];
        td.append(col[k] === c ? m.cell(v, orig) : cellText(k, r[col[k]]));
      });
      (inB ? b : a).append(tr);
    });

    const [headA, headB] = m.heads(t, sf, a.children.length, b.children.length);
    $('head-a').textContent = headA;
    $('head-b').textContent = headB;
    $('list-a').replaceChildren(a);
    $('list-b').replaceChildren(b);
    $('changed').textContent = m.summary(t, changed);
  }

  // A row without the target gets it. A row with the target loses it again, if its tab allows.
  $('lists').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]'); // a game's row, not the column names
    const m = MODES[mode];
    const t = m.target();
    if (!tr || !t) return;
    const i = +tr.dataset.i;
    const c = header.indexOf(m.column);
    const v = rows[i][c];
    const next = m.has(v, t) ? m.undo(v, t, original[i][c]) : m.add(v, t, original[i][c]);
    if (next === v) return; // nothing to undo
    rows[i][c] = next;
    dirty = true;
    render();
    refocusFilter();
  });

  // Back to the filter with its text selected, so typing the next name replaces it.
  function refocusFilter() {
    $('filter').focus({ preventScroll: true });
    $('filter').select();
  }

  // ---------- Diff tab ----------
  // Side a (left) is the diff against list, side b (right) the working list. diffKeys: the
  // columns compared and copied. EDIT_KEYS: every column the page can change in a row it read.
  const DIFF_KEYS = ['status', 'tags', 'hidden'];
  const EDIT_KEYS = [...DIFF_KEYS, 'time'];
  const diffKeys = () => ($('compare-time').checked ? EDIT_KEYS : DIFF_KEYS);

  // Tags in another order are the same tags, and times that show the same hours are the same.
  function same(k, x, y) {
    const norm = v => (k === 'tags' ? tagList(v).sort().join(TAG_SEP) : k === 'time' ? hoursText(v) : v);
    return norm(x) === norm(y);
  }

  // Does row r differ in a shown column from o, the same row as read from its file? c: their
  // column map. A row Diff added has an empty file row, so it does.
  const edited = (r, o, c) => COLUMNS.some(([k]) => r[c[k]] !== o[c[k]]);

  // Pairs each game in other with the same game in rows, sorted by name, then store. A game
  // matches by name, ignoring case and outer spaces, plus store: the Export script's rule. The
  // n-th copy of a game in one list pairs with the n-th copy in the other.
  function pairUp() {
    function keys(l) {
      const seen = new Map();
      return l.rows.map(r => {
        const k = r[l.col.name].trim().toLowerCase() + '|' + r[l.col.source];
        seen.set(k, (seen.get(k) || 0) + 1);
        return k + '#' + seen.get(k);
      });
    }
    const inRows = new Map(keys(work()).map((k, j) => [k, j]));
    const found = keys(other).map((k, i) => {
      const j = inRows.get(k) ?? -1;
      inRows.delete(k);
      return [i, j];
    });
    for (const j of inRows.values()) found.push([-1, j]);
    const nameAndStore = ([i, j]) => {
      const [r, c] = i < 0 ? [rows[j], col] : [other.rows[i], other.col];
      return [r[c.name], r[c.source]];
    };
    return found.sort((p, q) => {
      const [[n1, s1], [n2, s2]] = [nameAndStore(p), nameAndStore(q)];
      return n1.localeCompare(n2) || s1.localeCompare(s2);
    });
  }

  // One row per shown pair, both sides side by side. differs: a compared value unlike the other
  // side's. changed: a value unlike the one in its file; a row added here has an empty file row.
  function renderDiff() {
    pairs ??= pairUp();
    const lists = [other, work()];
    const fs = lists.map(l => filters(l.col));
    const keys = diffKeys();
    const body = document.createDocumentFragment();
    pairs.forEach((pair, p) => {
      // Each side's column map, row, and row as read from its file; null when missing there.
      const sides = pair.map((i, s) => (i < 0 ? null
        : { c: lists[s].col, r: lists[s].rows[i], o: lists[s].original[i] }));
      const [a, b] = sides;
      const differs = k => a !== null && b !== null && !same(k, a.r[a.c[k]], b.r[b.c[k]]);
      if (!sides.some((x, s) => x && shown(x.r, x.c) && fs[s].matches(x.r))) return;
      if ($('only-diff').checked && a && b && !keys.some(differs)
        && !sides.some(x => x && edited(x.r, x.o, x.c))) return;

      const tr = body.appendChild(document.createElement('tr'));
      tr.dataset.p = p;
      sides.forEach((x, s) => {
        if (!x) {
          const td = tr.insertCell();
          td.colSpan = COLUMNS.length;
          td.className = 'missing';
          td.textContent = 'Not in this list';
          return;
        }
        for (const [k] of COLUMNS) {
          const td = tr.insertCell();
          const v = x.r[x.c[k]];
          td.textContent = cellText(k, v);
          td.dataset.side = s;
          td.classList.toggle('differs', keys.includes(k) && differs(k));
          td.classList.toggle('changed', v !== x.o[x.c[k]]);
        }
      });
    });
    $('diff-body').replaceChildren(body);
  }

  // A click copies the clicked side to the other: the compared columns, or the whole game as a
  // new row when the other list lacks it, each of its columns filled from the same-named one.
  $('diff-body').addEventListener('click', e => {
    const td = e.target.closest('td');
    if (!td || !td.dataset.side) return; // the "Not in this list" side has nothing to copy
    const s = +td.dataset.side;
    const pair = pairs[+td.parentElement.dataset.p];
    const [from, to] = s ? [work(), other] : [other, work()];
    const r = from.rows[pair[s]];
    if (pair[1 - s] < 0) {
      to.rows.push(to.header.map(h => r[from.header.indexOf(h)] ?? ''));
      to.original.push(to.header.map(() => ''));
      pair[1 - s] = to.rows.length - 1;
    } else {
      const t = to.rows[pair[1 - s]];
      const keys = diffKeys().filter(k => !same(k, t[to.col[k]], r[from.col[k]]));
      if (!keys.length) return;
      for (const k of keys) t[to.col[k]] = r[from.col[k]];
    }
    if (s) otherDirty = true;
    else dirty = true;
    render();
    refocusFilter();
  });

  // ---------- Modified tab ----------
  // The working list's games that differ from its file, in file order. A changed cell is
  // highlighted, as on Diff, and reads old → new. A click on one in EDIT_KEYS undoes it; Name and
  // Sources differ only in a row Diff added, whose file row is empty, so they can't be clicked.
  function renderModified() {
    const f = filters();
    const body = document.createDocumentFragment();
    let changed = 0; // every changed game, as on the edit tabs, even those the filters hide
    rows.forEach((r, i) => {
      const o = original[i];
      if (!edited(r, o, col)) return;
      changed++;
      if (!shown(r) || !f.matches(r)) return;
      const tr = body.appendChild(document.createElement('tr'));
      tr.dataset.i = i;
      for (const [k] of COLUMNS) {
        const td = tr.insertCell();
        const [v, ov] = [r[col[k]], o[col[k]]];
        td.append(k === 'tags' ? MODES.tag.cell(v, ov) : SET_VALUE.cell(cellText(k, v), cellText(k, ov)));
        td.classList.toggle('changed', v !== ov);
        if (v !== ov && EDIT_KEYS.includes(k)) td.dataset.k = k;
      }
    });
    $('head-m').textContent = 'Modified (' + body.children.length + ') · click a highlighted value to undo it';
    $('modified-body').replaceChildren(body);
    $('changed').textContent = changed + ' changed';
  }

  // A click on a changed cell puts back the value it had in the file.
  $('modified-body').addEventListener('click', e => {
    const td = e.target.closest('td[data-k]');
    if (!td) return;
    const i = +td.parentElement.dataset.i;
    const c = col[td.dataset.k];
    rows[i][c] = original[i][c];
    dirty = true;
    render();
    refocusFilter();
  });

  $('target').addEventListener('change', render);
  $('tag').addEventListener('input', render);
  $('status-filter').addEventListener('change', render);
  $('source-filter').addEventListener('change', render);
  $('filter').addEventListener('input', render);
  $('hidden-filter').addEventListener('change', render);
  $('tag-filter').addEventListener('input', render);
  $('include-hidden').addEventListener('change', render);
  $('only-diff').addEventListener('change', render);
  $('compare-time').addEventListener('change', render);

  // The working list: Export .csv on the Set tabs and Modified, Export working (new) list on Diff.
  function exportWorking() {
    const name = 'games-' + mode + '_' + timestamp() + '.csv';
    download(name, toCSV([header, ...rows]), 'text/csv;charset=utf-8');
    $('ps-path').placeholder = 'Full path of ' + name;
    dirty = false;
  }
  $('export').addEventListener('click', exportWorking);
  $('export-right').addEventListener('click', exportWorking);
  $('export-left').addEventListener('click', () => {
    const name = 'games-diff-against_' + timestamp() + '.csv';
    download(name, toCSV([other.header, ...other.rows]), 'text/csv;charset=utf-8');
    otherDirty = false;
  });

  // Filter tab: the same split as its two lists. It leaves dirty alone, as it saves only some rows.
  function exportSplit(matched) {
    const f = filters();
    const picked = rows.filter(r => shown(r) && f.matches(r) === matched);
    const name = 'games-' + (matched ? 'matched' : 'unmatched') + '_' + timestamp() + '.csv';
    download(name, toCSV([header, ...picked]), 'text/csv;charset=utf-8');
  }
  $('export-unmatched').addEventListener('click', () => exportSplit(false));
  $('export-matched').addEventListener('click', () => exportSplit(true));

  window.addEventListener('beforeunload', e => { if (dirty || otherDirty) e.preventDefault(); });
})();
