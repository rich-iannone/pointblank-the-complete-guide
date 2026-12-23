"""Make the element ids of each report on a rendered page unique to that report.

A Pointblank report has a fixed id for its CSS (`pb_tbl` for a validation report, `pb_preview_tbl`
for a preview, `pb_scorecard` for a scorecard, and so on), and the ids of its title, column labels,
and icons start with it (`pb_tbl-title`, `pb_tbl-pass`). On a page with several reports of a kind
they all repeat, so a later report's `aria-labelledby` and its cells' `headers` point to the first
report's elements, and a screen reader names it and reads its cells with the wrong labels. The
tables that `col_summary_tbl()` and `missing_vals_tbl()` make have a random id instead, but the
ids inside them have no prefix (`id="title"`), so they repeat in the same way.

This script gives the second report with an id on a page the id `<id>_2`, the third `<id>_3`, and
so on, and changes the selectors of its CSS to match. It prefixes the ids inside each report, and
every reference to them, with the report's id, and gives the copies of an id that a report repeats
(the parts of some icons) a number of their own. Everything outside the reports is left alone.
fit-reports.html finds the renamed reports by these ids.

It runs after each render (`post-render` in `_quarto.yml`) on the pages Quarto lists in
`QUARTO_PROJECT_OUTPUT_FILES`. It can also be run by hand on rendered pages:

    python scripts/scope_report_ids.py docs/*.html

It needs only the standard library, so any Python 3.9+ can run it. Running it again on a page it
has already changed leaves the page as it is.
"""

from __future__ import annotations

import os
import re
import sys
from collections import Counter
from pathlib import Path

# The start of a report: the div with the report's id, the report's CSS, and the `<table>` tag
REPORT_START = re.compile(
    r'(?P<div><div id="(?P<id>[^"]+)"[^>]*>)\s*(?P<style><style>.*?</style>)?\s*'
    r'(?P<table><table\b[^>]*\bclass="gt_table\b)',
    re.DOTALL,
)

TABLE_TAG = re.compile(r"<(/?)table\b[^>]*>")

# An HTML tag and its attributes (values with `>` in them are quoted, so they're skipped over)
TAG = re.compile(
    r"<[a-zA-Z][\w:-]*"
    r"(?:\s+[^\s=>/\"']+(?:\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s>\"']+))?)*"
    r"\s*/?>"
)
ATTR = re.compile(r'(\s)([\w:-]+)="([^"]*)"')

