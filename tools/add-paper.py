#!/usr/bin/env python3
"""Turns an open-access paper into a file the study section can show offline.

    python3 tools/add-paper.py PMC7392212 [more ids]

It reads the article from PubMed Central's open data set, stops unless the
article's own record and its own text both say CC BY or CC0, and writes
assets/papers/<id>.json plus its figures. Only the layout changes: the reference
list and the supplements are left out. Needs Python 3 and Pillow.
It also rewrites src/lib/study/texts.ts, which tells the app about the files.
Then write the explanation into one of the lists that src/lib/study/papers.ts
collects. The tests say what is missing.
"""
import io
import json
import pathlib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

from PIL import Image

STORE = 'https://pmc-oa-opendata.s3.amazonaws.com'
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'papers'
FREE = {'CC BY', 'CC0'}
KEEP = {'italic': 'i', 'bold': 'b', 'sup': 'sup', 'sub': 'sub'}
DROP = {'tex-math', 'object-id', 'supplementary-material', 'inline-supplementary-material', 'inline-graphic', 'graphic', 'media'}
BLOCKS = {'fig', 'table-wrap', 'list', 'fig-group', 'table-wrap-group', 'disp-formula', 'disp-quote', 'boxed-text', 'def-list'}
MAX_WIDTH = 1200
# Words that point to files on the journal's website.
ELSEWHERE = r'(?i)^(electronic |online )?supplement(ary|al) (information|material)|^below is the link|^the online version'


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def newest(pmcid):
    listing = get(f'{STORE}/?list-type=2&prefix={pmcid}.&delimiter=/').decode()
    found = re.findall(rf'<Prefix>({pmcid}\.\d+)/</Prefix>', listing)
    if not found:
        sys.exit(f'{pmcid} is not in the open data set')
    return max(found, key=lambda v: int(v.split('.')[1]))


def tag(e):
    return e.tag.split('}')[-1]


def escape(s):
    return (s or '').replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def raw(e, skip=frozenset()):
    """Text with <i>, <b>, <sup> and <sub> kept."""
    out = escape(e.text)
    for c in e:
        t = tag(c)
        if t not in DROP and t not in skip:
            inner = raw(c, skip)
            if t == 'mfrac':
                top, bottom = (whole(x, skip) for x in c)
                inner = f'({top}) / ({bottom})'
            elif t in ('msup', 'msub'):
                base, small = (whole(x, skip) for x in c)
                inner = f'{base}<{t[1:]}>{small}</{t[1:]}>'
            elif t in ('break', 'p', 'title', 'list-item'):
                inner = f' {inner} '
            out += f'<{KEEP[t]}>{inner}</{KEEP[t]}>' if t in KEEP and inner.strip() else inner
        out += escape(c.tail)
    return out


def whole(e, skip):
    """The same, with the mark of the element itself."""
    box = ET.Element('box')
    box.append(e)
    return raw(box, skip).strip()


def text(e, skip=frozenset()):
    if e is None:
        return ''
    s = re.sub(r'\s+', ' ', raw(e, skip)).strip()
    # Links to papers in the left-out reference list stay as plain numbers.
    return re.sub(r'\s+([,.;:)])', r'\1', s)


def child(e, name):
    return next((c for c in e if tag(c) == name), None)


def every(e, name):
    return [c for c in e.iter() if tag(c) == name]


def tidy(rows, head):
    """Leaves out empty columns and joins rows that only carry on the row above."""
    used = [x for x in range(len(rows[0]) if rows else 0) if any(r[x] for r in rows)]
    out = []
    for n, r in enumerate([r[x] for x in used] for r in rows):
        if n > head and not r[0] and sum(map(bool, r)) < len(r) / 2:
            out[-1] = [f'{a} {b}'.strip() for a, b in zip(out[-1], r)]
        else:
            out.append(r)
    # Cells that hold only a coloured symbol come out empty. Such a table says nothing without it.
    rest = [c for r in out[head:] for c in r[1:]]
    return [] if rest and sum(not c for c in rest) > 0.7 * len(rest) else out


