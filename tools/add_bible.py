#!/usr/bin/env python3
"""Copy Bibles (JSON export of bible-converter-python) into docs/data.

    python3 tools/add_bible.py /path/to/Output/NIV2011/Bible/JSON [more folders ...]

Each folder holds <ABBR>-information.json and <ABBR>/<n-Book>/<chapter>.json. In docs/data a Bible
becomes one folder with info.json and one compact file per book (1.json ... 66.json), and
docs/data/bibles.json lists every Bible. Run again with the same folder to update a Bible.
"""

import json
import shutil
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "docs" / "data"

# languageCode -> (English name, own name). Add a line here to support another language.
LANGUAGES = {
    "ta": ("Tamil", "தமிழ்"),
    "en": ("English", "English"),
    "hi": ("Hindi", "हिन्दी"),
    "ml": ("Malayalam", "മലയാളം"),
    "te": ("Telugu", "తెలుగు"),
    "kn": ("Kannada", "ಕನ್ನಡ"),
}


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def add(source):
    information = sorted(source.glob("*-information.json"))
    if len(information) != 1:
        raise SystemExit(f"{source}: expected one *-information.json")
    abbr = information[0].name[: -len("-information.json")]
    data = read(information[0])
    info = data["info"]
    code = info.get("languageCode", "").lower()
    if code not in LANGUAGES:
        raise SystemExit(f"{abbr}: language '{code}' is not in LANGUAGES in {Path(__file__).name}")

    books = {}
    for folder in (source / abbr).iterdir():
        number = folder.name.split("-", 1)[0]
        if folder.is_dir() and number.isdigit():
            books[int(number)] = folder
    target = DATA / abbr
    if target.exists():
        shutil.rmtree(target)
    listed = []
    for book in data["books"]:
        chapters = {}
        for path in sorted(books[book["number"]].glob("*.json"), key=lambda p: int(p.stem)):
            chapters[path.stem] = [[v["number"], " ".join(v.get("verse", "").split())]
                                   for v in read(path)["verses"]]
        write(target / f"{book['number']}.json", chapters)
        listed.append({"n": book["number"], "name": book["name"],
                       "short": book.get("shortName") or book["name"],
                       "en": book.get("englishName") or book["name"], "chapters": len(chapters)})
    write(target / "info.json", {"info": info, "books": listed})
    name = info.get("shortName") or info.get("commonName") or abbr
    return {"abbr": abbr, "lang": code, "name": info.get("commonName") or name, "short": name}


def main(folders):
    if not folders:
        raise SystemExit(__doc__)
    catalog_path = DATA / "bibles.json"
    catalog = read(catalog_path) if catalog_path.exists() else {"languages": [], "bibles": []}
    bibles = {b["abbr"]: b for b in catalog["bibles"]}
    for folder in folders:
        entry = add(Path(folder).expanduser())
        bibles[entry["abbr"]] = entry
        print(f"Added {entry['abbr']} ({LANGUAGES[entry['lang']][0]})")
    codes = {b["lang"] for b in bibles.values()}
    write(catalog_path, {
        "languages": [{"code": c, "name": n, "native": own}
                      for c, (n, own) in LANGUAGES.items() if c in codes],
        "bibles": list(bibles.values()),
    })


if __name__ == "__main__":
    main(sys.argv[1:])