# Attributes whose value is a list of ids
ID_LISTS = {"headers", "aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "for"}

URL_REF = re.compile(r"url\(#([^)]+)\)")


def scope_ids(page: str) -> tuple[str, int]:
    """Make the ids of each report on a page unique. Returns the page and the number of reports
    changed."""

    page_ids = set(_ids(page))
    seen: Counter[str] = Counter()
    out: list[str] = []
    done = 0
    pos = 0
    for start in REPORT_START.finditer(page):
        if start.start() < pos:
            # A table inside a report that's already been handled
            continue
        old_id = start.group("id")
        table_start = start.start("table")
        table_end = _table_end(page, table_start)
        table = page[table_start:table_end]

        # The report's id: its own for the first report that has it, and a numbered one after that
        seen[old_id] += 1
        new_id = old_id
        if seen[old_id] > 1:
            n = seen[old_id]
            while f"{old_id}_{n}" in page_ids:
                n += 1
            new_id = f"{old_id}_{n}"
            page_ids.add(new_id)

        new_ids = {x: _scoped(x, old_id, new_id) for x in set(_ids(table))}
        repeated = {x for x, k in Counter(_ids(table)).items() if k > 1 and not _is_referenced(table, x)}
        if new_id == old_id and not repeated and all(x == y for x, y in new_ids.items()):
            continue

        out.append(page[pos : start.start()])
        if new_id == old_id:
            out.append(page[start.start() : table_start])
        else:
            out.append(start.group("div").replace(f'id="{old_id}"', f'id="{new_id}"', 1))
            out.append(page[start.end("div") : table_start])
            if start.group("style"):
                # (The report's CSS, which comes between its div and its table)
                style = re.sub(rf"#{re.escape(old_id)}(?![\w-])", f"#{new_id}", start.group("style"))
                out[-1] = out[-1].replace(start.group("style"), style, 1)
        out.append(_number_repeats(_rewrite_html(table, new_ids), {new_ids[x] for x in repeated}))
        pos = table_end
        done += 1

    out.append(page[pos:])
    return "".join(out), done


def _scoped(x: str, old_id: str, new_id: str) -> str:
    """An id inside a report, with the report's id in front of it."""
    if x.startswith(f"{old_id}-"):
        return new_id + x[len(old_id) :]
    return f"{new_id}-{x}"


def _ids(html: str) -> list[str]:
    """The ids of the elements in some HTML, once for each element that has one."""
    attrs = (m.groups() for tag in TAG.finditer(html) for m in ATTR.finditer(tag.group()))
    return [value for _, name, value in attrs if name == "id"]


def _is_referenced(html: str, x: str) -> bool:
    """Whether anything in some HTML refers to the id `x`."""
    for tag in TAG.finditer(html):
        for _, name, value in ATTR.findall(tag.group()):
            if name in ID_LISTS and x in value.split():
                return True
            if name in ("href", "xlink:href") and value == f"#{x}":
                return True
            if f"url(#{x})" in value:
                return True
    return False


def _rewrite_html(html: str, new_ids: dict[str, str]) -> str:
    return TAG.sub(lambda tag: _rewrite_tag(tag.group(), new_ids), html)


def _number_repeats(html: str, repeated: set[str]) -> str:
    """HTML in which the second element with one of the `repeated` ids gets `<id>-2`, the third
    `<id>-3`, and so on. (Nothing refers to these ids, so nothing else has to change.)"""
    if not repeated:
        return html
    count: Counter[str] = Counter()

    def rewrite(m: re.Match[str]) -> str:
        space, name, value = m.groups()
        if name == "id" and value in repeated:
            count[value] += 1
            if count[value] > 1:
                value = f"{value}-{count[value]}"
        return f'{space}{name}="{value}"'

    return TAG.sub(lambda tag: ATTR.sub(rewrite, tag.group()), html)


def _table_end(page: str, table_start: int) -> int:
    """The end of the `</table>` that closes the table starting at `table_start`."""
    depth = 0
    for tag in TABLE_TAG.finditer(page, table_start):
        depth += -1 if tag.group(1) else 1
        if depth == 0:
            return tag.end()
    raise ValueError(f"A table at offset {table_start} has no end")


def _rewrite_tag(tag: str, new_ids: dict[str, str]) -> str:
    def rewrite(m: re.Match[str]) -> str:
        space, name, value = m.groups()
        if name == "id":
            value = new_ids.get(value, value)
        elif name in ID_LISTS:
            value = " ".join(new_ids.get(x, x) for x in value.split())
        elif name in ("href", "xlink:href") and value.startswith("#"):
            value = "#" + new_ids.get(value[1:], value[1:])
        elif "url(#" in value:
            # A fill pattern or gradient in an icon
            value = URL_REF.sub(lambda u: f"url(#{new_ids.get(u.group(1), u.group(1))})", value)
        return f'{space}{name}="{value}"'

    return ATTR.sub(rewrite, tag)


def main(paths: list[str]) -> None:
    if not paths:
        output_dir = Path(os.environ.get("QUARTO_PROJECT_OUTPUT_DIR", "docs"))
        listed = os.environ.get("QUARTO_PROJECT_OUTPUT_FILES", "").splitlines()
        paths = [p for p in listed if p.endswith(".html")]
        paths = paths or [str(p) for p in output_dir.glob("*.html")]

    total = 0
    for path in map(Path, paths):
        page = path.read_text(encoding="utf-8")
        new_page, n = scope_ids(page)
        if n:
            path.write_text(new_page, encoding="utf-8")
            total += n
    print(f"scope_report_ids.py: made the ids of {total} reports unique in {len(paths)} pages")


if __name__ == "__main__":
    main(sys.argv[1:])
