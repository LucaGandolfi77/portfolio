#!/usr/bin/env python3
"""Pulse — download the curated exercises-dataset media and metadata.

Dataset: https://github.com/hasaneyldrm/exercises-dataset
Pinned commit: 7455efae41b330c265e7cd4b78dfa848e7ce5ebd

The exercise dataset (names, categories, instructions) is MIT licensed.
The GIF/JPG media is © Gym visual — https://gymvisual.com/ and is redistributed
at 180×180 with permission; attribution must be kept intact.

Usage:
  python3 projects/workout/tools/fetch_exercises.py
  python3 projects/workout/tools/fetch_exercises.py --check
"""
import hashlib
import json
import struct
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
OUT = PROJECT / 'assets' / 'exercises'
GIFS = OUT / 'gifs'
THUMBS = OUT / 'thumbs'
JS_OUT = PROJECT / 'js' / 'exercises-data.js'

COMMIT = '7455efae41b330c265e7cd4b78dfa848e7ce5ebd'
RAW = f'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/{COMMIT}'
REPO = 'https://github.com/hasaneyldrm/exercises-dataset'
CHECK = '--check' in sys.argv

# (dataset id, normalized category, display name)
CURATED = [
    ('0662', 'chest', 'Push-up'),
    ('3211', 'chest', 'Kneeling Push-up'),
    ('1311', 'chest', 'Wide-hand Push-up'),
    ('0283', 'chest', 'Diamond Push-up'),
    ('0279', 'chest', 'Decline Push-up'),
    ('0493', 'chest', 'Incline Push-up'),
    ('3543', 'legs', 'Drop Jump Squat'),
    ('3470', 'legs', 'Forward Lunge'),
    ('1460', 'legs', 'Walking Lunge'),
    ('0514', 'legs', 'Jump Squat'),
    ('1373', 'legs', 'Standing Calf Raise'),
    ('3013', 'legs', 'Glute Bridge'),
    ('0001', 'core', '3/4 Sit-up'),
    ('0003', 'core', 'Air Bike'),
    ('0274', 'core', 'Floor Crunch'),
    ('0276', 'core', 'Dead Bug'),
    ('0464', 'core', 'Plank with Twist'),
    ('3544', 'core', 'Side Plank'),
    ('0652', 'back', 'Pull-up'),
    ('0499', 'back', 'Inverted Row'),
    ('3166', 'back', 'Standing Bodyweight Row'),
    ('1326', 'back', 'Chin-up'),
    ('0489', 'back', 'Hyperextension'),
    ('0688', 'back', 'Scapular Pull-up'),
    ('1160', 'cardio', 'Burpee'),
    ('0630', 'cardio', 'Mountain Climber'),
    ('3224', 'cardio', 'Jack Jump'),
    ('3360', 'cardio', 'Bear Crawl'),
    ('3361', 'cardio', 'Skater Hops'),
    ('3223', 'cardio', 'Star Jump'),
]


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'pulse-dataset-fetch/0.2'})
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read()


def gif_size(data):
    if data[:6] not in (b'GIF87a', b'GIF89a'):
        raise ValueError('not a GIF')
    return struct.unpack('<HH', data[6:10])


def jpeg_size(data):
    if data[:2] != b'\xff\xd8':
        raise ValueError('not a JPEG')
    i = 2
    while i < len(data):
        if data[i] != 0xff:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xd8, 0xd9):
            i += 2
            continue
        length = struct.unpack('>H', data[i + 2:i + 4])[0]
        if marker in (0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf):
            h, w = struct.unpack('>HH', data[i + 5:i + 9])
            return w, h
        i += 2 + length
    raise ValueError('no SOF marker')


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def check_media(path, kind):
    data = path.read_bytes()
    size = gif_size(data) if kind == 'gif' else jpeg_size(data)
    if size != (180, 180):
        raise ValueError(f'{path.name}: expected 180x180, got {size}')
    return sha256(data)


