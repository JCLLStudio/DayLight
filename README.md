# Daylight

Daylight is a local-first focus timer and personal planner with separate pages and assets.

## Project structure

- `index.html` — main dashboard
- `html/` — planner, focus timer, floating timer, projects, habits, journal, notebook, progress, settings, budget tracker, calculator, and built-in Bible reader pages
- `css/` — shared styles plus page-specific stylesheets
- `js/` — shared local data helpers plus page-specific behavior
- `assets/` — app icon and visual assets
- `desktop/` — Electron main/preload processes for native floating-window controls
- `scripts/serve.cjs` — dependency-free local web preview server

## Browser preview

Run `npm run web` and open `http://127.0.0.1:41739`. The local server keeps every page on one origin so tasks and preferences are shared between pages. The web preview can open the timer in a popup, but browsers cannot force it above other apps or make its native window transparent.

## Desktop app

Run `npm install`, then `npm start`. Use **Open dockable timer window** on the Focus Timer page. The separate Electron timer window can stay above other apps, be resized and moved, and adjust its opacity. Its custom title strip is draggable. These controls use Electron's native `BrowserWindow` transparency, opacity, and always-on-top APIs; always-on-top support depends on the OS/window manager.

Tasks, journal entries, notes, habits, projects, budget data, calculator history, Bible highlights, preferences, and focus-session records save automatically in the app's browser storage. Settings can download a JSON backup and restore it later. The Budget Tracker records income and expenses, monthly and category limits, savings goals, recurring bills, and can edit or remove entries. The Calculator supports keyboard input, parentheses, percentages, and saved calculation history. Task search and status/priority filters are on the Planner; Journal and Notebook have search and mood/tag filters. Tasks can repeat daily, on weekdays, weekly, or monthly after completion. Optional due-date notifications work while Daylight is open and require notification permission. Press `/` or `Ctrl/⌘+K` to jump to the current page's search field.

The built-in Bible reader reads the local `assets/en_kjv.xml` (King James Version) and `assets/tl_abtag.xml.gz` (Ang Biblia 1905, gzip-compressed) files. Choose a translation in the reader; Bible references such as `John 3:16` in Journal, Notebook, task names, or task details link to the selected text. Verse highlights, notes, bookmarks, reading-plan progress, and study canvas save locally and are included in backups. The reader also supports translation comparison, topic/word search, suggested related passages, and a daily verse. The XML files have no embedded source or license metadata; keep their source information alongside the files when available.
