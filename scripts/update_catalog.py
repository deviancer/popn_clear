"""Refresh normal charts from popn.wiki using only the Python standard library."""
import argparse
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
import unicodedata
from urllib.parse import quote, unquote
from urllib.request import Request, urlopen

DIFF = Path(__file__).resolve().parents[1] / "diff"
LEVELS = range(46, 51)
LIMIT = 8 * 1024 * 1024
GROUPS = ("入門", "逆詐称", "弱", "中", "強", "詐称", "別格", "未定", "")


class CatalogParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self.row = self.cell = None
        self.links = {}
        self.title = ""
        self.in_title = False

    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self.in_title = True
        elif tag == "table":
            self.tables.append([])
        elif tag == "tr":
            self.row = []
        elif tag in ("th", "td"):
            self.cell = []
        elif tag == "a" and self.row is not None and self.cell is not None:
            href = unquote(dict(attrs).get("href") or "")
            if re.fullmatch(r"/難易度表/[^/?#\\]+_(?:ex|h|n|easy)", href):
                self.links.setdefault(id(self.row), []).append(href.split("/")[-1])

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag in ("th", "td") and self.cell is not None and self.row is not None:
            value = "".join(self.cell).strip()
            # A literal Wiki formatting directive appears after Electronic or Treat!
            value = value.replace('[Ⓤ]{color="orangered"}', "Ⓤ")
            if any(c in value for c in "\t\r\n\0"):
                raise ValueError("Unexpected control character in Wiki cell")
            self.row.append(value)
            self.cell = None
        elif tag == "tr" and self.row is not None and self.tables:
            self.tables[-1].append(self.row)
            self.row = None


def song_key(row):
    genre, title = row[-6:-4]
    chart = re.search(r"\((EX|H|N|EASY)\)$", genre)
    if not chart or not title:
        raise ValueError(f"Missing chart or title: {row}")
    upper = "(UPPER)" in genre or "Ⓤ" in genre or title.endswith("Ⓤ")
    return upper, chart[1], unicodedata.normalize("NFKC", title.removesuffix("Ⓤ")).strip()


def difficulty(row):
    group, separator, value = row[-1].partition("(")
    if group not in GROUPS or (separator and not re.fullmatch(r"[+-]\d+(?:\.\d+)?(?:±\d+(?:\.\d+)?)?\)", value)):
        raise ValueError(f"Unrecognized difficulty: {row}")
    return GROUPS.index(group), float(value[:-1].split("±")[0]) if value else 0


def parse_page(page, level, previous, pages=None):
    parser = CatalogParser()
    parser.feed(page)
    parser.close()
    header = ["ジャンル名 (タイプ)", "曲名", "bpm", "Time", "Notes", "難易度"]
    tables = [t for t in parser.tables if t and t[0][-6:] == header and len(t[0]) in (7, 8)]
    if not re.match(rf"Lv{level}\b", parser.title, re.I) or len(tables) != 1:
        raise ValueError(f"Expected one Lv{level} difficulty table")
    rows = tables[0][1:]
    old = [line.split("\t") for line in previous.splitlines() if line.strip()]
    old_keys = {song_key(row) for row in old}
    seen = set()
    for row in rows:
        if (len(row) != len(tables[0][0]) or not re.fullmatch(r"\[.+\]", row[0])
                or not row[-2].isdigit() or not 0 < int(row[-2]) < 10000):
            raise ValueError(f"Invalid Wiki row: {row}")
        key = song_key(row)
        if key in seen:
            raise ValueError(f"Duplicate chart: {key}")
        seen.add(key)
        if pages is not None:
            links = parser.links.get(id(row), [])
            if len(links) != 1:
                raise ValueError(f"Missing or ambiguous Wiki link: {key}")
            upper, chart, title = key
            # Match stableSongId in record-identity.js, independent of row order.
            encoded = quote(title, safe="!'()*")
            pages[f"popn-v2:{level}:{'U' if upper else 'N'}:{chart}:{encoded}"] = links[0]
    missing = old_keys - seen
    if missing:
        raise ValueError(f"Chart removed or renamed, review manually: {sorted(missing)[:5]}")
    if not rows or len(rows) > len(old) * 1.25 + 5 or sum(bool(r[-1]) for r in rows) < .9 * sum(bool(r[-1]) for r in old):
        raise ValueError("Unusual change in table size or difficulty coverage")
    order = {song_key(row): i for i, row in enumerate(old)}
    rows.sort(key=lambda row: (*difficulty(row), order.get(song_key(row), len(old))))
    return "".join("\t".join(row) + "\n" for row in rows)


def download(level):
    url = f"https://popn.wiki/{quote('難易度表')}/lv{level}"
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; popn-clear/1.0; catalog sync)"})
    with urlopen(request, timeout=30) as response:
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError("Unexpectedly large response")
    return data.decode("utf-8")


def update(check=False, folder=DIFF, fetch=download):
    # Validate all five tables before replacing any files.
    changes = {}
    pages = {}
    for level in LEVELS:
        path = folder / f"{level}.txt"
        prior = path.read_text(encoding="utf-8")
        fresh = parse_page(fetch(level), level, prior, pages)
        if prior != fresh:
            changes[path] = fresh
        print(f"Lv{level}: {len(prior.splitlines())} -> {len(fresh.splitlines())} "
              f"({'changed' if path in changes else 'unchanged'})")
    if len(set(pages.values())) != len(pages):
        raise ValueError("Different charts share a Wiki page")
    index = folder / "wiki-pages.json"
    links = json.dumps(pages, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    if not index.exists() or index.read_text(encoding="utf-8") != links:
        changes[index] = links
    if check:
        return
    for path, fresh in changes.items():
        with NamedTemporaryFile(dir=folder, delete=False) as temp:
            staged = Path(temp.name)
            try:
                temp.write(fresh.encode("utf-8"))
                temp.close()
                staged.chmod(0o644)
                os.replace(staged, path)
            finally:
                staged.unlink(missing_ok=True)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true", help="Preview changes without writing")
    update(cli.parse_args().check)
