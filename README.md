# Daily Bible Verse

**[▶ Live demo](https://yesudas.github.io/daily-bible-verse/)**

A static, mobile friendly web app to read the Bible and share verses in Tamil, English, Hindi,
Malayalam, Telugu and Kannada. No server code and no build step: the app is served from the repository root.

## Features

- Read a chapter verse by verse, switch language and Bible version
- Select verses, then Copy, Share, Picture or Add to Daily Verses
- Picture: preview in any language, 120 styles, editable text, text and logo watermark
- Watermark logos: WOG white and green built in; add or delete your own
- Today's Verse with a title per language
- Daily Verses list with JSON export and import (replace or add)
- Settings: show / hide languages and versions, default version, share options, watermark
- Listen to a chapter, install as an app, offline use

## Bibles

| Language | Versions |
|---|---|
| Tamil | TOV2017 |
| English | NIV2011, MSG2018 |
| Hindi | HOV2012 |
| Malayalam | MOV |
| Telugu | teOV2016 |
| Kannada | KNCL (book names are in English in the source) |

### Copyright — read before publishing

The Bible texts are **not** covered by this repository's license. NIV (Biblica) and The Message
(NavPress) are copyrighted, and so are some of the others (see *About these Bibles* in the app, or
`data/<ABBR>/info.json`). Get permission from the owners before publishing them publicly, or
remove the folders you may not publish (see below).

## Run locally

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. Opening `index.html` as a file does not work, because browsers block
loading the Bible files that way.

## Publish on GitHub Pages

Push to GitHub, then in the repository: **Settings → Pages → Deploy from a branch → `main` / `/ (root)`**.

## Add, update or remove a Bible

Add or update from a JSON export of
[bible-converter-python](https://github.com/yesudas/bible-converter-python) (several folders are fine):

```bash
python3 tools/add_bible.py /path/to/Output/<ABBR>/Bible/JSON
```

To remove one, delete `data/<ABBR>/` and its entry in `data/bibles.json`. A new language
also needs a line in `LANGUAGES` in `tools/add_bible.py`.

## Privacy

Settings, Daily Verses and added logos stay on the device. Nothing is sent to a server.