def download_media(rel, dest, kind):
    if dest.exists():
        try:
            check_media(dest, kind)
            return
        except Exception:
            pass
    data = fetch(f'{RAW}/{rel}')
    size = gif_size(data) if kind == 'gif' else jpeg_size(data)
    if size != (180, 180):
        raise ValueError(f'{rel}: expected 180x180, got {size}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    print('wrote', dest.relative_to(PROJECT), len(data), 'bytes')


def build_entry(raw, category, display):
    gif_name = Path(raw['gif_url']).name
    thumb_name = Path(raw['image']).name
    steps = raw.get('instruction_steps') or {}
    instructions = raw.get('instructions') or {}
    entry = {
        'id': raw['id'],
        'name': display,
        'datasetName': raw['name'],
        'category': category,
        'bodyPart': raw['body_part'],
        'target': raw['target'],
        'equipment': raw['equipment'],
        'muscleGroup': raw['muscle_group'],
        'secondaryMuscles': raw.get('secondary_muscles') or [],
        'steps': {
            'en': steps.get('en') or [],
            'it': steps.get('it') or []
        },
        'instructions': {
            'en': instructions.get('en') or '',
            'it': instructions.get('it') or ''
        },
        'mediaId': raw.get('media_id') or '',
        'gif': f'assets/exercises/gifs/{gif_name}',
        'thumb': f'assets/exercises/thumbs/{thumb_name}',
        'attribution': raw.get('attribution') or '© Gym visual — https://gymvisual.com/',
        'sourceUrl': f'{REPO}/blob/{COMMIT}/{raw["gif_url"]}',
        'sourceImageUrl': f'{REPO}/blob/{COMMIT}/{raw["image"]}'
    }
    return entry, gif_name, thumb_name


def write_js(payload):
    js = (
        '/* Generated by tools/fetch_exercises.py — do not edit by hand.\n'
        f'   Source: {REPO} @ {COMMIT}\n'
        '   Exercise data MIT · media © Gym visual — https://gymvisual.com/ (180×180 only). */\n'
        'export const EXERCISES = ' + json.dumps(payload['exercises'], ensure_ascii=False, indent=2) + ';\n\n'
        'export const EXERCISE_DATASET = ' + json.dumps({
            'source': payload['source'],
            'commit': payload['commit'],
            'license': payload['license'],
            'mediaAttribution': payload['mediaAttribution'],
            'mediaUrl': payload['mediaUrl']
        }, ensure_ascii=False, indent=2) + ';\n'
    )
    JS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JS_OUT.write_text(js)


def check_existing():
    payload = json.loads((OUT / 'exercises.json').read_text())
    errors = []
    if len(payload.get('exercises', [])) != len(CURATED):
        errors.append(f'expected {len(CURATED)} exercises, got {len(payload.get("exercises", []))}')
    for entry in payload.get('exercises', []):
        for kind, key in (('gif', 'gif'), ('jpg', 'thumb')):
            file = PROJECT / entry[key]
            if not file.exists():
                errors.append(f'missing {entry[key]}')
                continue
            try:
                digest = check_media(file, kind)
            except Exception as exc:
                errors.append(str(exc))
                continue
            expected = (entry.get('sha256') or {}).get(key)
            if expected and expected != digest:
                errors.append(f'hash mismatch for {entry[key]}')
    for name in ('NOTICE.md', 'LICENSE-dataset.txt'):
        if not (OUT / name).exists():
            errors.append(f'missing {name}')
    if errors:
        print('Check failed:')
        for error in errors:
            print(' -', error)
        return False
    print(f'Dataset OK: {len(payload["exercises"])} exercises, media 180x180, hashes verified')
    return True


def main():
    if CHECK:
        sys.exit(0 if check_existing() else 1)

    OUT.mkdir(parents=True, exist_ok=True)
    GIFS.mkdir(parents=True, exist_ok=True)
    THUMBS.mkdir(parents=True, exist_ok=True)

    raw_list = json.loads(fetch(f'{RAW}/data/exercises.json'))
    by_id = {item['id']: item for item in raw_list}

    exercises = []
    for ex_id, category, display in CURATED:
        raw = by_id.get(ex_id)
        if not raw:
            raise SystemExit(f'exercise {ex_id} not found in dataset')
        entry, gif_name, thumb_name = build_entry(raw, category, display)
        gif_path = GIFS / gif_name
        thumb_path = THUMBS / thumb_name
        download_media(raw['gif_url'], gif_path, 'gif')
        download_media(raw['image'], thumb_path, 'jpg')
        entry['sha256'] = {
            'gif': check_media(gif_path, 'gif'),
            'thumb': check_media(thumb_path, 'jpg')
        }
        exercises.append(entry)

    for asset, dest in (('NOTICE.md', OUT / 'NOTICE.md'), ('LICENSE', OUT / 'LICENSE-dataset.txt')):
        data = fetch(f'{RAW}/{asset}')
        dest.write_bytes(data)
        print('wrote', dest.relative_to(PROJECT), len(data), 'bytes')

    payload = {
        'source': REPO,
        'commit': COMMIT,
        'license': 'Exercise data and instructions: MIT. Media: © Gym visual — https://gymvisual.com/, 180×180, used under Gym visual terms.',
        'mediaAttribution': '© Gym visual — https://gymvisual.com/',
        'mediaUrl': 'https://gymvisual.com/',
        'exercises': exercises
    }
    (OUT / 'exercises.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n')
    write_js(payload)
    (OUT / 'SOURCES.md').write_text(
        '# Exercise media sources\n\n'
        f'- Dataset: <{REPO}> (commit `{COMMIT}`)\n'
        '- Exercise data and instructions: MIT License.\n'
        '- Media (GIF/JPG): **© Gym visual — https://gymvisual.com/** — included at 180×180 with permission; '
        'see `NOTICE.md`, `LICENSE-dataset.txt` and <https://gymvisual.com/content/3-terms-and-conditions-of-use>.\n'
        f'- Curated selection: {len(exercises)} bodyweight exercises, local copies under `gifs/` and `thumbs/` unchanged.\n'
    )
    print(f'Dataset written: {len(exercises)} exercises, total media',
          round(sum((PROJECT / e['gif']).stat().st_size + (PROJECT / e['thumb']).stat().st_size for e in exercises) / 1048576, 2), 'MB')


if __name__ == '__main__':
    main()
