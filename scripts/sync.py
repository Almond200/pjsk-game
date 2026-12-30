"""Refresh JP metadata from Sekai-World. No audio, jackets or chart data."""
import json
import urllib.request
from collections import defaultdict
from pathlib import Path

base = 'https://raw.githubusercontent.com/Sekai-World/sekai-master-db-diff/main/'
def load(name):
    with urllib.request.urlopen(base + name + '.json', timeout=30) as response:
        return json.load(response)

artists = {a['id']:a['name'] for a in load('musicArtists')}
tags = defaultdict(list)
for item in load('musicTags'):
    tags[item['musicId']].append(item['musicTag'])
levels = defaultdict(dict)
order = ['easy','normal','hard','expert','master','append']
for entry in load('musicDifficulties'):
    key = entry['musicDifficulty']
    assert key in order
    levels[entry['musicId']][key] = str(entry['playLevel']) + ('+' if entry.get('isPlus') else '')
fallback = json.loads(Path(__file__).with_name('english-fallback.json').read_text(encoding='utf8'))
url = base.replace('master-db-diff', 'master-db-en-diff') + 'musics.json'
with urllib.request.urlopen(url, timeout=30) as response:
    english = {item['id']: item['title'] for item in json.load(response)}
# Retired July 9, 2024. Historical entries remain in JP master data.
# https://x.com/pj_sekai/status/1809189727536595055
retired_ids = {241, 290}
songs = []
for song in load('musics'):
    i = song['id']
    if i in retired_ids:
        continue
    assert levels[i] and 'all' in tags[i]
    songs.append(dict(id=i,title=song['title'],english=english.get(i) or fallback.get(str(i),song['title']),unofficial=i not in english,reading=song['pronunciation'],
                      artist=artists[song['creatorArtistId']],tags=tags[i],
                      levels=[levels[i].get(key) for key in order]))
assert len(songs)==len(set(s['id'] for s in songs))>0
Path(__file__).resolve().parents[1].joinpath('songs.json').write_text(
    '[\n'+',\n'.join(json.dumps(s,ensure_ascii=False) for s in songs)+'\n]\n',encoding='utf8')
print(len(songs),'JP songs')
