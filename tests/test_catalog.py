import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.update_catalog import LEVELS, parse_page, update

HEADER = ["", "", "ジャンル名 (タイプ)", "曲名", "bpm", "Time", "Notes", "難易度"]
OLD = ["[1]", "", "ポップ(EX)", "Pop", "180", "", "1200", "中(+0.015±0.2)"]
NEW = ["[解]", "[版]", "ポップⓊ(EX)", "PopⓊ", "180", "", "1220", "弱(-0.105±0.4)"]


def page(level, *rows, header=HEADER):
    def tr(cells):
        cells = list(cells)
        if cells[0]:
            slug = f"pop{level}{'_upper' if 'Ⓤ' in cells[-6] else ''}_ex"
            cells[-6] = f'<a href="/難易度表/{slug}">{cells[-6]}</a>'
        return "<tr>" + "".join(f"<td>{c}</td>" for c in cells) + "</tr>"
    return f"<title>Lv{level} [popn]</title><table>" + tr(header) + "".join(map(tr, rows)) + "</table>"


def text(row):
    return "\t".join(row) + "\n"


class SyncTest(unittest.TestCase):
    def test_columns_and_order(self):
        self.assertEqual(parse_page(page(46, OLD, NEW), 46, text(OLD)), text(NEW) + text(OLD))
        row = [OLD[0], *OLD[2:-1], ""]
        self.assertEqual(parse_page(page(50, row, header=HEADER[1:]), 50, text(row)), text(row))

    def test_refuse_unexpected_changes(self):
        for response in [page(47, OLD), page(46), page(46, NEW), page(46, OLD, OLD),
                         page(46, OLD, header=HEADER[::-1]), page(46, [*OLD[:-1], "中("]),
                         page(46, [*OLD[:-2], "??", OLD[-1]]), page(46, [*OLD[:-1], ""])]:
            with self.subTest(response=response), self.assertRaises(ValueError):
                parse_page(response, 46, text(OLD))

    def test_check_and_failed_last_page_leave_all_files_intact(self):
        with TemporaryDirectory() as tmp, redirect_stdout(io.StringIO()):
            folder = Path(tmp)
            paths = [folder / f"{level}.txt" for level in LEVELS]
            for path in paths:
                path.write_text(text(OLD), encoding="utf8")
            update(True, folder, lambda n: page(n, OLD, NEW))
            with self.assertRaises(ValueError):
                update(False, folder, lambda n: page(n, OLD, NEW) if n != 50 else "")
            for path in paths:
                self.assertEqual(path.read_text(encoding="utf8"), text(OLD))
            update(False, folder, lambda n: page(n, NEW, OLD))
            links = json.loads((folder / "wiki-pages.json").read_text(encoding="utf8"))
            self.assertEqual(links["popn-v2:46:U:EX:Pop"], "pop46_upper_ex")
            self.assertEqual(links["popn-v2:50:N:EX:Pop"], "pop50_ex")
            for path in paths:
                self.assertEqual(path.read_text(encoding="utf8"), text(NEW) + text(OLD))


if __name__ == "__main__":
    unittest.main()
