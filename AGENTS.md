# Notes for agents

Static web app served from `docs/` (GitHub Pages). Plain ES modules and CSS: no build step, no
libraries, no package manager. All paths are relative, because the site is served from a subfolder.

## Layout

| Path | Contents |
|---|---|
| `docs/index.html` | The single page; routes are `#/read[/book/chapter[/v,v]]`, `#/today`, `#/daily`, `#/settings`, `#/help`, `#/about` |
| `docs/js/app.js` | Header, menu, routes, Read / Today / Daily / Help / About, offline download |
| `docs/js/data.js` | Bible loading, references, share text, Today's Verse |
| `docs/js/picture.js` | Canvas drawing, watermarks, Picture pop-up, file names |
| `docs/js/settings.js` | Settings screen |
| `docs/js/store.js` | localStorage and Cache Storage |
| `docs/js/ui.js`, `listen.js`, `help.js` | Helpers, speech, help texts (English and Tamil) |
| `docs/data/` | `bibles.json`, `verse-of-day.json` (`[book, chapter, first, last]`), `<ABBR>/info.json`, `<ABBR>/<book 1-66>.json` |
| `tools/add_bible.py` | Makes `docs/data/<ABBR>` from a bible-converter-python JSON export |

## Rules

- Do not edit files in `docs/data/` by hand; re-run `tools/add_bible.py`.
- A verse whose text is `- - -` or empty is merged with the verse before it (`chapterBlocks`).
- Escape all text put into `innerHTML` with `esc()`.
- Picture file name: `<short reference>-<ABBR>-<Language>.png`.
- When an app file is added or changed, raise `VERSION` in `docs/sw.js`, and list new files in `SHELL`.
- Keep the two lists in `help.js` in the same order and update them with the features.
- Bookmarks, highlights, notes and reading plans were left out on purpose.

## Check

```bash
python3 -m http.server 8000 --directory docs
```

Test at phone width (375px): select verses, the Picture pop-up in every language, Daily Verses
export / import, and Settings after a reload.