class Paper:
    def __init__(self, version):
        self.version = version
        self.id = version.split('.')[0]
        self.info = json.loads(get(f'{STORE}/{version}/{version}.json'))
        self.root = ET.fromstring(get(f'{STORE}/{version}/{version}.xml'))
        self.blocks = []
        self.figures = 0
        self.floats = {}
        for group in every(self.root, 'floats-group'):
            self.floats.update({c.get('id'): c for c in group})

    def check_licence(self):
        code = self.info['license_code']
        links = [v for l in every(self.root, 'license') for e in l.iter() for v in [*e.attrib.values(), e.text or ''] if 'creativecommons.org' in v]
        own = all(re.search(r'creativecommons\.org/(licenses/by/|publicdomain/zero/)', v) for v in links)
        if code not in FREE or not links or not own:
            sys.exit(f'{self.id} is {code} ({links}). Its text may not go into the app.')
        if self.info.get('is_retracted'):
            sys.exit(f'{self.id} was retracted')
        url = next(re.search(r'https?://creativecommons\.org/[\w./-]*', v).group(0) for v in links)
        return url.replace('http://', 'https://').rstrip('.')

    def add(self, *block):
        if block[0] in 'hp' and len(block[-1]) < 250 and re.search(ELSEWHERE, block[-1]):
            return
        self.blocks.append(list(block))

    def figure(self, e):
        label, caption = text(child(e, 'label')), text(child(e, 'caption'))
        if re.search(r'(?i)permission|reprinted|reproduced|adapted from|©|copyright', caption):
            self.add('fig', None, 0, 0, label, caption)
            return
        for g in every(e, 'graphic'):
            name = next(v for k, v in g.attrib.items() if k.endswith('href'))
            name = name if '.' in name.rsplit('/', 1)[-1][-5:] else f'{name}.jpg'
            image = Image.open(io.BytesIO(get(f'{STORE}/{self.version}/{urllib.request.quote(name)}'))).convert('RGB')
            if image.width > MAX_WIDTH:
                image = image.resize((MAX_WIDTH, round(image.height * MAX_WIDTH / image.width)), Image.LANCZOS)
            self.figures += 1
            file = f'{self.id}-{self.figures}.webp'
            image.save(OUT / file, quality=60, method=6)
            self.add('fig', file, image.width, image.height, label, caption)
            label = caption = ''

    def table(self, e):
        rows, head = [], 0
        for part in [p for t in every(e, 'table') for p in t if tag(p) in ('thead', 'tbody', 'tr')]:
            lines = [part] if tag(part) == 'tr' else every(part, 'tr')
            open_cells = {}
            for tr in lines:
                row, x = [], 0
                for cell in [c for c in tr if tag(c) in ('td', 'th')]:
                    while open_cells.get(x, 0) > 0:
                        open_cells[x] -= 1
                        row.append('')
                        x += 1
                    wide, tall = int(cell.get('colspan') or 1), int(cell.get('rowspan') or 1)
                    for i in range(wide):
                        row.append(text(cell) if i == 0 else '')
                        if tall > 1:
                            open_cells[x] = tall - 1
                        x += 1
                rows.append(row)
            if tag(part) == 'thead':
                head = len(rows)
        rows = [r for r in rows if any(r)]
        width = max((len(r) for r in rows), default=0)
        rows = tidy([r + [''] * (width - len(r)) for r in rows], head)
        foot = ' '.join(text(f) for f in e if tag(f) == 'table-wrap-foot')
        if rows or every(e, 'td'):
            self.add('tab', text(child(e, 'label')), text(child(e, 'caption')), head, rows, foot)
        else:
            self.figure(e)

    def block(self, e, level):
        t = tag(e)
        if t == 'sec':
            title = text(child(e, 'title'))
            if title:
                self.add('h', level, title)
            for c in e:
                if tag(c) not in ('title', 'label'):
                    self.block(c, level + 1)
        elif t == 'p':
            line = text(e, BLOCKS)
            if line:
                self.add('p', line)
            for c in e:
                if tag(c) in BLOCKS:
                    self.block(c, level)
        elif t == 'list':
            self.add('li', [text(i) for i in e if tag(i) == 'list-item'])
        elif t == 'def-list':
            self.add('li', [': '.join(text(x) for x in i) for i in e if tag(i) == 'def-item'])
        elif t == 'fig':
            self.figure(e)
        elif t == 'table-wrap':
            self.table(e)
        elif t == 'disp-formula':
            self.add('p', text(e))
        elif t not in DROP:
            for c in e:
                self.block(c, level)
        # Some journals keep all figures at the end. Show each after the text that first names it.
        if t in ('p', 'list'):
            for x in every(e, 'xref'):
                late = self.floats.pop(x.get('rid'), None)
                if late is not None:
                    self.block(late, level)

    def save(self):
        licence = self.check_licence()
        meta = child(child(self.root, 'front'), 'article-meta')
        for a in [c for c in meta if tag(c) == 'abstract' and not c.get('abstract-type')]:
            self.add('h', 1, 'Abstract')
            for c in a:
                if tag(c) != 'title':
                    self.block(c, 2)
        for c in child(self.root, 'body'):
            self.block(c, 1)
        for late in list(self.floats.values()):
            self.block(late, 1)
        for note in every(self.root, 'fn'):
            if note.get('fn-type') in ('COI-statement', 'conflict'):
                self.add('h', 1, 'Conflict of interest')
                self.add('p', text(note))
        names = [f'{text(next(iter(every(c, "given-names")), None))} {text(next(iter(every(c, "surname")), None))}'.strip() for g in meta if tag(g) == 'contrib-group' for c in g if c.get('contrib-type') == 'author']
        paper = {
            'id': self.id,
            'version': self.version,
            'title': text(next(iter(every(meta, 'article-title')))),
            'authors': [n for n in names if n],
            'journal': text(next(iter(every(self.root, 'journal-title')))),
            'year': int(re.search(r'\b(19|20)\d\d\b', self.info['citation']).group(0)),
            'doi': self.info['doi'],
            'licence': 'CC0' if 'zero' in licence else f"CC BY {re.search(r'(\d\.\d)', licence).group(1)}",
            'licenceUrl': licence,
            'blocks': self.blocks,
        }
        (OUT / f'{self.id}.json').write_text(json.dumps(paper, ensure_ascii=False, separators=(',', ':')) + '\n')
        words = sum(len(re.sub('<[^>]+>', '', ' '.join(str(x) for x in b[1:])).split()) for b in self.blocks if b[0] in ('p', 'li'))
        print(self.id, paper['licence'], f'{words} words, {self.figures} figures:', paper['title'])


def list_files():
    """The bundler only takes files that are named one by one."""
    path = "require('../../../assets/papers/{}')".format
    texts = [f"  {f.stem}: () => {path(f.name)}," for f in sorted(OUT.glob('*.json'))]
    figures = [f"  '{f.name}': {path(f.name)}," for f in sorted(OUT.glob('*.webp'))]
    (ROOT / 'src' / 'lib' / 'study' / 'texts.ts').write_text('\n'.join([
        '/** Made by tools/add-paper.py. The papers themselves, each loaded only when it is opened. */',
        "import type { PaperText } from './types.ts';",
        '',
        'export const TEXTS: Record<string, () => PaperText> = {', *texts, '};',
        '',
        'export const FIGURES: Record<string, number> = {', *figures, '};', '']))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for pmcid in sys.argv[1:]:
        Paper(newest(pmcid)).save()
    list_files()
