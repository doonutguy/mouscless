#!/usr/bin/env python3
"""Puts filmed exercises into the app: python3 tools/add-clip.py <folder with the films>

Takes <name>.mp4 (the body from outside), <name>-inside.mp4 (see-through) and
<name>-wrong.png (a common mistake), all square. A film that is already small
(H.265, 720 pixels) is only copied. Makes the small films, a still
for people who turned animations off, and a thumbnail. Then writes
src/components/clip-files.ts from everything in assets/clips. Needs ffmpeg and Pillow.
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CLIPS = ROOT / 'assets/clips'
SIZE = 720
STILL = 540
THUMB = 192
# Second of the film with the most telling moment.
MOMENT = 1.6


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *map(str, args)], check=True, stdin=subprocess.DEVNULL)


def ready(film: Path):
    """Already a small film: encoding it again would only make it worse."""
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0', str(film)],
                         capture_output=True, text=True, check=True, stdin=subprocess.DEVNULL).stdout.strip()
    return out == f'hevc,{SIZE},{SIZE}'


def thumbnail(still: Path, out: Path):
    """The body alone fills the thumbnail: the square around everything that is brighter than the floor."""
    im = Image.open(still).convert('RGB')
    box = im.convert('L').point(lambda v: 255 if v > 130 else 0).getbbox() or (0, 0, *im.size)
    side = min(im.width, int(max(box[2] - box[0], box[3] - box[1]) * 1.12))
    left = min(max(0, (box[0] + box[2] - side) // 2), im.width - side)
    top = min(max(0, (box[1] + box[3] - side) // 2), im.height - side)
    im.crop((left, top, left + side, top + side)).resize((THUMB, THUMB), Image.LANCZOS).save(out, quality=82, method=6)


def add(film: Path):
    name = film.stem
    if film.suffix == '.png':
        Image.open(film).convert('RGB').resize((STILL, STILL), Image.LANCZOS).save(CLIPS / f'{name}.webp', quality=82, method=6)
        return
    # H.265 needs about half the space of H.264, and Android has been able to play it since version 5.
    how = ['-c:v', 'copy'] if ready(film) else [
        '-vf', f'scale={SIZE}:{SIZE}:flags=lanczos', '-c:v', 'libx265', '-preset', 'slow', '-crf', 27,
        '-x265-params', 'log-level=error:keyint=60', '-pix_fmt', 'yuv420p']
    ffmpeg('-i', film, *how, '-tag:v', 'hvc1', '-an', '-map_metadata', -1, '-movflags', '+faststart', CLIPS / f'{name}.mp4')
    still = CLIPS / f'{name}.png'
    ffmpeg('-ss', MOMENT, '-i', film, '-frames:v', 1, '-vf', f'scale={STILL}:{STILL}:flags=lanczos', still)
    Image.open(still).save(CLIPS / f'{name}.webp', quality=82, method=6)
    if not name.endswith('-inside'):
        thumbnail(still, CLIPS / f'{name}-thumb.webp')
    still.unlink()


def write_list():
    names = sorted(p.stem for p in CLIPS.glob('*.mp4') if not p.stem.endswith('-inside'))
    lines = []
    for n in names:
        parts = [('film', f'{n}.mp4'), ('still', f'{n}.webp'), ('thumb', f'{n}-thumb.webp')]
        if (CLIPS / f'{n}-inside.mp4').exists():
            parts += [('inside', f'{n}-inside.mp4'), ('insideStill', f'{n}-inside.webp')]
        if (CLIPS / f'{n}-wrong.webp').exists():
            parts += [('wrong', f'{n}-wrong.webp')]
        lines.append(f'  {n}: {{\n' + ''.join(f"    {k}: require('../../assets/clips/{f}'),\n" for k, f in parts) + '  },\n')
    (ROOT / 'src/components/clip-files.ts').write_text(
        '/** Made by tools/add-clip.py from assets/clips. */\n'
        "import type { ClipId } from '@/lib/library/clips';\n\n"
        'export type ClipFiles = { film: number; still: number; thumb: number; inside?: number; insideStill?: number; wrong?: number };\n\n'
        'export const CLIP_FILES: Record<ClipId, ClipFiles> = {\n' + ''.join(lines) + '};\n')


if __name__ == '__main__':
    CLIPS.mkdir(parents=True, exist_ok=True)
    films = sorted(p for p in Path(sys.argv[1]).iterdir() if p.suffix in ('.mp4', '.png')) if len(sys.argv) > 1 else []
    for film in films:
        add(film)
        print('added', film.stem)
    write_list()
