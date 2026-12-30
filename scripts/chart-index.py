"""Build the regional index from a pjsk-charts checkout and master data."""
import json
from pathlib import Path
import subprocess
import sys

checkout, metadata = map(Path, sys.argv[1:])
revision = subprocess.check_output(['git', '-C', checkout, 'rev-parse', 'HEAD'], text=True).strip()
index = dict(revision=revision, jp={}, cn=[])
songs = {s['id']: s for s in json.loads(Path('songs.json').read_text())}
difficulties = 'easy normal hard expert master append'.split()
for region in ['jp', 'cn']:
    def read(name):
        return json.loads((metadata / (region + name)).read_text())

    levels = {(d['musicId'], d['musicDifficulty']): str(d['playLevel']) + ('+' if d.get('isPlus') else '')
              for d in read('musicDifficulties')}
    titles = {s['id']: s for s in read('musics')}
    artists = {s['id']: s['name'] for s in read('musicArtists')}
    grouped = {}
    for path in sorted((checkout / 'all_official_charts' / region).glob('*/*.sus')):
        source = int(path.parent.name)
        grouped.setdefault(source, [None]*6)[difficulties.index(path.stem)] = levels[source, path.stem]
    for source, values in grouped.items():
        if region == 'jp':
            assert source in songs
            index['jp'][source] = values
            continue
        s = titles[source]
        original = songs.get(source, {})
        index['cn'].append(dict(id=100000+source if original else source, source=source,
            title=s['title']+' (CN)', reading=s.get('pronunciation',''),
            english=(original.get('english') or s['title'])+' (CN)',
            artist=artists[s['creatorArtistId']], tags=original.get('tags',['other']), levels=values))
Path('src/chart-index.json').write_text(json.dumps(index,ensure_ascii=False, separators=(',',':'))+'\n')
